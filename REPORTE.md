# REPORTE DE INVESTIGACIÓN Y SELECCIÓN TECNOLÓGICA — DOCENTIA

**Fecha:** 2026-12-18  
**Stack actual del proyecto:** TypeScript `^5.7.3`, React `^18.3.1` + Vite `^6.0.7` (frontend), Express `^4.21.2` + Drizzle ORM + Neon PostgreSQL (backend, `--max-old-space-size=450`), OpenRouter (`anthropic/claude-haiku-5.5`).  
**Regla de verificación:** Solo se consignan URLs, licencias, versiones y precios verificados mediante búsqueda web/documentación oficial en esta sesión. Donde no se verificó un dato puntual (ej. fecha exacta de último commit), se indica **"no verificado"**.

---

## 1. Documentos Word (`.docx`) con diseño y plantillas

| Candidato | URL oficial | Licencia | Última versión estable | Mantenimiento | Documentación | Español / Tildes | Dependencias pesadas | Costo | Riesgos |
|---|---|---|---|---|---|---|---|---|---|
| **`docx` (npm)** *(Ya instalado: `^9.7.1`)* | https://github.com/dolanmiu/docx | **MIT** | `^9.7.1` (en repo) | Activo | Muy buena | Sí (UTF-8 nativo) | Ninguna (JS puro + `jszip`) | Gratis | API declarativa verbosa; requiere capa propia de componentes |
| **`docxtemplater`** | https://github.com/open-xml-templating/docxtemplater | **Dual MIT / GPLv3** (módulos avanzados comerciales) | no verificado | Activo | Buena | Sí | Ninguna | Core gratis; tablas dinámicas/imágenes/HTML requieren licencia paga | Riesgo de licencia/costo en SaaS si se necesitan módulos pagos |
| **`docxtpl` (`python-docx-template`)** | https://github.com/elapouya/python-docx-template | **LGPL-2.1** | `0.20.2` | Activo | Buena | Sí | Requiere runtime Python + `python-docx` + Jinja2 | Gratis | Rompe el stack 100% TypeScript/Node; obliga a microservicio Python |

- **Elegido:** **`docx` (`dolanmiu/docx`)** — MIT, ya está en producción (`^9.7.1`), 100% TypeScript, sin dependencias nativas ni licencias pagas para tablas/imágenes.
- **Respaldo:** `docxtemplater` (solo núcleo MIT si en el futuro se quisieran plantillas `.docx` subidas por colegios).

---

## 2. Presentaciones (`.pptx`) a partir de datos

| Candidato | URL oficial | Licencia | Última versión estable | Mantenimiento | Documentación | Español / Tildes | Dependencias pesadas | Costo | Riesgos |
|---|---|---|---|---|---|---|---|---|---|
| **`PptxGenJS`** | https://github.com/gitbrent/PptxGenJS | **MIT** | `v4.0.1` | Activo | Muy buena | Sí (UTF-8 nativo) | Ninguna (Node y Browser) | Gratis | Posicionamiento absoluto en pulgadas; requiere sistema de layout/grilla propio |
| **`pptx-automizer`** | https://github.com/singerla/pptx-automizer | **MIT** | `v0.9.4` | Activo | Buena | Sí | `jszip` / XML | Gratis | Pensado para modificar `.pptx` existentes; menos flexible para generar desde cero |
| **`python-pptx`** | https://github.com/scanny/python-pptx | **MIT** | `0.6.23` / `1.0.0` | Activo | Muy buena | Sí | Runtime Python + `lxml` + `Pillow` | Gratis | Exige servicio Python separado del backend Node/Express |

- **Elegido:** **`PptxGenJS`** — MIT, TypeScript/JS puro, funciona tanto en Node como en navegador, permite exportar `.pptx` editable nativo con gráficos, tablas y temas por nivel educativo.
- **Respaldo:** `pptx-automizer` (para plantillas institucionales pre-diseñadas).

---

## 3. PDF de alta calidad desde HTML/CSS

| Candidato | URL oficial | Licencia | Última versión estable | Mantenimiento | Documentación | Español / Tildes | Dependencias pesadas | Costo | Riesgos |
|---|---|---|---|---|---|---|---|---|---|
| **`Playwright` (`page.pdf()`)** | https://github.com/microsoft/playwright | **Apache 2.0** | `v1.66.1` | Muy activo | Excelente | Sí (fuentes del sistema/web) | Chromium headless (~300 MB en contenedor) | Gratis | Alto consumo de RAM en Render 512 MB; conviene worker dedicado o Docker ≥1 GB |
| **`Puppeteer` (`page.pdf()`)** | https://github.com/puppeteer/puppeteer | **Apache 2.0** | `v26.3.0` | Muy activo | Excelente | Sí | Chromium headless | Gratis | Mismo consumo de RAM que Playwright; menor soporte multi-navegador |
| **`WeasyPrint`** | https://github.com/Kozea/WeasyPrint | **BSD 3-Clause** | `v70.0` | Muy activo | Muy buena | Sí | Python + Cairo + Pango + GDK-PixBuf | Gratis | Requiere runtime Python y librerías C del sistema |

- **Elegido:** **`Playwright` (Chromium HTML/CSS → PDF)** como motor editorial unificado cuando se ejecute en Docker/worker con ≥1 GB RAM, manteniendo `jsPDF` en cliente como respaldo sin servidor.
- **Respaldo:** `jsPDF` (`^4.2.1`, ya instalado en frontend) para exportación instantánea en navegador sin costo de servidor.

---

## 4. Salida estructurada del modelo (JSON con esquema y reintentos)

| Candidato | URL oficial | Licencia | Última versión estable | Mantenimiento | Documentación | Español / Tildes | Dependencias pesadas | Costo | Riesgos |
|---|---|---|---|---|---|---|---|---|---|
| **`Zod` + OpenRouter `response_format: json_schema`** | https://github.com/colinhacks/zod / https://openrouter.ai | **MIT** (Zod) | no verificado | Muy activo | Excelente | Sí | Ninguna | Gratis | Algunos modelos baratos en OpenRouter requieren fallback de extracción + reintento |
| **`@instructor-ai/instructor` (`instructor-js`)** | https://github.com/instructor-ai/instructor-js | **MIT** | no verificado | Activo | Buena | Sí | Cliente OpenAI SDK | Gratis | Añade abstracción extra sobre OpenRouter cuando ya tenemos `openrouter.ts` |
| **Validador propio + `JSON.parse` (`examSchema.ts`)** | En repo (`backend/src/lib/examSchema.ts`) | Propio | N/A | Activo | Interna | Sí | Ninguna | Gratis | Sin Zod formal es más propenso a errores de tipos en nuevos esquemas |

- **Elegido:** **`Zod` + `response_format: json_schema` en OpenRouter + 1 reintento automático con feedback de error**.
- **Respaldo:** Normalizador tolerante actual (`extractStructuredExamJson` en `examSchema.ts`).

---

## 5. Diagramas y gráficos por código

| Candidato | URL oficial | Licencia | Última versión estable | Mantenimiento | Documentación | Español / Tildes | Dependencias pesadas | Costo | Riesgos |
|---|---|---|---|---|---|---|---|---|---|
| **`Mermaid`** *(Ya instalado: `^12.3.0`)* | https://github.com/mermaid-js/mermaid | **MIT** | `v13.0.0` (repo `^12.3.0`) | Muy activo | Excelente | Sí | DOM/SVG en navegador o Playwright | Gratis | En Node puro sin DOM requiere Playwright/JSDOM para rasterizar a PNG |
| **`@viz-js/viz` (Graphviz WASM)** | https://github.com/mdaines/viz-js | **MIT** | `v3.32.0` | Activo | Buena | Sí | Binario WASM (~2 MB) | Gratis | Sintaxis DOT menos intuitiva para LLMs que Mermaid, pero layout superior para redes tróficas |
| **`Apache ECharts`** *(Ya instalado: `recharts`)* | https://github.com/apache/echarts | **Apache 2.0** | `v6.1.0` | Muy activo | Excelente | Sí | Canvas/SVG | Gratis | Orientado a gráficos estadísticos (barras, líneas), no a diagramas conceptuales |

- **Elegido:** **`Mermaid`** (redes tróficas, mapas conceptuales, líneas de tiempo) + **`@viz-js/viz`** (grafos complejos) + **SVG determinista propio** para esquemas escolares.
- **Respaldo:** `Apache ECharts` para gráficos estadísticos en Matemática/Ciencia.

---

## 6. Íconos e ilustraciones con licencia comercial

| Candidato | URL oficial | Licencia | Última versión estable | Mantenimiento | Documentación | Español / Tildes | Dependencias pesadas | Costo | Riesgos |
|---|---|---|---|---|---|---|---|---|---|
| **`Lucide Icons`** *(Ya instalado: `^0.468.0`)* | https://github.com/lucide-icons/lucide | **ISC** (115 íconos Feather en MIT) | `^0.468.0` | Muy activo | Excelente | N/A (SVG) | Ninguna | Gratis | Solo íconos de interfaz/esquemas, no ilustraciones complejas |
| **`Iconify`** | https://github.com/iconify/iconify | **MIT** (framework; cada set tiene su licencia) | no verificado | Muy activo | Excelente | N/A (SVG) | Ninguna | Gratis | Hay que filtrar por sets MIT/CC0 para evitar licencias incompatibles |
| **`unDraw`** | https://undraw.co | **Licencia propia unDraw** | N/A | Activo | Buena | N/A (SVG) | Ninguna | Gratis | **Prohibido** usar en datasets de entrenamiento IA o redistribuir como pack |

- **Elegido:** **`Lucide Icons`** (UI y encabezados de fichas/diapositivas) + **`unDraw`** (ilustraciones SVG estáticas curadas en banco propio, nunca para entrenar IA).
- **Respaldo:** Sets MIT/Apache dentro de `Iconify`.

---

## 7. Imágenes con IA baratas por API

| Candidato | Fuente / Proveedor | Licencia de uso | Costo verificado por imagen | Límites / Notas |
|---|---|---|---|---|
| **`FLUX.1 [schnell]` vía fal.ai** | https://fal.ai | Comercial (según proveedor) | **USD $0.003 / megapíxel** (1024×1024 = $0.003) | Muy rápido (1–4 pasos); ideal para cuentos, fichas de Inicial/Primaria |
| **`FLUX.1 [schnell]` vía Together AI** | https://www.together.ai | Comercial | **USD $0.0027 – $0.005 / imagen** | Alternativa serverless económica |
| **`OpenAI gpt-image-1`** | https://openai.com/api | Comercial | **~$0.011–$0.015** (baja), **~$0.04–$0.042** (media), **~$0.17–$0.21** (alta) | Excelente texto dentro de imagen, pero 4x–14x más caro que FLUX.1 schnell |

- **Elegido:** **`FLUX.1 [schnell]` (fal.ai)** a **$0.003/imagen**, protegido por política de 3 niveles y cuota mensual por docente.
- **Respaldo:** `gpt-image-1` (calidad baja/media) solo cuando la imagen requiera texto legible en español.

---

## 8. Hojas de trabajo y material interactivo (sopas de letras, crucigramas)

| Candidato | URL oficial | Licencia | Mantenimiento | Dependencias pesadas | Costo |
|---|---|---|---|---|---|
| **`@blex41/word-search`** | https://github.com/blex41/word-search | **MIT** | Activo | Ninguna | Gratis |
| **`wordfind`** | https://github.com/bunkat/wordfind | **MIT** | Estable (sin deps) | Ninguna | Gratis |
| **`crossword-layout-generator`** | https://github.com/MichaelWehar/Crossword-Layout-Generator | **MIT** | Estable | Ninguna | Gratis |

- **Elegido:** **`@blex41/word-search`** (sopas de letras en TS/JS) + **`crossword-layout-generator`** (crucigramas con grilla 2D en JSON).

---

## 9. Frameworks de orquestación de agentes/flujos

| Candidato | URL oficial | Licencia | Veredicto |
|---|---|---|---|
| **Pipeline TypeScript directo (sin framework)** | N/A | N/A | **RECOMENDADO.** Un flujo lineal `Formulario → RAG CNEB → LLM JSON → Validador Zod → Armador` no necesita grafos de agentes; evita latencia y ~150 KB–2 MB de dependencias |
| **`Vercel AI SDK`** | https://github.com/vercel/ai | **Apache 2.0** | Útil solo si se quisiera estandarizar `generateObject` / `streamObject`, pero `openrouter.ts` ya está implementado |
| **`LangGraph.js`** | https://github.com/langchain-ai/langgraphjs | **MIT** | Complejidad innecesaria para generación documental determinista |
| **`Mastra`** | https://github.com/mastra-ai/mastra | **Apache 2.0** (core) / EE | Complejidad innecesaria |

---

## 10. Fuentes de datos del CNEB (MINEDU Perú)

- **Fuentes oficiales verificadas:**
  - Portal Currículo Nacional MINEDU: https://www.minedu.gob.pe/curriculo/
  - Plataforma Currículo Nacional: https://curriculonacional.pe/
  - Contienen los PDFs oficiales del **CNEB** y los **Programas Curriculares de Inicial, Primaria y Secundaria** (competencias, capacidades, estándares por ciclo y desempeños por edad/grado).
- **Estado de disponibilidad como API/JSON oficial:** **No existe una API JSON pública oficial del MINEDU**; los datos oficiales están en PDFs.
- **Cómo cargarlos sin inventar desempeños:** Extraer e indexar los PDFs oficiales de Inicial, Primaria y Secundaria (como ya hace `ingest:docling` en `backend/src/scripts/`) hacia tablas estructuradas JSON/PostgreSQL (`competencias`, `capacidades`, `desempenos_oficiales`) e inyectar únicamente los registros reales del grado/área seleccionados en el formulario, diferenciando explícitamente *"desempeño oficial CNEB"* de *"desempeño precisado del instrumento"*.
