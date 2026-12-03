#!/usr/bin/env python3
"""
Centro de Ingesta Documental Local con Docling — SKULL CNEB 2026
Procesa documentos PDF / Word de los 8 profesores, extrae fórmulas matemáticas en LaTeX,
conserva la estructura de 2 columnas y recorta las figuras geométricas/vectoriales.
"""

import sys
import os
import re
import json
import argparse
from pathlib import Path

# Configurar stdout en Windows para evitar UnicodeEncodeError
if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

# Directorios base del proyecto
BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DOCS_DIR = BASE_DIR / "data" / "raw_documents"
KNOWLEDGE_DIR = BASE_DIR / "src" / "knowledge"

SPECIALISTS = [
    "mateo",      # Matemática
    "carmen",     # Comunicación
    "diego",      # Ciencia y Tecnología
    "rosa",       # Ciencias Sociales y DPCC
    "carlos",     # EPT
    "lucia",      # Primaria Integral
    "patricia",   # Evaluación Formativa
    "andres",     # Tutoría
]

AGENT_TO_KNOWLEDGE_DIR = {
    "mateo": "matematica",
    "carmen": "comunicacion",
    "diego": "ciencia_tecnologia",
    "rosa": "ciencias_sociales",
    "carlos": "ept",
    "lucia": "primaria",
    "patricia": "evaluacion",
    "andres": "tutoria",
}

def extract_metadata_from_filename(filename: str):
    """
    Detecta automáticamente nivel (primaria/secundaria), grado (1° al 6°)
    y ciclo CNEB (III al VII) a partir del nombre del archivo oficial.
    """
    # Reemplazar guiones bajos, guiones y puntos por espacios para separar tokens limpiamente
    name = re.sub(r'[_.\-]+', ' ', filename.lower())
    
    # Nivel educativo
    nivel = "secundaria" if "secundaria" in name else ("primaria" if "primaria" in name else "general")
    
    # Grado escolar
    grado = None
    if re.search(r"\b1[°º]?\b|primer[oa]?\b|\buno\b", name):
        grado = "1"
    elif re.search(r"\b2[°º]?\b|segundo\b|\bdos\b", name):
        grado = "2"
    elif re.search(r"\b3[°º]?\b|tercer[oa]?\b|\btres\b", name):
        grado = "3"
    elif re.search(r"\b4[°º]?\b|cuarto\b|\bcuatro\b", name):
        grado = "4"
    elif re.search(r"\b5[°º]?\b|quinto\b|\bcinco\b", name):
        grado = "5"
    elif re.search(r"\b6[°º]?\b|sexto\b|\bseis\b", name):
        grado = "6"
        
    # Ciclo CNEB según norma técnica MINEDU
    ciclo = None
    if nivel == "primaria":
        if grado in ["1", "2"]:
            ciclo = "III"
        elif grado in ["3", "4"]:
            ciclo = "IV"
        elif grado in ["5", "6"]:
            ciclo = "V"
    elif nivel == "secundaria":
        if grado in ["1", "2"]:
            ciclo = "VI"
        elif grado in ["3", "4", "5"]:
            ciclo = "VII"

    return {
        "nivel": nivel,
        "grado": grado,
        "ciclo": ciclo
    }

def check_docling_installed():
    try:
        import docling
        return True
    except ImportError:
        return False

def extract_exercises_from_markdown(md_text, images_rel_path="recursos_graficos"):
    """
    Parsea el Markdown estructurado por Docling para aislar cada ejercicio
    con su número, enunciado, recorte de gráfico y alternativas a, b, c, d, e.
    """
    lines = md_text.replace("\r\n", "\n").split("\n")
    exercises = []
    current_ex = None

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        # Detección de inicio de ejercicio: "1.", "2)", "**1.**", etc.
        match_num = re.match(r"^(?:\*\*)?(\d{1,2})[.)](?:\*\*)?\s*(.*)$", stripped)
        if match_num:
            if current_ex:
                exercises.append(current_ex)
            current_ex = {
                "num": int(match_num.group(1)),
                "statement": match_num.group(2).strip(),
                "diagram_image": None,
                "options": [],
                "raw_lines": [stripped]
            }
            continue

        if current_ex:
            current_ex["raw_lines"].append(stripped)

            # Detección de imagen incrustada de Docling: ![Image](path/to/pic.png)
            img_match = re.search(r"!\[(.*?)\]\((.*?)\)", stripped)
            if img_match:
                img_path = img_match.group(2)
                # Normalizar a nombre de archivo relativo
                current_ex["diagram_image"] = f"{images_rel_path}/{Path(img_path).name}"
                continue

            # Detección de alternativas: "a) 1m  b) 2m ..." o en línea independiente
            if re.match(r"^[a-e]\)", stripped) or re.search(r"\b[a-e]\)\s+", stripped):
                current_ex["options"].append(stripped)
            else:
                # Líneas adicionales del enunciado del problema
                current_ex["statement"] += " " + stripped

    if current_ex:
        exercises.append(current_ex)

    return exercises

def process_specialist_documents(agent_id: str, file_filter: str = None, max_pages: int = None, limit: int = None):
    print(f"\n[{agent_id.upper()}] Buscando documentos en: data/raw_documents/{agent_id}/")
    agent_input_dir = RAW_DOCS_DIR / agent_id
    knowledge_subfolder = AGENT_TO_KNOWLEDGE_DIR.get(agent_id, agent_id)
    agent_output_dir = KNOWLEDGE_DIR / knowledge_subfolder
    recursos_dir = agent_output_dir / "recursos_graficos"

    agent_input_dir.mkdir(parents=True, exist_ok=True)
    agent_output_dir.mkdir(parents=True, exist_ok=True)
    recursos_dir.mkdir(parents=True, exist_ok=True)

    supported_files = list(agent_input_dir.glob("*.pdf")) + list(agent_input_dir.glob("*.docx")) + list(agent_input_dir.glob("*.pptx"))

    if file_filter:
        regex_filter = re.compile(file_filter, re.IGNORECASE)
        supported_files = [f for f in supported_files if regex_filter.search(f.name)]

    if limit and limit > 0:
        supported_files = supported_files[:limit]

    if not supported_files:
        print(f"  ℹ️  No hay archivos que coincidan en {agent_input_dir.relative_to(BASE_DIR)}")
        print(f"  👉 Coloca tus archivos ahí para procesarlos con Docling.")
        return

    print(f"  📄 Se procesarán {len(supported_files)} documento(s).")

    from docling.document_converter import DocumentConverter, PdfFormatOption
    from docling.datamodel.pipeline_options import PdfPipelineOptions
    from docling.datamodel.base_models import InputFormat

    # Configuración de pipeline de Docling con recorte de figuras y alta resolución
    pipeline_options = PdfPipelineOptions()
    pipeline_options.generate_picture_images = True
    pipeline_options.images_scale = 2.0  # Nitidez doble para diagramas

    doc_converter = DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options)
        }
    )

    all_exercises = []
    combined_markdown = []

    for file_path in supported_files:
        print(f"\n  🚀 Procesando con Docling: {file_path.name}...")
        meta = extract_metadata_from_filename(file_path.name)
        print(f"     🏷️ Metadatos CNEB: Nivel={meta['nivel']} | Grado={meta['grado']} | Ciclo={meta['ciclo']}")
        try:
            conv_target = file_path
            temp_sliced_path = None
            if max_pages and max_pages > 0 and file_path.suffix.lower() == ".pdf":
                try:
                    import tempfile
                    import pypdfium2 as pdfium
                    src_pdf = pdfium.PdfDocument(file_path)
                    if len(src_pdf) > max_pages:
                        print(f"     ⚡ Extrayendo las primeras {max_pages} de {len(src_pdf)} páginas para prueba rápida...")
                        new_pdf = pdfium.PdfDocument.new()
                        new_pdf.import_pages(src_pdf, list(range(max_pages)))
                        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
                            temp_sliced_path = Path(tmp.name)
                        new_pdf.save(temp_sliced_path)
                        conv_target = temp_sliced_path
                except Exception as slice_err:
                    print(f"     ⚠️ Error al recortar páginas: {slice_err}")

            conv_result = doc_converter.convert(conv_target)
            if temp_sliced_path and temp_sliced_path.exists():
                try:
                    temp_sliced_path.unlink()
                except Exception:
                    pass

            doc = conv_result.document

            # 1. Exportar Markdown limpio con fórmulas y formato
            md_content = doc.export_to_markdown()

            # 2. Guardar recortes de figuras en recursos_graficos/
            for pic_idx, picture in enumerate(doc.pictures):
                image_filename = f"{file_path.stem}_fig_{pic_idx + 1}.png"
                image_dest = recursos_dir / image_filename
                try:
                    if hasattr(picture, "get_image"):
                        pil_img = picture.get_image(doc)
                        pil_img.save(image_dest)
                        print(f"    🖼️  Gráfico recortado guardado: {image_filename}")
                except Exception as img_err:
                    print(f"    ⚠️  No se pudo guardar recorte {image_filename}: {img_err}")

            # 3. Parsear problemas y lecturas estructuradas con metadatos
            exercises = extract_exercises_from_markdown(md_content)
            for ex in exercises:
                ex["source_file"] = file_path.name
                ex["nivel"] = meta["nivel"]
                ex["grado"] = meta["grado"]
                ex["ciclo"] = meta["ciclo"]
            all_exercises.extend(exercises)

            combined_markdown.append(f"<!-- ORIGEN: {file_path.name} (Nivel: {meta['nivel']}, Grado: {meta['grado']}) -->\n{md_content}\n")
            print(f"    ✅ Extraído con éxito: {len(exercises)} ejercicio(s) detectados.")

        except Exception as err:
            print(f"    ❌ Error procesando {file_path.name}: {err}")

    # 4. Guardar banco estructurado en JSON (con merge inteligente para no sobrescribir otros archivos)
    json_dest = agent_output_dir / "banco_problemas_docling.json"
    existing_exercises = []
    if json_dest.exists():
        try:
            with open(json_dest, "r", encoding="utf-8") as f:
                old_data = json.load(f)
                processed_names = {f.name for f in supported_files}
                existing_exercises = [ex for ex in old_data.get("exercises", []) if ex.get("source_file") not in processed_names]
        except Exception:
            existing_exercises = []

    final_exercises = existing_exercises + all_exercises
    with open(json_dest, "w", encoding="utf-8") as f:
        json.dump({
            "agent_id": agent_id,
            "total_exercises": len(final_exercises),
            "updated_at": "2026-10-29",
            "exercises": final_exercises
        }, f, ensure_ascii=False, indent=2)

    # 5. Guardar texto consolidado en Markdown
    md_dest = agent_output_dir / "documento_base_docling.md"
    with open(md_dest, "w", encoding="utf-8") as f:
        f.write("\n---\n".join(combined_markdown))

    print(f"\n  🎉 [COMPLETADO] Memoria actualizada para {agent_id.upper()}:")
    print(f"     📁 Total ejercicios en banco: {len(final_exercises)}")
    print(f"     📁 Banco JSON: {json_dest.relative_to(BASE_DIR)}")
    print(f"     📝 Documento Base: {md_dest.relative_to(BASE_DIR)}")
    print(f"     🖼️  Gráficos en: {recursos_dir.relative_to(BASE_DIR)}")

def main():
    parser = argparse.ArgumentParser(description="Ingesta Documental con Docling para SKULL")
    parser.add_argument("--agent", choices=SPECIALISTS + ["all"], default="all",
                        help="Especialista a procesar (mateo, carmen, diego, etc. o 'all')")
    parser.add_argument("--file", type=str, default=None,
                        help="Filtro por nombre de archivo (ej. 'Comprension lectora 1')")
    parser.add_argument("--max-pages", type=int, default=None,
                        help="Límite máximo de páginas a procesar por PDF para pruebas ultrarrápidas")
    parser.add_argument("--limit", type=int, default=None,
                        help="Límite máximo de archivos a procesar")
    args = parser.parse_args()

    print("════════════════════════════════════════════════════════════════")
    print("      CENTRO DE INGESTA DOCUMENTAL LOCAL DOCLING — SKULL 2026   ")
    print("════════════════════════════════════════════════════════════════")

    if not check_docling_installed():
        print("❌ Error: Docling no está instalado en este entorno de Python.")
        print("   Por favor ejecuta: pip install docling")
        sys.exit(1)

    print("✅ Docling detectado y listo.")

    if args.agent == "all":
        for sp in SPECIALISTS:
            process_specialist_documents(sp, file_filter=args.file, max_pages=args.max_pages, limit=args.limit)
    else:
        process_specialist_documents(args.agent, file_filter=args.file, max_pages=args.max_pages, limit=args.limit)

    print("\n════════════════════════════════════════════════════════════════")
    print("✅ Proceso de ingesta finalizado.")
    print("════════════════════════════════════════════════════════════════")

if __name__ == "__main__":
    main()
