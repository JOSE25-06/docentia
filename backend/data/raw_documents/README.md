# Centro de Ingesta Documental Local — SKULL CNEB 2026

Esta carpeta es el punto de entrada para alimentar la memoria especializada de los 8 profesores de SKULL mediante **Docling**.

## Carpetas por Docente:

* `mateo/` → **Prof. Mateo (Matemática)**: Coloca aquí boletines de vectores, álgebra, trigonometría, geometría, estadística y problemas tipo examen de admisión.
* `carmen/` → **Prof. Carmen (Comunicación)**: Lecturas seleccionadas, textos argumentativos, ensayos y guías de comprensión lectora.
* `diego/` → **Prof. Diego (Ciencia y Tecnología)**: Fichas de laboratorio, guías de indagación científica, experimentos y problemas de física/química.
* `rosa/` → **Prof. Rosa (Ciencias Sociales y DPCC)**: Fuentes históricas primarias, dilemas morales, casos de deliberación ciudadana.
* `carlos/` → **Prof. Carlos (EPT)**: Lienzos Lean Canvas, proyectos de emprendimiento, guías de Design Thinking.
* `lucia/` → **Prof. Lucía (Primaria Integral EBR)**: Fichas vivenciales, cuentos estructurados, material para aulas multigrado.
* `patricia/` → **Asesora Patricia (Evaluación Formativa)**: Rúbricas oficiales de MINEDU, escalas valorativas y matrices de criterios.
* `andres/` → **Prof. Andrés (Tutoría y Convivencia)**: Dinámicas socioemocionales, hojas de reflexión y proyectos de vida.

## Formatos admitidos:
* Documentos PDF (`.pdf`)
* Documentos Word (`.docx`)
* Presentaciones (`.pptx`)

## ¿Cómo ejecutar la ingesta?
Desde la carpeta raíz del proyecto, ejecuta en la terminal:
```bash
python skull-main/backend/scripts/ingest_docling.py
```
Docling procesará los archivos, extraerá los textos limpios en formato Markdown, convertirá ecuaciones a LaTeX y recortará los gráficos y figuras de los problemas para que los profesores puedan usarlos automáticamente en sus prácticas.

