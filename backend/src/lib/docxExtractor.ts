export function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/**
 * Extrae el contenido de un archivo Word (.docx) conservando el orden de párrafos
 * y convirtiendo tablas (<w:tbl>) en formato Markdown tabular (| col | col |).
 * Remueve nodos duplicados <mc:Fallback> de Word DrawingML para evitar texto repetido.
 */
export async function extractDocxStructuredText(buffer: Buffer): Promise<string> {
  const cleanParagraphText = (pXml: string): string => {
    const cleanedXml = pXml
      .replace(/<mc:Fallback[\s\S]*?<\/mc:Fallback>/gi, '')
      .replace(/<w:del[\s\S]*?<\/w:del>/gi, '');
    const tokens = cleanedXml.match(/<w:(?:t|tab|br|cr)\b[^>]*>[\s\S]*?<\/w:t>|<w:(?:tab|br|cr)\b[^>]*\/?>/gi) || [];
    let out = '';
    for (const tok of tokens) {
      if (/^<w:tab\b/i.test(tok)) {
        out += ' ';
      } else if (/^<w:(?:br|cr)\b/i.test(tok)) {
        out += ' ';
      } else {
        const inner = tok.replace(/^<w:t\b[^>]*>|<\/w:t>$/gi, '');
        out += decodeXmlEntities(inner);
      }
    }
    return out.replace(/\s+/g, ' ').trim();
  };

  try {
    const JSZip = (await import('jszip')).default || (await import('jszip'));
    const zip = await JSZip.loadAsync(buffer);
    const docEntry = zip.files['word/document.xml'];
    if (docEntry) {
      const rawXml = await docEntry.async('string');
      const bodyMatch = rawXml.match(/<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i);
      const bodyXml = (bodyMatch ? bodyMatch[1] : rawXml)
        .replace(/<mc:Fallback[\s\S]*?<\/mc:Fallback>/gi, '')
        .replace(/<w:del[\s\S]*?<\/w:del>/gi, '');

      // Tokenizar bloques de nivel superior dentro de w:body (<w:p> y <w:tbl>) manteniendo el orden exacto
      const blocks: string[] = [];
      let pos = 0;
      while (pos < bodyXml.length) {
        const nextP = bodyXml.indexOf('<w:p', pos);
        const nextTbl = bodyXml.indexOf('<w:tbl', pos);
        if (nextP === -1 && nextTbl === -1) break;

        if (nextTbl !== -1 && (nextP === -1 || nextTbl < nextP)) {
          const endTag = '</w:tbl>';
          let depth = 0;
          let scan = nextTbl;
          let closeIdx = -1;
          while (scan < bodyXml.length) {
            const openIdx = bodyXml.indexOf('<w:tbl', scan);
            const cIdx = bodyXml.indexOf(endTag, scan);
            if (cIdx === -1) break;
            if (openIdx !== -1 && openIdx < cIdx) {
              const afterChar = bodyXml[openIdx + 6];
              if (afterChar === '>' || afterChar === ' ' || afterChar === '/') depth++;
              scan = openIdx + 6;
            } else {
              depth--;
              if (depth <= 0) {
                closeIdx = cIdx + endTag.length;
                break;
              }
              scan = cIdx + endTag.length;
            }
          }
          if (closeIdx === -1) break;
          const tblXml = bodyXml.slice(nextTbl, closeIdx);
          const rowMatches = [...tblXml.matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/gi)];
          const mdRows: string[] = [];
          for (const rMatch of rowMatches) {
            const cellMatches = [...rMatch[1].matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/gi)];
            const cellTexts = cellMatches.map((cMatch) => {
              const pMatches = [...cMatch[1].matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/gi)];
              const parts = pMatches
                .map((pm) => cleanParagraphText(pm[0]))
                .filter(Boolean);
              return parts.join(' / ').replace(/\|/g, '/').trim();
            });
            if (cellTexts.some(Boolean)) {
              mdRows.push(`| ${cellTexts.join(' | ')} |`);
            }
          }
          if (mdRows.length > 0) {
            const firstCols = Math.max(1, (mdRows[0].match(/\|/g)?.length || 2) - 1);
            const sep = `| ${Array(firstCols).fill('---').join(' | ')} |`;
            const tableMd = mdRows.length > 1
              ? [mdRows[0], sep, ...mdRows.slice(1)].join('\n')
              : mdRows[0];
            blocks.push(tableMd);
          }
          pos = closeIdx;
        } else {
          const afterChar = bodyXml[nextP + 4];
          if (afterChar !== '>' && afterChar !== ' ' && afterChar !== '/') {
            pos = nextP + 4;
            continue;
          }
          const selfClose = bodyXml.indexOf('/>', nextP);
          const tagClose = bodyXml.indexOf('>', nextP);
          if (selfClose !== -1 && selfClose < tagClose + 2) {
            pos = selfClose + 2;
            continue;
          }
          const closeP = bodyXml.indexOf('</w:p>', nextP);
          if (closeP === -1) break;
          const pXml = bodyXml.slice(nextP, closeP + 6);
          const pText = cleanParagraphText(pXml);
          if (pText) blocks.push(pText);
          pos = closeP + 6;
        }
      }

      const structured = blocks.join('\n\n').trim();
      if (structured.length >= 25) {
        return structured;
      }
    }
  } catch (xmlErr: any) {
    console.warn('[Files] Error en extracción estructurada DOCX, usando mammoth:', xmlErr?.message || xmlErr);
  }

  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ buffer });
  return (result.value || '').trim();
}

