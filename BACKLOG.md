# BACKLOG PRIORIZADO — DOCENTIA

**Objetivo:** Igualar o superar a CreaClass en calidad visual y alineación rigurosa al CNEB/MINEDU, manteniendo costo por documento < USD $0.015.

---

## Sprint 1 · Sesión de Aprendizaje (Dolor Principal)
- **T1.1** Definir esquema `SesionAprendizajeV2` en Zod (Datos Informativos, Propósito CNEB, Inicio/Desarrollo/Cierre con suma exacta de minutos, Lista de Cotejo).
  - *Criterio de aceptación:* 100% de sesiones generadas pasan validación Zod y la suma de tiempos coincide con la duración solicitada.
- **T1.2** Implementar armador `buildStructuredSessionDocx` y `buildStructuredSessionPdf` con temas por nivel (`Inicial`, `Primaria`, `Secundaria`).
  - *Criterio de aceptación:* Cero tablas cortadas, márgenes A4 de 2 cm y descarga < 200 ms.

## Sprint 2 · Examen y Evaluación Escrita (Consolidación)
- **T2.1** Activar `response_format: json_schema` + 1 reintento automático en `openrouter.ts` para `StructuredExamV2`.
  - *Criterio de aceptación:* >98% de respuestas válidas en el primer intento sin intervención manual.
- **T2.2** Integrar renderizado automático de redes tróficas/diagramas con `Mermaid` o `@viz-js/viz` cuando el examen incluya diagrama por código.
  - *Criterio de aceptación:* Diagrama vectorial nítido incrustado en DOCX y PDF.

## Sprint 3 · Unidad Didáctica
- **T3.1** Esquema `UnidadDidacticaV2` (Situación significativa, matriz de competencias, secuencia de sesiones, criterios RVM 094-2020).
  - *Criterio de aceptación:* Correspondencia 1:1 entre competencias de la unidad y sesiones listadas.

## Sprint 4 · Ficha de Trabajo y Material Lúdico
- **T4.1** Esquema `FichaTrabajoV2` + generadores deterministas `@blex41/word-search` (sopa de letras) y `crossword-layout-generator` (crucigrama).
  - *Criterio de aceptación:* Sopas de letras y crucigramas 100% resolubles con clave docente automática.
- **T4.2** Integrar banco SVG (`Lucide` + `unDraw`) y cuota mensual de `FLUX.1 [schnell]` ($0.003/img) para Inicial/Primaria.
  - *Criterio de aceptación:* Control de cuota por usuario activo y caché por hash de prompt.

## Sprint 5 · Presentaciones (`.pptx`)
- **T5.1** Esquema `PresentacionPptxV2` + armador con `PptxGenJS` (`LAYOUT_16x9`) y paletas por nivel educativo.
  - *Criterio de aceptación:* Archivo `.pptx` editable en PowerPoint/Google Slides con 8–12 diapositivas sin texto desbordado.

## Sprint 6 · Plan Anual y PDF Editorial Unificado
- **T6.1** Esquema `PlanAnualV2` (calendarización MINEDU, unidades por bimestre/trimestre).
- **T6.2** Evaluar worker Docker con `Playwright` (HTML/CSS → PDF) para paridad visual 100% si el presupuesto de infraestructura permite ≥1 GB RAM.
