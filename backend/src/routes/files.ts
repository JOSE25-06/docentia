import { Router, Response, NextFunction } from 'express';
import multer, { MulterError } from 'multer';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { requireAuth } from '../middleware/auth';
import { requireSubscription } from '../middleware/subscription';
import { decodeXmlEntities, extractDocxStructuredText } from '../lib/docxExtractor';
export { extractDocxStructuredText };

const MAX_SIZE_MB = 25;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024 },
});

export const filesRouter = Router();

const dynamicImport = new Function('specifier', 'return import(specifier)') as (specifier: string) => Promise<any>;

export async function extractPdfDigitalText(
  buffer: Buffer,
  maxPages = 500,
  maxChars = 500000
): Promise<{ text: string; pageCount: number | null; engine: 'unpdf' | 'pdf-parse' | 'none' }> {
  let pageCount: number | null = null;

  // 1. Extractor primario moderno y serverless-friendly: unpdf (ESM)
  try {
    const unpdf = await dynamicImport('unpdf');
    if (typeof unpdf?.extractText === 'function') {
      const result = await unpdf.extractText(new Uint8Array(buffer), { mergePages: false });
      const totalPages = typeof result?.totalPages === 'number' ? result.totalPages : null;
      pageCount = totalPages;
      const pages: string[] = Array.isArray(result?.text)
        ? result.text
        : typeof result?.text === 'string'
        ? [result.text]
        : [];

      const formattedParts: string[] = [];
      let totalChars = 0;
      const pageLimit = Math.min(pages.length, maxPages);

      for (let i = 0; i < pageLimit; i++) {
        const cleanPage = String(pages[i] || '').trim();
        if (!cleanPage) continue;
        const pageBlock = `--- [PÁGINA ${i + 1}] ---\n${cleanPage}`;
        if (totalChars + pageBlock.length > maxChars) {
          const remaining = Math.max(0, maxChars - totalChars);
          if (remaining > 60) {
            formattedParts.push(pageBlock.slice(0, remaining));
          }
          break;
        }
        formattedParts.push(pageBlock);
        totalChars += pageBlock.length + 2;
      }

      const combined = formattedParts.join('\n\n').trim();
      if (combined.length >= 40) {
        let finalText = combined;
        if (totalPages && totalPages > maxPages) {
          finalText += `\n\n[Nota del documento: Se procesaron las primeras ${maxPages} páginas de un total de ${totalPages}.]`;
        }
        return { text: finalText, pageCount: totalPages, engine: 'unpdf' };
      }
    }
  } catch (unpdfErr: any) {
    console.warn('[Files] unpdf fallback a pdf-parse:', unpdfErr?.message || unpdfErr);
  }

  // 2. Fallback secundario: pdf-parse
  try {
    const pdfParseModule = await import('pdf-parse');
    const pdfParse = (pdfParseModule as any).default ?? pdfParseModule;

    let totalChars = 0;
    const customPagerender = async (pageData: any): Promise<string> => {
      if (totalChars >= maxChars) {
        if (typeof pageData.cleanup === 'function') pageData.cleanup();
        return '';
      }
      try {
        const textContent = await pageData.getTextContent({
          normalizeWhitespace: true,
          disableCombineTextItems: false,
        });
        let lastY: any;
        let pageText = '';
        for (const item of textContent.items) {
          if (item && typeof item.str === 'string') {
            const str = item.str;
            if (!str) continue;
            if (lastY === item.transform[5] || !lastY) {
              if (pageText.length > 0 && !pageText.endsWith(' ') && !pageText.endsWith('\n') && !str.startsWith(' ')) {
                pageText += ' ';
              }
              pageText += str;
            } else {
              pageText += '\n' + str;
            }
            lastY = item.transform[5];
          }
        }
        const pageNum = (pageData.pageIndex ?? 0) + 1;
        const formattedPage = `\n--- [PÁGINA ${pageNum}] ---\n` + pageText.trim() + '\n';
        totalChars += formattedPage.length;
        if (typeof pageData.cleanup === 'function') {
          pageData.cleanup();
        }
        return formattedPage;
      } catch {
        return '';
      }
    };

    const data = await pdfParse(buffer, {
      max: maxPages,
      pagerender: customPagerender,
    });

    const text = (data?.text || '').trim();
    const resolvedPages = data?.numpages || pageCount || null;
    if (text.length > 30) {
      let finalText = text;
      if (resolvedPages && resolvedPages > maxPages) {
        finalText += `\n\n[Nota del documento: Se procesaron las primeras ${maxPages} páginas de un total de ${resolvedPages}.]`;
      }
      return { text: finalText, pageCount: resolvedPages, engine: 'pdf-parse' };
    }
  } catch (pdfErr: any) {
    console.warn('[Files] Error en pdf-parse digital:', pdfErr?.message || pdfErr);
  }

  return { text: '', pageCount, engine: 'none' };
}

function resolveMime(fileMime: string, fileName: string): string {
  const name = (fileName || '').toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (name.endsWith('.doc')) return 'application/msword';
  if (name.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (name.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (name.endsWith('.txt')) return 'text/plain';
  if (name.endsWith('.csv')) return 'text/csv';
  if (name.endsWith('.md')) return 'text/markdown';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.webp')) return 'image/webp';
  if (fileMime === 'application/x-pdf' || fileMime === 'application/acrobat') return 'application/pdf';
  return fileMime;
}

async function extractXlsxText(buffer: Buffer): Promise<string> {
  const JSZip = (await import('jszip')).default || (await import('jszip'));
  const zip = await JSZip.loadAsync(buffer);
  const sharedStrings: string[] = [];
  const sharedFile = zip.file('xl/sharedStrings.xml');
  if (sharedFile) {
    const sharedXml = await sharedFile.async('string');
    const siMatches = sharedXml.match(/<si[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const texts = [...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXmlEntities(m[1]));
      sharedStrings.push(texts.join(''));
    }
  }

  const sheetPaths = Object.keys(zip.files)
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const lines: string[] = [];
  for (const sPath of sheetPaths.slice(0, 10)) {
    const sheetXml = await zip.files[sPath].async('string');
    lines.push(`--- [${sPath.replace('xl/worksheets/', '').toUpperCase()}] ---`);
    const rows = sheetXml.match(/<row[\s\S]*?<\/row>/g) || [];
    for (const row of rows.slice(0, 500)) {
      const cells: string[] = [];
      const cellMatches = row.match(/<c\b[^>]*>[\s\S]*?<\/c>/g) || [];
      for (const cell of cellMatches) {
        const isShared = /t="s"/.test(cell);
        const inlineMatch = cell.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/);
        const valMatch = cell.match(/<v>([\s\S]*?)<\/v>/);
        if (inlineMatch) {
          cells.push(decodeXmlEntities(inlineMatch[1]));
        } else if (valMatch) {
          const rawVal = valMatch[1];
          if (isShared) {
            const idx = parseInt(rawVal, 10);
            cells.push(!Number.isNaN(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '');
          } else {
            cells.push(decodeXmlEntities(rawVal));
          }
        }
      }
      const line = cells.filter(Boolean).join(' | ').trim();
      if (line) lines.push(line);
    }
  }
  return lines.join('\n').trim();
}

async function extractPptxText(buffer: Buffer): Promise<string> {
  const JSZip = (await import('jszip')).default || (await import('jszip'));
  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const slidesText: string[] = [];
  for (const sPath of slidePaths.slice(0, 60)) {
    const xml = await zip.files[sPath].async('string');
    const texts = [...xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)]
      .map((m) => decodeXmlEntities(m[1]).trim())
      .filter(Boolean);
    if (texts.length > 0) {
      const slideNum = sPath.match(/slide(\d+)\.xml/i)?.[1] || '';
      slidesText.push(`--- [DIAPOSITIVA ${slideNum}] ---\n${texts.join(' ')}`);
    }
  }
  return slidesText.join('\n\n').trim();
}

import { extractPedagogicalMetadata } from '../lib/pedagogicalMetadata';
export { extractPedagogicalMetadata };


// Extractor multimodal con Gemini, OpenRouter y OpenAI
async function extractMultimodalContent(
  buffer: Buffer,
  mimeType: string,
  promptText: string
): Promise<string> {
  const geminiKeys = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  const openrouterKey = (process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();

  // 1. Google Gemini Nativo (Soporta PDFs directos con OCR y todas las imágenes)
  for (const gKey of geminiKeys) {
    try {
      console.log(`[Files OCR] Intentando OCR nativo con Gemini (${mimeType})...`);
      const genAI = new GoogleGenerativeAI(gKey);
      const geminiModels = ['gemini-2.0-flash', 'gemini-1.5-flash'];

      for (const mName of geminiModels) {
        try {
          const model = genAI.getGenerativeModel({ model: mName });
          const base64Data = buffer.toString('base64');
          const result = await model.generateContent([
            promptText,
            {
              inlineData: {
                data: base64Data,
                mimeType,
              },
            },
          ]);
          const text = result?.response?.text()?.trim() || '';
          if (text && text.length > 20) {
            console.log(`[Files OCR] Éxito con Gemini (${mName}): ${text.length} caracteres extraídos`);
            return text;
          }
        } catch (mErr: any) {
          console.warn(`[Files OCR] Error en modelo Gemini ${mName}:`, mErr?.message || mErr);
        }
      }
    } catch (gErr: any) {
      console.warn('[Files OCR] Error con clave Gemini:', gErr?.message || gErr);
    }
  }

  // 2. OpenRouter Multimodal (para imágenes o modelos compatibles)
  if (openrouterKey && mimeType.startsWith('image/')) {
    const orModels = [
      process.env.OPENROUTER_VISION_MODEL,
      'google/gemini-2.0-flash-001',
      'openai/gpt-4o-mini',
      'google/gemini-flash-1.5',
    ].filter(Boolean) as string[];

    const base64Data = buffer.toString('base64');

    for (const vModel of orModels) {
      try {
        console.log(`[Files OCR] Intentando OpenRouter Vision (${vModel})...`);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 45000);
        let res: globalThis.Response;
        try {
          res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${openrouterKey}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': (process.env.FRONTEND_URL || 'https://www.docentia.lat').split(',')[0].trim(),
              'X-Title': 'Docentia - Inteligencia Artificial para la Formación',
            },
            body: JSON.stringify({
              model: vModel,
              messages: [
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: promptText },
                    {
                      type: 'image_url',
                      image_url: {
                        url: `data:${mimeType};base64,${base64Data}`,
                      },
                    },
                  ],
                },
              ],
            }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        if (res.ok) {
          const data: any = await res.json();
          const text = data?.choices?.[0]?.message?.content?.trim() || '';
          if (text && text.length > 20) {
            console.log(`[Files OCR] Éxito con OpenRouter (${vModel}): ${text.length} caracteres`);
            return text;
          }
        } else {
          console.warn(`[Files OCR] OpenRouter ${vModel} respondió status ${res.status}`);
        }
      } catch (orErr: any) {
        console.warn(`[Files OCR] Error en OpenRouter ${vModel}:`, orErr?.message || orErr);
      }
    }
  }

  // 3. OpenAI Vision Directo
  if (openaiKey && mimeType.startsWith('image/')) {
    try {
      console.log('[Files OCR] Intentando OpenAI Vision (gpt-4o-mini)...');
      const base64Data = buffer.toString('base64');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      let res: globalThis.Response;
      try {
        res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openaiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: promptText },
                  {
                    type: 'image_url',
                    image_url: {
                      url: `data:${mimeType};base64,${base64Data}`,
                    },
                  },
                ],
              },
            ],
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      if (res.ok) {
        const data: any = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim() || '';
        if (text && text.length > 20) {
          console.log(`[Files OCR] Éxito con OpenAI: ${text.length} caracteres`);
          return text;
        }
      }
    } catch (oaiErr: any) {
      console.warn('[Files OCR] Error en OpenAI Vision:', oaiErr?.message || oaiErr);
    }
  }

  return '';
}

// ─────────────────────────────────────────────────────────────────────────────
// ENDPOINT 1: /files/extract (Subida y extracción técnica de archivos y expedientes)
// ─────────────────────────────────────────────────────────────────────────────
filesRouter.post(
  '/extract',
  requireAuth,
  requireSubscription,
  (req: any, res: Response, next: NextFunction) => {
    upload.single('file')(req, res, (err: any) => {
      if (err instanceof MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: `El archivo supera el límite de ${MAX_SIZE_MB}MB. Comprime el PDF o divídelo en partes.`,
        });
      }
      if (err) return res.status(400).json({ error: 'Error al subir el archivo: ' + err.message });
      next();
    });
  },
  async (req: any, res: Response) => {
    try {
      const file = req.file;
      if (!file) return res.status(400).json({ error: 'Archivo requerido' });

      const safeOriginalName = (typeof file.originalname === 'string' && file.originalname.trim())
        ? file.originalname.replace(/[\\/]/g, '_').trim().slice(0, 255)
        : 'archivo_subido';

      const mime = resolveMime(file.mimetype, safeOriginalName);
      let extractedText = '';
      let pageCount: number | null = null;

      if (mime === 'application/pdf' || safeOriginalName.toLowerCase().endsWith('.pdf')) {
        // 1. Extracción digital moderna con unpdf (primario) y fallback pdf-parse
        const pdfDigital = await extractPdfDigitalText(file.buffer, 500, 500000);
        pageCount = pdfDigital.pageCount;
        if (pdfDigital.text && pdfDigital.text.length > 30) {
          extractedText = pdfDigital.text;
          console.log(
            `[Files] Extracción digital PDF con ${pdfDigital.engine} (${extractedText.length} caracteres, ${pageCount ?? '?'} págs)`
          );
        }

        // 2. Si el PDF es escaneado / fotocopia, OCR multimodal con Vision
        if (!extractedText || extractedText.trim().length < 40) {
          console.log('[Files] PDF escaneado sin texto seleccionable. Iniciando OCR multimodal...');
          const ocrPrompt =
            'Transcribe con total fidelidad todo el texto visible, tablas, competencias, capacidades, desempeños, situaciones significativas, criterios de evaluación y actividades de este material educativo o documento pedagógico escaneado. Responde con la transcripción íntegra en español.';
          const ocrResult = await extractMultimodalContent(file.buffer, 'application/pdf', ocrPrompt);
          if (ocrResult && ocrResult.trim().length > 20) {
            extractedText = ocrResult.trim();
            console.log(`[Files] Éxito OCR en PDF escaneado (${extractedText.length} caracteres)`);
          }
        }

        if (!extractedText || !extractedText.trim()) {
          return res.status(422).json({
            error: 'No se pudo extraer texto del PDF (el archivo parece estar protegido, vacío o es un escaneo sin resolución suficiente). Por favor intenta subirlo como imagen nítida (.png, .jpg), en formato Word (.docx) o copia el texto directamente.',
          });
        }

        if (extractedText.length > 500000) {
          extractedText = extractedText.slice(0, 500000) + `\n\n[Documento extenso — se muestran los primeros 500,000 caracteres de ${extractedText.length.toLocaleString()} totales]`;
        }
      } else if (
        mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        safeOriginalName.toLowerCase().endsWith('.docx')
      ) {
        try {
          extractedText = await extractDocxStructuredText(file.buffer);
        } catch (mammothErr: any) {
          console.warn('[Files] Error en extracción DOCX:', mammothErr?.message || mammothErr);
        }

        // Si el archivo DOCX contiene poco texto (ej. imágenes escaneadas dentro de Word)
        if (!extractedText || extractedText.trim().length < 40) {
          try {
            const JSZip = (await import('jszip')).default || (await import('jszip'));
            const zip = await JSZip.loadAsync(file.buffer);
            const imagePaths = Object.keys(zip.files).filter((k) =>
              /^word\/media\/.+\.(png|jpe?g|webp|gif)$/i.test(k)
            );
            if (imagePaths.length > 0) {
              console.log(`[Files] DOCX contiene ${imagePaths.length} imágenes. Ejecutando OCR con concurrencia limitada...`);
              const targetImages = imagePaths.slice(0, 4);
              const ocrParts: string[] = [];
              for (let i = 0; i < targetImages.length; i += 2) {
                const batch = targetImages.slice(i, i + 2);
                const results = await Promise.all(
                  batch.map(async (imgPath) => {
                    const imgBuffer = await zip.files[imgPath].async('nodebuffer');
                    const ext = imgPath.split('.').pop()?.toLowerCase() || 'png';
                    const imgMime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
                    const ocrPart = await extractMultimodalContent(
                      imgBuffer,
                      imgMime,
                      'Transcribe íntegro todo el texto visible, tablas, preguntas y criterios pedagógicos de esta página o material educativo.'
                    );
                    return ocrPart && ocrPart.trim().length > 15 ? ocrPart.trim() : '';
                  })
                );
                for (const part of results) {
                  if (part) ocrParts.push(part);
                }
              }
              if (ocrParts.length > 0) {
                extractedText = (extractedText ? extractedText + '\n\n' : '') + ocrParts.join('\n\n--- SIGUIENTE PÁGINA ---\n\n');
              }
            }
          } catch (docxImgErr: any) {
            console.warn('[Files] Error inspeccionando imágenes en DOCX:', docxImgErr?.message || docxImgErr);
          }
        }

        if (!extractedText || !extractedText.trim()) {
          return res.status(422).json({
            error: 'El archivo Word (.docx) no contiene texto ni imágenes legibles. Por favor verifica que contenga contenido o copia y pega el texto directamente.',
          });
        }
      } else if (
        mime === 'application/msword' ||
        safeOriginalName.toLowerCase().endsWith('.doc')
      ) {
        return res.status(400).json({
          error: 'El formato de archivo Word antiguo (.doc) no es compatible. Por favor guárdalo como .docx o PDF.',
        });
      } else if (
        mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        safeOriginalName.toLowerCase().endsWith('.xlsx')
      ) {
        extractedText = await extractXlsxText(file.buffer);
        if (!extractedText) {
          return res.status(422).json({
            error: 'No se encontró contenido textual legible en el libro de Excel (.xlsx).',
          });
        }
      } else if (
        mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
        safeOriginalName.toLowerCase().endsWith('.pptx')
      ) {
        extractedText = await extractPptxText(file.buffer);
        if (!extractedText) {
          return res.status(422).json({
            error: 'No se encontró contenido textual legible en la presentación (.pptx).',
          });
        }
      } else if (
        mime === 'text/plain' ||
        mime === 'text/csv' ||
        mime === 'text/markdown' ||
        /\.(txt|csv|md)$/i.test(safeOriginalName)
      ) {
        extractedText = file.buffer.toString('utf-8').trim().slice(0, 500000);
        if (!extractedText) {
          return res.status(422).json({
            error: 'El archivo de texto se encuentra vacío.',
          });
        }
      } else if (mime.startsWith('image/')) {
        const imgPrompt =
          'Analiza esta imagen con detalle. Si contiene sesiones de aprendizaje, fichas de trabajo, ejercicios escolares, rúbricas o esquemas pedagógicos, transcríbelos íntegros con total fidelidad en español.';
        extractedText = await extractMultimodalContent(file.buffer, mime, imgPrompt);

        if (!extractedText || !extractedText.trim()) {
          return res.status(422).json({
            error: 'No se pudo extraer texto de la imagen. Verifica que la imagen esté bien iluminada y enfocada o intenta en PDF.',
          });
        }
      } else {
        return res.status(400).json({
          error: 'Formato no soportado. Usa: PDF, DOCX, XLSX, PPTX, TXT, CSV, MD, PNG, JPG, JPEG o WEBP.',
        });
      }

      const meta = extractPedagogicalMetadata(extractedText);

      res.json({
        text: extractedText,
        fileName: safeOriginalName,
        fileType: mime,
        fileSize: file.size,
        pageCount,
        detectedExpediente: meta.detectedExpediente,
        detectedAuthority: meta.detectedAuthority,
        materia: meta.materia,
        suggestedAgentId: meta.recommendedAgentId,
      });
    } catch (error: any) {
      console.error('File extraction error:', error?.message || error);
      res.status(500).json({
        error: 'Error al procesar el archivo. Intenta con un archivo más liviano o copia el texto directamente.',
      });
    } finally {
      if (req.file) {
        req.file.buffer = Buffer.alloc(0);
      }
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// ENDPOINT 2: /files/analyze-scanner (Escaneador Inteligente de Expedientes y Cédulas)
// ─────────────────────────────────────────────────────────────────────────────
filesRouter.post(
  '/analyze-scanner',
  requireAuth,
  requireSubscription,
  (req: any, res: Response, next: NextFunction) => {
    // Si viene como multipart/form-data con archivo
    if (req.is('multipart/form-data')) {
      upload.single('file')(req, res, (err: any) => {
        if (err) return res.status(400).json({ error: 'Error al subir el archivo: ' + err.message });
        next();
      });
    } else {
      next();
    }
  },
  async (req: any, res: Response) => {
    try {
      let rawText = '';
      let fileName = 'Documento';
      let pageCount: number | null = null;

      // Caso A: Viene como archivo
      if (req.file) {
        const file = req.file;
        fileName = file.originalname || 'Documento_Pedagogico';
        const mime = resolveMime(file.mimetype, fileName);

        if (mime === 'application/pdf') {
          const pdfDigital = await extractPdfDigitalText(file.buffer, 100, 300000);
          rawText = pdfDigital.text;
          pageCount = pdfDigital.pageCount;

          if (!rawText || rawText.length < 40) {
            rawText = await extractMultimodalContent(
              file.buffer,
              'application/pdf',
              'Transcribe con total fidelidad todo el texto visible, tablas, competencias, capacidades, momentos pedagógicos y criterios de evaluación de este documento educativo en PDF.'
            );
          }
        } else if (mime.startsWith('image/')) {
          rawText = await extractMultimodalContent(
            file.buffer,
            mime,
            'Transcribe con total fidelidad todo el texto visible de esta sesión de aprendizaje o material didáctico escaneado.'
          );
        } else if (mime.endsWith('document') || fileName.toLowerCase().endsWith('.docx')) {
          rawText = await extractDocxStructuredText(file.buffer);
        } else if (fileName.toLowerCase().endsWith('.xlsx')) {
          rawText = await extractXlsxText(file.buffer);
        } else if (fileName.toLowerCase().endsWith('.pptx')) {
          rawText = await extractPptxText(file.buffer);
        } else if (/\.(txt|csv|md)$/i.test(fileName)) {
          rawText = file.buffer.toString('utf-8').trim();
        }
      } else if (req.body?.text) {
        rawText = String(req.body.text).trim();
        fileName = req.body.fileName || 'Texto ingresado';
      }

      if (!rawText || rawText.length < 15) {
        return res.status(422).json({
          error: 'No se pudo leer texto en el documento. Verifica que la imagen o PDF contenga texto legible o pega el contenido directamente.',
        });
      }

      // Analizar metadatos pedagógicos con heurística base
      const meta = extractPedagogicalMetadata(rawText);

      // Intentar enriquecer con LLM para un análisis ultra detallado si hay claves
      const geminiKeys = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      const openrouterKey = (process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_KEY || '').trim();

      let aiSummary = '';
      let aiActionSteps: string[] = [];
      let aiAlertTitle = meta.alertTitle;
      let aiDeadlineText = meta.deadlineText;

      const parseScannerJson = (raw: string) => {
        const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
        return JSON.parse(cleaned);
      };

      const aiPrompt = `Eres un formador pedagógico del Ministerio de Educación del Perú (MINEDU) y SKULL AI. Analiza la siguiente sesión de aprendizaje, unidad didáctica, rúbrica o documento pedagógico peruano:

"""
${rawText.slice(0, 4500)}
"""

Genera una respuesta en formato JSON estrictamente válido con los siguientes campos:
{
  "alertTitle": "Título pedagógico formal (ej. 'Sesión de Aprendizaje: Resolvemos problemas de cantidad')",
  "alertLevel": "green" (bien estructurada) | "yellow" (requiere ajustes en procesos didácticos) | "red" (faltan criterios o instrumentos),
  "expedienteNumber": "Código o referencia pedagógica (ej. 'SESIÓN-CNEB (3° Secundaria)')",
  "authority": "Institución Educativa, UGEL o DRE emisora si aparece, o null",
  "deadlineText": "Recomendación de alineación curricular conforme al CNEB 2026 y R.V.M. 094-2020-MINEDU",
  "summary": "Diagnóstico pedagógico claro en 2 a 3 párrafos explicando coherencia entre propósito, competencia, capacidades y momentos de inicio, desarrollo y cierre",
  "actionSteps": ["Paso concreto 1 para optimizar la sesión", "Paso concreto 2", "Paso concreto 3", "Paso concreto 4"]
}`;

      // 1. Probar con Gemini
      if (geminiKeys.length > 0) {
        try {
          const genAI = new GoogleGenerativeAI(geminiKeys[0]);
          const model = genAI.getGenerativeModel({
            model: 'gemini-2.0-flash',
            generationConfig: { responseMimeType: 'application/json' },
          });
          const result = await model.generateContent(aiPrompt);
          const jsonText = result?.response?.text()?.trim() || '';
          if (jsonText) {
            const parsed = parseScannerJson(jsonText);
            if (parsed.alertTitle) aiAlertTitle = parsed.alertTitle;
            if (parsed.deadlineText) aiDeadlineText = parsed.deadlineText;
            if (parsed.summary) aiSummary = parsed.summary;
            if (Array.isArray(parsed.actionSteps) && parsed.actionSteps.length > 0) {
              aiActionSteps = parsed.actionSteps;
            }
            if (parsed.expedienteNumber && !meta.detectedExpediente) {
              meta.detectedExpediente = parsed.expedienteNumber;
            }
            if (parsed.authority && !meta.detectedAuthority) {
              meta.detectedAuthority = parsed.authority;
            }
            if (parsed.alertLevel) meta.alertLevel = parsed.alertLevel;
          }
        } catch (geminiErr: any) {
          console.warn('[Scanner AI] Error analizando con Gemini:', geminiErr?.message || geminiErr);
        }
      } else if (openrouterKey) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 45000);
          let resOr: globalThis.Response;
          try {
            resOr = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${openrouterKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': (process.env.FRONTEND_URL || 'https://www.docentia.lat').split(',')[0].trim(),
                'X-Title': 'Docentia - Inteligencia Artificial para la Formación',
              },
              body: JSON.stringify({
                model: 'google/gemini-2.0-flash-001',
                messages: [{ role: 'user', content: aiPrompt }],
                response_format: { type: 'json_object' },
              }),
              signal: controller.signal,
            });
          } finally {
            clearTimeout(timer);
          }
          if (resOr.ok) {
            const data: any = await resOr.json();
            const content = data?.choices?.[0]?.message?.content?.trim();
            if (content) {
              const parsed = parseScannerJson(content);
              if (parsed.alertTitle) aiAlertTitle = parsed.alertTitle;
              if (parsed.deadlineText) aiDeadlineText = parsed.deadlineText;
              if (parsed.summary) aiSummary = parsed.summary;
              if (Array.isArray(parsed.actionSteps) && parsed.actionSteps.length > 0) {
                aiActionSteps = parsed.actionSteps;
              }
              if (parsed.expedienteNumber && !meta.detectedExpediente) {
                meta.detectedExpediente = parsed.expedienteNumber;
              }
              if (parsed.authority && !meta.detectedAuthority) {
                meta.detectedAuthority = parsed.authority;
              }
              if (parsed.alertLevel) meta.alertLevel = parsed.alertLevel;
            }
          }
        } catch (orErr: any) {
          console.warn('[Scanner AI] Error analizando con OpenRouter:', orErr?.message || orErr);
        }
      }

      // Fallback si la IA no respondió o falló
      if (!aiSummary) {
        aiSummary = rawText.length > 100
          ? `Este documento corresponde a un instrumento o planificación pedagógica${meta.detectedAuthority ? ` de ${meta.detectedAuthority}` : ''}. Contiene propósitos de aprendizaje, competencias y secuencias didácticas que pueden ser optimizadas conforme al Currículo Nacional de la Educación Básica (CNEB) y la R.V.M. N° 094-2020-MINEDU.`
          : 'Documento pedagógico procesado correctamente. Revisa la alineación curricular y pasos sugeridos a continuación.';
      }

      if (aiActionSteps.length === 0) {
        aiActionSteps = meta.actionSteps;
      }

      res.json({
        summary: aiSummary,
        alertLevel: meta.alertLevel,
        alertTitle: aiAlertTitle,
        expedienteNumber: meta.detectedExpediente,
        authority: meta.detectedAuthority,
        materia: meta.materia,
        deadlineText: aiDeadlineText,
        actionSteps: aiActionSteps,
        recommendedAgentId: meta.recommendedAgentId,
        recommendedAgentName: meta.recommendedAgentName,
        extractedText: rawText,
        fileName,
        pageCount,
      });
    } catch (err: any) {
      console.error('[Scanner AI] Error general:', err?.message || err);
      res.status(500).json({
        error: 'Ocurrió un error al procesar el análisis pedagógico del documento. Intenta nuevamente.',
      });
    } finally {
      if (req.file) {
        req.file.buffer = Buffer.alloc(0);
      }
    }
  }
);
