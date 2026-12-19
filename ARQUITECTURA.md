# ARQUITECTURA PROPUESTA — DOCENTIA (MOTOR DOCUMENTAL CNEB)

**Fecha:** 2026-12-18

---

## 1. Flujo de Generación (End-to-End)

```text
[Formulario Docente]
  (Nivel, Grado, Área, Tema, Duración, Tipo)
         │
         ▼
[Capa de Grounding CNEB (PostgreSQL + pgvector)]
  Carga competencias, capacidades y desempeños oficiales reales
         │
         ▼
[Prompt Especializado + JSON Schema (OpenRouter)]
  claude-haiku-5.5 con response_format: json_schema
         │
         ▼
[Validador Determinista (Zod + Reglas Pedagógicas)]
  ├─ ¿Falla esquema, numeración o suma de puntos? ──► 1 reintento automático con error específico
  └─ Válido ──► Asigna IDs 1..N, calcula puntajes, separa bloque docente/estudiante
         │
         ▼
[Armador Editorial por Tipo (sin IA)]
  ├─ .docx  ──► docx (npm) con Design Tokens por nivel
  ├─ .pdf   ──► jsPDF (cliente) / Playwright HTML→PDF (worker ≥1 GB RAM)
  └─ .pptx  ──► PptxGenJS (16:9, temas por nivel)
         │
         ▼
[Descarga + Caché]
```

---

## 2. Esquemas JSON por Tipo de Documento

1. **`examen_v2.json`:** `matriz_especificaciones` + `examen_estudiante` (`opcion_multiple`, `verdadero_falso`, `relacionar`, `abierta`, `caso_lectura`, `placeholder_imagen`) + `clave_respuestas` + `criterios_evaluacion` (RVM 094-2020-MINEDU).
2. **`sesion_90min.json`:** `datos_informativos`, `proposito_cneb` (competencia, capacidades, desempeño oficial vs. precisado, enfoque transversal), `secuencia_didactica` (`inicio`, `desarrollo`, `cierre` con tiempos que sumen exacto la duración), `evaluacion_formativa` (criterios + instrumento).
3. **`ficha_trabajo.json`:** `encabezado`, `lectura_motivadora`, `marco_conceptual`, `actividades` (completar, relacionar, sopa de letras/crucigrama vía `@blex41/word-search` / `crossword-layout-generator`), `autoevaluacion`.
4. **`presentacion_pptx.json`:** `titulo`, `nivel`, `diapositivas[]` (`tipo`: portada | proposito | contenido | diagrama | actividad | cierre, `titulo`, `bullets[]`, `nota_docente`, `diagrama_mermaid?`).

---

## 3. Sistema de Temas Visuales por Nivel Educativo

| Nivel | Primario (HEX) | Fondo suave (HEX) | Texto (HEX) | Tipografía | Estilo editorial |
|---|---|---|---|---|---|
| **Inicial** | `#D97706` (Ámbar cálido) | `#FEF3C7` | `#1F2937` | Arial 12 pt | Espacios amplios, íconos grandes, casillas `[ ]` y líneas punteadas |
| **Primaria** | `#0F766E` (Verde esmeralda) | `#CCFBF1` | `#1E293B` | Arial 11 pt | Cajas lúdicas claras, lecturas enmarcadas, actividades guiadas |
| **Secundaria** | `#1E3A5F` (Azul institucional) | `#EBF3FA` | `#334155` | Arial 10.5–11 pt | Sobrio, imprimible en B/N, tablas finas `#CBD5E1` |

---

## 4. Política de Imágenes en 3 Niveles

1. **Nivel 1 — Banco propio gratis (costo $0):** Íconos `Lucide` (ISC) e ilustraciones SVG `unDraw` curadas localmente (nunca usadas para entrenar IA). Cubre ~70% de fichas y diapositivas.
2. **Nivel 2 — Diagramas por código gratis (costo $0):** `Mermaid` / `@viz-js/viz` / SVG determinista para redes tróficas, mapas conceptuales, líneas de tiempo y gráficos matemáticos.
3. **Nivel 3 — Imagen IA con cuota mensual:** `FLUX.1 [schnell]` vía fal.ai (**USD $0.003 / imagen 1024×1024**, verificado en dic. 2026) solo para cuentos o escenas ilustradas de Inicial/Primaria, con tope mensual por docente (ej. 20 imágenes/mes en plan básico).

---

## 5. Estrategia de Caché

- **Caché de datos CNEB:** En memoria/PostgreSQL por `(nivel, grado, area)`.
- **Caché de diagramas e imágenes IA:** Guardar en object storage/PostgreSQL el hash `(tema + prompt_normalizado)` para reutilizar ilustraciones entre docentes sin volver a pagar la generación.

---

## 6. Estimación de Costo por Documento (Fuentes verificadas dic. 2026)

| Componente | Modelo / Proveedor | Costo unitario | Fuente / Fecha |
|---|---|---|---|
| Texto JSON (Examen / Sesión ~3k–6k tokens) | `anthropic/claude-haiku-5.5` (OpenRouter) | ~$0.003 – $0.008 / doc | Tarifas OpenRouter (dic. 2026) |
| Imagen IA opcional (Nivel 3) | `FLUX.1 [schnell]` (fal.ai) | **$0.003 / imagen** | fal.ai pricing (dic. 2026) |
| Imagen IA alternativa con texto | `OpenAI gpt-image-1` (baja/media) | **$0.011 – $0.042 / imagen** | OpenAI API pricing (dic. 2026) |
| Armado DOCX / PDF / PPTX | `docx` + `PptxGenJS` + `jsPDF` | **$0.00** (cómputo cliente/Node) | N/A |

**Costo total estimado por documento:** **~$0.003 – $0.011 USD** (menos de 1.5 centavos de dólar por documento completo con imagen incluida).

---

## 7. Motor de calidad de documentos (Sesión V3 y Examen V2)

**Problema que resuelve:** el prompt anterior le entregaba al modelo una plantilla con frases genéricas ("Presentación del reto…") y el modelo las copiaba. Ahora la IA solo decide el *contenido* y todo lo demás es determinista.

```text
Mensaje del docente
   │  detectDocumentRequestFlags + detectRequestedDuration / QuestionCount / Vigesimal
   ▼
Directiva JSON (sessionJsonDirective.ts · buildOfficialExamDirective)
   │  estándar de calidad medible + ejemplo de profundidad + procesos didácticos por área
   ▼
Modelo (OpenRouter, streaming)
   ▼
Quality Gate (documentRepair.ts) ── sessionSchema.assessSessionQuality / examSchema.assessExamQuality
   ├─ sin observaciones ───────────────────────────────► se entrega
   └─ con observaciones ──► 1 reintento no-streaming con el feedback exacto ──► se conserva la mejor versión
   ▼
Normalización determinista (documentContract.ts)
   │  tiempos exactos (pasos → momento → sesión), puntaje vigesimal = 20, numeración, posición de la
   │  alternativa correcta equilibrada A–D, clave sincronizada
   ▼
Render sin IA: structuredSessionRenderer.ts / structuredExamRenderer.ts → DOCX · PDF · vista previa
```

**Sesión V3** (compatible con V2): `pasos[]` por momento (qué dice/hace el docente, qué hacen los estudiantes, preguntas guía, producto), `ficha_estudiante` con contenido real y `clave_docente`, `rubrica` AD/A/B/C, `atencion_diversidad` (DUA), `retroalimentacion`, `tarea_extension`, `reflexion_docente`.
**Examen V2+**: `nivel_cognitivo` (Bloom) por ítem, `procedimiento`, `errores_frecuentes` y `criterios_puntaje` en la clave, puntaje por pregunta visible en modo vigesimal.
**Plantilla propia del docente**: si el aula tiene plantilla (o adjunta una), se mantiene el modo "rellenado" Markdown para respetar su formato.
