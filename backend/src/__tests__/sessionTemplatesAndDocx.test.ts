import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { extractDocxStructuredText } from '../lib/docxExtractor';
import {
  detectDocumentRequestFlags,
  buildPredeterminedTemplateDirective,
  buildCompleteSessionPackDirective,
  buildDidacticUnitDirective,
} from '../lib/sessionPromptDirectives';
import { getPedagogicalGrounding } from '../lib/pedagogicalEngine';

describe('Session Templates, Complete Packs & DOCX Table Extraction', () => {
  it('extracts DOCX paragraphs and Markdown tables in order without DrawingML Fallback or tracked deletion duplicates', async () => {
    const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">
  <w:body>
    <w:p>
      <mc:AlternateContent>
        <mc:Choice Requires="wps"><w:r><w:t>CICLO VI - ARTE Y CULTURA</w:t></w:r></mc:Choice>
        <mc:Fallback><w:r><w:t>CICLO VI - ARTE Y CULTURA</w:t></w:r></mc:Fallback>
      </mc:AlternateContent>
      <w:del><w:r><w:t>TEXTO ELIMINADO</w:t></w:r></w:del>
    </w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>DOCENTE</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Prof. Ana Torres</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>GRADO</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>2° Secundaria</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>MOMENTO</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>ACTIVIDAD</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>RECURSOS</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>TIEMPO</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
  </w:body>
</w:document>`;

    const zip = new JSZip();
    zip.file('word/document.xml', docXml);
    const buf = await zip.generateAsync({ type: 'nodebuffer' });

    const extracted = await extractDocxStructuredText(buf);
    expect(extracted).toContain('CICLO VI - ARTE Y CULTURA');
    // Must not duplicate text from <mc:Fallback>
    expect(extracted.match(/CICLO VI - ARTE Y CULTURA/g)?.length).toBe(1);
    expect(extracted).not.toContain('TEXTO ELIMINADO');
    // Must preserve table layout as Markdown pipes
    expect(extracted).toContain('| DOCENTE | Prof. Ana Torres | GRADO | 2° Secundaria |');
    expect(extracted).toContain('| --- | --- | --- | --- |');
  });

  it('routes complete session pack requests cleanly instead of hijacking them as instrument-only', () => {
    const completeSessionFlags = detectDocumentRequestFlags(
      'Elabora una sesión completa de Arte y Cultura sobre danza regional con su ficha de actividad y lista de cotejo'
    );
    expect(completeSessionFlags.isCompletePackQuery).toBe(true);
    expect(completeSessionFlags.isInstrumentQuery).toBe(false);
    expect(completeSessionFlags.isUnitQuery).toBe(false);

    const standaloneRubricFlags = detectDocumentRequestFlags(
      'Elabora una rúbrica de evaluación para mi sesión de fracciones'
    );
    expect(standaloneRubricFlags.isInstrumentQuery).toBe(true);
    expect(standaloneRubricFlags.isCompletePackQuery).toBe(false);

    const unitFlags = detectDocumentRequestFlags(
      'Diseña una Unidad Didáctica 4 de DPCC 5° secundaria con lista de cotejo'
    );
    expect(unitFlags.isUnitQuery).toBe(true);
    expect(unitFlags.isInstrumentQuery).toBe(false);
  });

  it('builds predetermined teacher template directives safely and grounds Arte y Cultura CNEB', () => {
    const directive = buildPredeterminedTemplateDirective(
      {
        fileName: 'Sesion_Modelo_Arte_2026.docx',
        rawText: '## I. DATOS INFORMATIVOS\n```ignored```\n| DOCENTE | Ana |\n\n## II. SECUENCIA DIDÁCTICA\nInicio / Desarrollo / Cierre',
      },
      { includeFullPack: true }
    );
    expect(directive).toContain('PLANTILLA PREDETERMINADA DEL DOCENTE PARA ESTA AULA');
    expect(directive).toContain('Sesion_Modelo_Arte_2026.docx');
    expect(directive).toContain('ANEXO 1: FICHA DE ACTIVIDAD DEL ESTUDIANTE');
    expect(directive).not.toContain('```ignored```');

    const packDirective = buildCompleteSessionPackDirective(true);
    expect(packDirective).toContain('PLANTILLA PREDETERMINADA DEL DOCENTE');
    expect(packDirective).toContain('PROHIBIDO usar emojis Unicode');

    const unitDirective = buildDidacticUnitDirective();
    expect(unitDirective).toContain('SITUACIÓN SIGNIFICATIVA');
    expect(unitDirective).toContain('COMPETENCIAS TRANSVERSALES');

    const grounding = getPedagogicalGrounding(
      'carmen',
      'Dame una sesión completa de Arte y Cultura sobre la cerámica',
      '2° Secundaria'
    );
    expect(grounding.toUpperCase()).toContain('ARTE Y CULTURA');
    expect(grounding).toContain('Aprecia de manera crítica manifestaciones artístico-culturales');
  });
});

