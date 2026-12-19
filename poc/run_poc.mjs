import fs from 'node:fs';
import path from 'node:path';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';

const THEMES = {
  Inicial: { primary: 'D97706', light: 'FEF3C7', text: '1F2937' },
  Primaria: { primary: '0F766E', light: 'CCFBF1', text: '1E293B' },
  Secundaria: { primary: '1E3A5F', light: 'EBF3FA', text: '334155' },
};

const exam = JSON.parse(fs.readFileSync(path.resolve('examen_ejemplo.json'), 'utf8'));
const theme = THEMES[exam.nivel] || THEMES.Secundaria;
const outDir = path.resolve('output');
fs.mkdirSync(outDir, { recursive: true });

function makeCell(text, bold = false, bg = null, widthPct = 25) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: bg ? { type: ShadingType.CLEAR, fill: bg } : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [new TextRun({ text, font: 'Arial', size: 20, bold, color: bg === theme.primary ? 'FFFFFF' : '000000' })],
      }),
    ],
  });
}

// 1. EXAMEN DOCX
const t0 = performance.now();
const docChildren = [
  new Paragraph({
    children: [new TextRun({ text: exam.matriz_especificaciones.titulo, font: 'Arial', size: 28, bold: true, color: theme.primary })],
    spacing: { after: 120 },
  }),
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('N.°', true, theme.primary, 8),
          makeCell('Capacidad', true, theme.primary, 24),
          makeCell('Desempeño precisado', true, theme.primary, 24),
          makeCell('Indicador', true, theme.primary, 24),
          makeCell('Dificultad', true, theme.primary, 20),
        ],
      }),
      ...exam.matriz_especificaciones.filas.map(
        (f, i) =>
          new TableRow({
            cantSplit: true,
            children: [
              makeCell(String(i + 1), true, null, 8),
              makeCell(f.capacidad, false, null, 24),
              makeCell(f.desempeno_precisado, false, null, 24),
              makeCell(f.indicador, false, null, 24),
              makeCell(f.dificultad, false, null, 20),
            ],
          })
      ),
    ],
  }),
  new Paragraph({
    pageBreakBefore: true,
    keepNext: true,
    children: [new TextRun({ text: exam.examen_estudiante.titulo, font: 'Arial', size: 28, bold: true, color: theme.primary })],
    spacing: { after: 120 },
  }),
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [makeCell('Apellidos y nombres: ________________________', false, theme.light, 65), makeCell('Fecha: ____ / ____ / 2026', false, theme.light, 35)],
      }),
      new TableRow({
        children: [makeCell(`Grado y sección: ${exam.examen_estudiante.grado_seccion}`, false, null, 65), makeCell(`Duración: ${exam.examen_estudiante.duracion_minutos} min`, false, null, 35)],
      }),
    ],
  }),
];

let qNum = 0;
for (const sec of exam.examen_estudiante.secciones) {
  docChildren.push(
    new Paragraph({
      keepNext: true,
      spacing: { before: 200, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: theme.primary } },
      children: [new TextRun({ text: sec.titulo, font: 'Arial', size: 24, bold: true, color: theme.primary })],
    })
  );
  if (sec.placeholder_imagen) {
    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
        border: {
          top: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
          bottom: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
          left: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
          right: { style: BorderStyle.DASHED, size: 6, color: '64748B' },
        },
        spacing: { before: 120, after: 120 },
        children: [new TextRun({ text: `Espacio para insertar imagen: ${sec.placeholder_imagen}`, font: 'Arial', size: 20, italics: true, color: '475569' })],
      })
    );
  }
  for (const q of sec.preguntas) {
    qNum++;
    if (q.tipo === 'opcion_multiple') {
      docChildren.push(
        new Paragraph({ keepNext: true, spacing: { before: 100, after: 40 }, children: [new TextRun({ text: `${qNum}. ${q.enunciado}`, font: 'Arial', size: 22, bold: true })] })
      );
      const letters = ['a', 'b', 'c', 'd'];
      q.opciones.forEach((opt, idx) => {
        docChildren.push(
          new Paragraph({ indent: { left: 340 }, spacing: { after: 20 }, children: [new TextRun({ text: `${letters[idx]}) ${opt}`, font: 'Arial', size: 21 })] })
        );
      });
    } else if (q.tipo === 'verdadero_falso') {
      docChildren.push(
        new Paragraph({ keepNext: true, spacing: { before: 100, after: 40 }, children: [new TextRun({ text: `${qNum}. ${q.enunciado}   [  ] V   [  ] F`, font: 'Arial', size: 22, bold: true })] }),
        new Paragraph({ indent: { left: 340 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } }, spacing: { after: 120 }, children: [new TextRun({ text: 'Justificación:', font: 'Arial', size: 20, italics: true, color: '475569' })] })
      );
    } else if (q.tipo === 'relacionar') {
      docChildren.push(
        new Paragraph({ keepNext: true, spacing: { before: 100, after: 60 }, children: [new TextRun({ text: `${qNum}. ${q.consigna}`, font: 'Arial', size: 22, bold: true })] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({ tableHeader: true, children: [makeCell('Columna A', true, theme.primary, 42), makeCell('Rpta.', true, theme.primary, 16), makeCell('Columna B', true, theme.primary, 42)] }),
            ...q.columna_izquierda.map((l, i) => new TableRow({ cantSplit: true, children: [makeCell(l, false, null, 42), makeCell('(    )', false, null, 16), makeCell(q.columna_derecha[i] || '', false, null, 42)] })),
          ],
        })
      );
    } else {
      docChildren.push(
        new Paragraph({ keepNext: true, spacing: { before: 100, after: 60 }, children: [new TextRun({ text: `${qNum}. ${q.enunciado}`, font: 'Arial', size: 22, bold: true })] }),
        new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } }, spacing: { after: 160 }, children: [] }),
        new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } }, spacing: { after: 160 }, children: [] })
      );
    }
  }
}

docChildren.push(
  new Paragraph({ pageBreakBefore: true, keepNext: true, children: [new TextRun({ text: 'CLAVE DE RESPUESTAS (USO DOCENTE)', font: 'Arial', size: 26, bold: true, color: theme.primary })] }),
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: [makeCell('N.°', true, theme.primary, 10), makeCell('Respuesta', true, theme.primary, 25), makeCell('Fundamentación', true, theme.primary, 40), makeCell('Criterio', true, theme.primary, 25)] }),
      ...exam.clave_respuestas.map((k, i) => new TableRow({ cantSplit: true, children: [makeCell(String(i + 1), true, null, 10), makeCell(k.respuesta_correcta, false, null, 25), makeCell(k.fundamentacion_cientifica, false, null, 40), makeCell(k.criterio_evaluacion, false, null, 25)] })),
    ],
  })
);

const examDoc = new Document({
  sections: [{
    properties: {
      page: {
        size: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
        margin: { top: convertMillimetersToTwip(20), right: convertMillimetersToTwip(20), bottom: convertMillimetersToTwip(20), left: convertMillimetersToTwip(20) },
      },
    },
    children: docChildren,
  }],
});

const examDocxBuf = await Packer.toBuffer(examDoc);
fs.writeFileSync(path.join(outDir, 'examen.docx'), examDocxBuf);
const tExamDocx = (performance.now() - t0).toFixed(1);

// 2. EXAMEN PDF (jsPDF)
const t1 = performance.now();
const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
pdf.setFont('helvetica', 'bold');
pdf.setFontSize(14);
pdf.text(exam.matriz_especificaciones.titulo, 20, 22);
pdf.setFont('helvetica', 'normal');
pdf.setFontSize(10);
exam.matriz_especificaciones.filas.forEach((f, i) => {
  pdf.text(`${i + 1}. ${f.desempeno_precisado} (${f.dificultad})`, 20, 34 + i * 7);
});
pdf.addPage();
pdf.setFont('helvetica', 'bold');
pdf.setFontSize(14);
pdf.text(exam.examen_estudiante.titulo, 20, 22);
let py = 34;
let pq = 0;
for (const sec of exam.examen_estudiante.secciones) {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  if (py > 265) { pdf.addPage(); py = 22; }
  pdf.text(sec.titulo, 20, py);
  py += 7;
  for (const q of sec.preguntas) {
    pq++;
    if (py > 265) { pdf.addPage(); py = 22; }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.text(`${pq}. ${q.enunciado || q.consigna}`, 20, py, { maxWidth: 170 });
    py += 10;
  }
}
pdf.addPage();
pdf.setFont('helvetica', 'bold');
pdf.text('CLAVE DE RESPUESTAS (USO DOCENTE)', 20, 22);
const pdfOut = pdf.output('arraybuffer');
fs.writeFileSync(path.join(outDir, 'examen.pdf'), Buffer.from(pdfOut));
const tExamPdf = (performance.now() - t1).toFixed(1);

// 3. SESIÓN DE APRENDIZAJE 90 MIN (DOCX)
const t2 = performance.now();
const sesionDoc = new Document({
  sections: [{
    children: [
      new Paragraph({ children: [new TextRun({ text: 'SESIÓN DE APRENDIZAJE N.° 04 — 90 MINUTOS', font: 'Arial', size: 28, bold: true, color: theme.primary })], spacing: { after: 120 } }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: [makeCell('I.E.: I.E. Nuevo Horizonte', true, theme.light, 50), makeCell('Área: Ciencia y Tecnología', true, theme.light, 50)] }),
          new TableRow({ children: [makeCell('Grado: 2.° "A" Secundaria', false, null, 50), makeCell('Duración: 90 minutos', false, null, 50)] }),
        ],
      }),
      new Paragraph({ spacing: { before: 160, after: 60 }, children: [new TextRun({ text: 'I. PROPÓSITO DE APRENDIZAJE (CNEB)', font: 'Arial', size: 24, bold: true, color: theme.primary })] }),
      new Paragraph({ children: [new TextRun({ text: `Competencia: ${exam.matriz_especificaciones.competencia_cneb}`, font: 'Arial', size: 21 })] }),
      new Paragraph({ spacing: { before: 160, after: 60 }, children: [new TextRun({ text: 'II. SECUENCIA DIDÁCTICA (90 MIN)', font: 'Arial', size: 24, bold: true, color: theme.primary })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ tableHeader: true, children: [makeCell('Momento', true, theme.primary, 20), makeCell('Tiempo', true, theme.primary, 15), makeCell('Actividades y procesos pedagógicos', true, theme.primary, 65)] }),
          new TableRow({ cantSplit: true, children: [makeCell('Inicio', true, null, 20), makeCell('15 min', false, null, 15), makeCell('Motivación con caso del manglar de Tumbes, saberes previos y conflicto cognitivo.', false, null, 65)] }),
          new TableRow({ cantSplit: true, children: [makeCell('Desarrollo', true, null, 20), makeCell('60 min', false, null, 15), makeCell('Planteamiento del problema, análisis de redes tróficas peruanas, trabajo en equipos y argumentación.', false, null, 65)] }),
          new TableRow({ cantSplit: true, children: [makeCell('Cierre', true, null, 20), makeCell('15 min', false, null, 15), makeCell('Metacognición, socialización de conclusiones y evaluación formativa con lista de cotejo.', false, null, 65)] }),
        ],
      }),
    ],
  }],
});
const sesionBuf = await Packer.toBuffer(sesionDoc);
fs.writeFileSync(path.join(outDir, 'sesion_90min.docx'), sesionBuf);
const tSesion = (performance.now() - t2).toFixed(1);

// 4. PRESENTACIÓN 8 DIAPOSITIVAS (PPTX)
const t3 = performance.now();
const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_16x9';
const slidesData = [
  ['Ecosistemas y Redes Tróficas del Perú', 'Ciencia y Tecnología · 2.° de Secundaria · I.E. Nuevo Horizonte'],
  ['Propósito de la Sesión', 'Explicar el flujo de energía y el equilibrio en ecosistemas peruanos.'],
  ['Componentes del Ecosistema', 'Factores bióticos (seres vivos) y abióticos (agua, suelo, luz, salinidad).'],
  ['Productores y Consumidores', 'Autótrofos (totora, algarrobo, fitoplancton) y heterótrofos.'],
  ['Flujo de Energía (~10%)', 'La energía disminuye al subir de nivel trófico en la cadena alimentaria.'],
  ['Red Trófica: Manglar de Tumbes', 'Mangle rojo → Cangrejo/Caracol → Peces → Pelícano.'],
  ['Impacto Humano: Madre de Dios', 'Minería aurífera informal, deforestación y bioacumulación de mercurio.'],
  ['Reto y Metacognición', '¿Qué solución viable propones para proteger las redes tróficas locales?'],
];
slidesData.forEach(([title, body], idx) => {
  const slide = pptx.addSlide();
  slide.background = { color: idx === 0 ? theme.primary : 'FFFFFF' };
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.9, fill: { color: theme.primary } });
  slide.addText(title, { x: 0.6, y: idx === 0 ? 1.8 : 0.2, w: 8.8, h: 0.6, fontSize: idx === 0 ? 28 : 20, bold: true, color: 'FFFFFF', fontFace: 'Arial' });
  slide.addText(body, { x: 0.8, y: idx === 0 ? 2.8 : 1.5, w: 8.4, h: 2.5, fontSize: 18, color: idx === 0 ? 'EBF3FA' : '1E293B', fontFace: 'Arial' });
  slide.addText(`Diapositiva ${idx + 1} de 8 · Docentia CNEB`, { x: 0.6, y: 5.1, w: 8.8, h: 0.3, fontSize: 10, color: idx === 0 ? 'CBD5E1' : '64748B', fontFace: 'Arial' });
});
await pptx.writeFile({ fileName: path.join(outDir, 'presentacion_8slides.pptx') });
const tPptx = (performance.now() - t3).toFixed(1);

const stats = [
  ['examen.docx', tExamDocx, (examDocxBuf.byteLength / 1024).toFixed(1)],
  ['examen.pdf', tExamPdf, (pdfOut.byteLength / 1024).toFixed(1)],
  ['sesion_90min.docx', tSesion, (sesionBuf.byteLength / 1024).toFixed(1)],
  ['presentacion_8slides.pptx', tPptx, (fs.statSync(path.join(outDir, 'presentacion_8slides.pptx')).size / 1024).toFixed(1)],
];
console.table(stats.map(([Archivo, TiempoMs, PesoKB]) => ({ Archivo, TiempoMs, PesoKB })));
