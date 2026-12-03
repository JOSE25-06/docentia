# Banco de Trabajo Oficial y Memoria Curricular — Prof. Carmen (Comunicación CNEB 2026)

> **Estado:** Implementado, verificado y activo en la plataforma SKULL.  
> **Alcance:** Cobertura de los 11 grados de la Educación Básica Regular (1.° a 6.° de Primaria y 1.° a 5.° de Secundaria).

---

## 1. Resumen de la Arquitectura Implementada

Se ha consolidado el **repositorio pedagógico especializado para la Profesora Carmen**, docente de Comunicación en SKULL. Siguiendo la recomendación de alta densidad pedagógica:

1. **Cero Basura Pedagógica:** Se prescindió de libros escolares genéricos de 200 páginas llenos de renglones en blanco (*"Escribe aquí: ______"*) y dibujos decorativos.
2. **Kits Oficiales de Evaluación Diagnóstica (UMC / MINEDU):** Se descargaron de forma automatizada los **11 cuadernillos oficiales de evaluación de lectura** producidos por la Oficina de Medición de la Calidad de los Aprendizajes (UMC), los cuales contienen textos reales (narrativos, expositivos, infografías y argumentativos) con preguntas ordenadas en los 3 niveles de comprensión:
   - **Nivel Literal:** Obtiene información explícita del texto.
   - **Nivel Inferencial:** Deduce intenciones, relaciones causa-efecto y significado implícito.
   - **Nivel Crítico-Reflexivo:** Evalúa la postura del autor, validez de argumentos y contexto sociocultural.
3. **Clasificación y Auto-etiquetado por Grados:** Cada lectura y ejercicio se etiqueta automáticamente con su Nivel, Grado y Ciclo CNEB correspondiente.

---

## 2. Inventario de los 11 Kits Oficiales Descargados

Los 11 cuadernillos oficiales fueron extraídos directamente desde el repositorio DSpace del Ministerio de Educación del Perú e integrados en `backend/data/raw_documents/carmen/`:

| Nivel Educativo | Ciclo CNEB | Grado | Documento Oficial MINEDU Descargado | Handle DSpace |
| :--- | :--- | :--- | :--- | :--- |
| **Primaria** | Ciclo III | **1.° Grado** | `Kit_Evaluacion_Diagnostica_Lectura_1_Primaria.pdf` | `7979` |
| **Primaria** | Ciclo III | **2.° Grado** | `Kit_Evaluacion_Diagnostica_Lectura_2_Primaria.pdf` | `7980` |
| **Primaria** | Ciclo IV | **3.° Grado** | `Kit_Evaluacion_Diagnostica_Lectura_3_Primaria.pdf` | `7981` |
| **Primaria** | Ciclo IV | **4.° Grado** | `Kit_Evaluacion_Diagnostica_Lectura_4_Primaria.pdf` | `7982` |
| **Primaria** | Ciclo V | **5.° Grado** | `Kit_Evaluacion_Diagnostica_Lectura_5_Primaria.pdf` | `7983` |
| **Primaria** | Ciclo V | **6.° Grado** | `Kit_Evaluacion_Diagnostica_Lectura_6_Primaria.pdf` | `7984` |
| **Secundaria** | Ciclo VI | **1.° Año** | `Kit_Evaluacion_Diagnostica_Lectura_1_Secundaria.pdf` | `8075` |
| **Secundaria** | Ciclo VI | **2.° Año** | `Kit_Evaluacion_Diagnostica_Lectura_2_Secundaria.pdf` | `8076` |
| **Secundaria** | Ciclo VII | **3.° Año** | `Kit_Evaluacion_Diagnostica_Lectura_3_Secundaria.pdf` | `8077` |
| **Secundaria** | Ciclo VII | **4.° Año** | `Kit_Evaluacion_Diagnostica_Lectura_4_Secundaria.pdf` | `8078` |
| **Secundaria** | Ciclo VII | **5.° Año** | `Kit_Evaluacion_Diagnostica_Lectura_5_Secundaria.pdf` | `8079` |

---

## 3. Funcionamiento del Filtro de Grados en el Chat

Para evitar que se mezclen niveles de dificultad entre primaria y secundaria:

1. **Detección Automática de Contexto:**  
   Cuando el docente entra a chatear con Carmen, el sistema detecta el salón activo (ej. `2° "A"` o `5° Secundaria`) o las palabras del mensaje (ej. *"necesito una lectura para 3° de primaria"*).
2. **Inyección Selectiva:**  
   En `backend/src/knowledge/index.ts`, la función `loadDoclingKnowledge(normId, context)` filtra el archivo `banco_problemas_docling.json` y **solo entrega a la IA las lecturas y preguntas correspondientes al grado solicitado**.
3. **Resultado:**
   - Para **1° o 2° de Primaria**: Carmen formula lecturas breves con vocabulario fonético, imágenes explicativas y preguntas literales directas.
   - Para **4° o 5° de Secundaria**: Carmen genera ensayos, artículos de opinión, análisis de postura del autor y preguntas inferenciales/críticas preuniversitarias.

---

## 4. Scripts y Comandos de Mantenimiento

Se crearon dos herramientas de automatización en `skull-main/backend/scripts/`:

### A. Descarga Automática de Kits Oficiales
Permite descargar o verificar en cualquier momento los 11 cuadernillos oficiales:
```powershell
python backend/scripts/download_minedu_kits.py
```

### B. Ingesta Inteligente con Docling
Procesa los cuadernos, extrae el texto limpio y recorta las figuras geométricas e infografías:
```powershell
# Ingestar todos los kits de Carmen
python backend/scripts/ingest_docling.py --agent carmen --file "Kit_Evaluacion_Diagnostica_Lectura"
```

