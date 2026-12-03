import urllib.request
import ssl
import re
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

HEADERS = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "data" / "raw_documents" / "carmen"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

OFFICIAL_KITS = [
    # Primaria (Ciclos III, IV, V)
    ("7979", "Kit_Evaluacion_Diagnostica_Lectura_1_Primaria.pdf", "1° Primaria"),
    ("7980", "Kit_Evaluacion_Diagnostica_Lectura_2_Primaria.pdf", "2° Primaria"),
    ("7981", "Kit_Evaluacion_Diagnostica_Lectura_3_Primaria.pdf", "3° Primaria"),
    ("7982", "Kit_Evaluacion_Diagnostica_Lectura_4_Primaria.pdf", "4° Primaria"),
    ("7983", "Kit_Evaluacion_Diagnostica_Lectura_5_Primaria.pdf", "5° Primaria"),
    ("7984", "Kit_Evaluacion_Diagnostica_Lectura_6_Primaria.pdf", "6° Primaria"),
    # Secundaria (Ciclos VI, VII)
    ("8075", "Kit_Evaluacion_Diagnostica_Lectura_1_Secundaria.pdf", "1° Secundaria"),
    ("8076", "Kit_Evaluacion_Diagnostica_Lectura_2_Secundaria.pdf", "2° Secundaria"),
    ("8077", "Kit_Evaluacion_Diagnostica_Lectura_3_Secundaria.pdf", "3° Secundaria"),
    ("8078", "Kit_Evaluacion_Diagnostica_Lectura_4_Secundaria.pdf", "4° Secundaria"),
    ("8079", "Kit_Evaluacion_Diagnostica_Lectura_5_Secundaria.pdf", "5° Secundaria"),
]

def get_bitstream_url(handle_id):
    handle_url = f"https://repositorio.minedu.gob.pe/handle/20.500.12799/{handle_id}"
    req = urllib.request.Request(handle_url, headers=HEADERS)
    with urllib.request.urlopen(req, context=ctx, timeout=12) as r:
        html = r.read().decode('utf-8', errors='ignore')
        # Buscar enlace .pdf
        pdf_match = re.search(r'href=["\'](/bitstream/handle/[^"\']+\.pdf[^"\']*)["\']', html)
        if pdf_match:
            return f"https://repositorio.minedu.gob.pe{pdf_match.group(1)}"
    return None

def download_file(url, target_path):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, context=ctx, timeout=30) as r:
        with open(target_path, 'wb') as f:
            f.write(r.read())

def main():
    print("════════════════════════════════════════════════════════════════")
    print("  DESCARGA AUTOMATIZADA: KITS OFICIALES MINEDU (1° PRIM A 5° SEC) ")
    print("════════════════════════════════════════════════════════════════")
    
    downloaded = 0
    for handle_id, filename, grade_label in OFFICIAL_KITS:
        dest_path = OUTPUT_DIR / filename
        if dest_path.exists() and dest_path.stat().st_size > 50000:
            print(f"✅ Ya existe: {filename} ({dest_path.stat().st_size / 1024:.1f} KB)")
            downloaded += 1
            continue
            
        print(f"\n🚀 Obteniendo enlace para [{grade_label}] Handle: {handle_id}...")
        try:
            pdf_url = get_bitstream_url(handle_id)
            if not pdf_url:
                print(f"   ❌ No se encontró enlace PDF para handle {handle_id}")
                continue
                
            print(f"   ⬇️ Descargando {filename} desde DSpace MINEDU...")
            download_file(pdf_url, dest_path)
            size_kb = dest_path.stat().st_size / 1024
            print(f"   ✅ Guardado exitoso: {filename} ({size_kb:.1f} KB)")
            downloaded += 1
            time.sleep(1) # pausa cortés para el servidor DSpace
        except Exception as e:
            print(f"   ❌ Error descargando {filename}: {e}")

    print("\n════════════════════════════════════════════════════════════════")
    print(f"🎉 Resumen: {downloaded} de {len(OFFICIAL_KITS)} Kits Oficiales listos en {OUTPUT_DIR.name}")
    print("════════════════════════════════════════════════════════════════")

if __name__ == '__main__':
    main()

