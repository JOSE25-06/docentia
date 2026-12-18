import { Router, Response } from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { validateStructuredExam, renderStructuredExamToMarkdown } from '../lib/examSchema';

const execFileAsync = promisify(execFile);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

export const documentsRouter = Router();

/**
 * POST /documents/validate-exam
 * Valida un examen estructurado JSON contra el esquema CNEB de 20 puntos
 * y opcionalmente devuelve el Markdown canónico normalizado.
 */
documentsRouter.post('/validate-exam', requireAuth, (req: AuthRequest, res: Response) => {
  const report = validateStructuredExam(req.body);
  if (!report.valid) {
    return res.status(422).json({
      valid: false,
      errors: report.errors,
      summary: report,
    });
  }
  const markdown = renderStructuredExamToMarkdown(req.body);
  return res.json({
    valid: true,
    summary: report,
    markdown,
  });
});

/**
 * POST /documents/docx-to-pdf
 * Convierte un archivo .docx a .pdf píxel-a-píxel mediante LibreOffice headless.
 * Devuelve 501 LIBREOFFICE_UNAVAILABLE si el host no tiene `soffice` instalado
 * para que el cliente haga fallback transparente a jsPDF.
 */
documentsRouter.post(
  '/docx-to-pdf',
  requireAuth,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length < 4) {
      return res.status(400).json({ error: 'Debes adjuntar un archivo .docx válido.' });
    }

    // Verificar firma ZIP/OOXML (PK\x03\x04) para rechazar archivos no-DOCX
    if (file.buffer[0] !== 0x50 || file.buffer[1] !== 0x4b) {
      return res.status(400).json({ error: 'El archivo proporcionado no tiene formato OpenXML (.docx).' });
    }

    const jobDir = path.join(os.tmpdir(), `docentia-pdf-${uuidv4()}`);
    const inputPath = path.join(jobDir, 'documento.docx');
    const expectedPdfPath = path.join(jobDir, 'documento.pdf');

    try {
      await fs.mkdir(jobDir, { recursive: true });
      await fs.writeFile(inputPath, file.buffer);

      await execFileAsync(
        process.env.SOFFICE_BIN || 'soffice',
        [
          '--headless',
          '--nologo',
          '--nodefault',
          '--nofirststartwizard',
          '--convert-to',
          'pdf',
          '--outdir',
          jobDir,
          inputPath,
        ],
        { timeout: 30000 }
      );

      const pdfBuffer = await fs.readFile(expectedPdfPath);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="documento.pdf"');
      return res.send(pdfBuffer);
    } catch (err: any) {
      if (err?.code === 'ENOENT') {
        return res.status(501).json({
          error: 'LibreOffice no está instalado en este servidor.',
          code: 'LIBREOFFICE_UNAVAILABLE',
        });
      }
      console.error('[Documents] Error en conversión DOCX -> PDF:', err?.message || err);
      return res.status(500).json({
        error: 'No se pudo convertir el archivo DOCX a PDF.',
        code: 'CONVERSION_FAILED',
      });
    } finally {
      await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
    }
  }
);
