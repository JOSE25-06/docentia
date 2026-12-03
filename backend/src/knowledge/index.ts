/**
 * Centro de Gestión de Memoria y Conocimiento Especializado — SKULL CNEB 2026
 *
 * Cada uno de los docentes especialistas de la plataforma cuenta con su propio repositorio de conocimiento didáctico,
 * competencias oficiales CNEB, procesos didácticos de especialidad, situaciones significativas e instrumentos
 * formativos de evaluación (RVM 094-2020 MINEDU).
 */

import fs from 'fs';
import path from 'path';
import * as MatematicaKnowledge from './matematica';
import * as ComunicacionKnowledge from './comunicacion';
import * as CienciaTecnologiaKnowledge from './ciencia_tecnologia';
import * as CienciasSocialesKnowledge from './ciencias_sociales';
import * as EptKnowledge from './ept';
import * as EvaluacionKnowledge from './evaluacion';
import * as PrimariaKnowledge from './primaria';
import * as TutoriaKnowledge from './tutoria';

export interface AgentKnowledgeContext {
  topic?: string;
  grade?: string;
  isRural?: boolean;
}

const CANONICAL_AGENT_KEY: Record<string, string> = {
  mateo: 'mateo',
  mateo_matematica: 'mateo',
  matematica: 'mateo',
  carmen: 'carmen',
  carmen_comunicacion: 'carmen',
  comunicacion: 'carmen',
  diego: 'diego',
  diego_cyt: 'diego',
  cyt: 'diego',
  ciencia_tecnologia: 'diego',
  ciencia: 'diego',
  rosa: 'rosa',
  rosa_sociales: 'rosa',
  ciencias_sociales: 'rosa',
  sociales: 'rosa',
  dpcc: 'rosa',
  carlos: 'carlos',
  carlos_ept: 'carlos',
  ept: 'carlos',
  lucia: 'lucia',
  lucia_primaria: 'lucia',
  primaria: 'lucia',
  primaria_integral: 'lucia',
  patricia: 'patricia',
  patricia_evaluacion: 'patricia',
  evaluacion: 'patricia',
  evaluacion_formativa: 'patricia',
  andres: 'andres',
  andres_tutoria: 'andres',
  tutoria: 'andres',
};

const AGENT_FOLDER_MAP: Record<string, string> = {
  mateo: 'matematica',
  matematica: 'matematica',
  carmen: 'comunicacion',
  comunicacion: 'comunicacion',
  diego: 'ciencia_tecnologia',
  ciencia_tecnologia: 'ciencia_tecnologia',
  cyt: 'ciencia_tecnologia',
  rosa: 'ciencias_sociales',
  ciencias_sociales: 'ciencias_sociales',
  sociales: 'ciencias_sociales',
  dpcc: 'ciencias_sociales',
  carlos: 'ept',
  ept: 'ept',
  lucia: 'primaria',
  primaria: 'primaria',
  patricia: 'evaluacion',
  evaluacion: 'evaluacion',
  andres: 'tutoria',
  tutoria: 'tutoria',
};

interface CompactDoclingExercise {
  statement: string;
  diagram_image: string | null;
  options: string[];
  nivel?: string;
  grado?: string | number;
}

interface CachedDoclingBundle {
  exercises: CompactDoclingExercise[];
  mdContent: string;
}

const MAX_DOCLING_CACHE = 8;
const DOCLING_CACHE = new Map<string, CachedDoclingBundle>();

export function clearDoclingCache(): void {
  DOCLING_CACHE.clear();
}

export function resolveKnowledgeAssetUrl(subfolder: string, rawAssetPath: string): string {
  const cleaned = String(rawAssetPath || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) return cleaned;

  const base = (
    process.env.KNOWLEDGE_ASSETS_BASE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.BACKEND_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');

  const encodedRelative = cleaned
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  const publicPath = `/assets/knowledge/${encodeURIComponent(subfolder)}/${encodedRelative}`;
  return base ? `${base}${publicPath}` : publicPath;
}

function getOrLoadDoclingBundle(subfolder: string): CachedDoclingBundle {
  const existing = DOCLING_CACHE.get(subfolder);
  if (existing) return existing;

  const folderPath = path.resolve(__dirname, subfolder);
  const jsonPath = path.join(folderPath, 'banco_problemas_docling.json');
  const mdPath = path.join(folderPath, 'documento_base_docling.md');

  let exercises: CompactDoclingExercise[] = [];
  if (fs.existsSync(jsonPath)) {
    const raw = fs.readFileSync(jsonPath, 'utf-8');
    const data = JSON.parse(raw);
    if (data && Array.isArray(data.exercises)) {
      exercises = data.exercises
        .filter((ex: any) => typeof ex?.statement === 'string' && ex.statement.trim().length >= 15)
        .map((ex: any) => ({
          statement: ex.statement.replace(/<!--\s*image\s*-->/gi, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500),
          diagram_image: typeof ex.diagram_image === 'string' && ex.diagram_image.trim() ? ex.diagram_image.trim() : null,
          options: Array.isArray(ex.options) ? ex.options.slice(0, 6).map(String) : [],
          nivel: ex.nivel ? String(ex.nivel) : undefined,
          grado: ex.grado !== undefined && ex.grado !== null ? String(ex.grado) : undefined,
        }));
    }
  }

  let mdContent = '';
  if (fs.existsSync(mdPath)) {
    // Limitar tamaño máximo retenido por área para proteger instancias de 512MB RAM
    mdContent = fs.readFileSync(mdPath, 'utf-8').slice(0, 260000);
  }

  if (DOCLING_CACHE.size >= MAX_DOCLING_CACHE) {
    const oldestKey = DOCLING_CACHE.keys().next().value;
    if (oldestKey) DOCLING_CACHE.delete(oldestKey);
  }
  const bundle = { exercises, mdContent };
  DOCLING_CACHE.set(subfolder, bundle);
  return bundle;
}

function loadDoclingKnowledge(normId: string, context?: AgentKnowledgeContext): string {
  if (process.env.DISABLE_LOCAL_DOCLING_RAM === 'true') {
    return '';
  }

  try {
    const subfolder = AGENT_FOLDER_MAP[normId] || normId;
    const { exercises, mdContent } = getOrLoadDoclingBundle(subfolder);

    let extraKnowledge = '';

    if (exercises.length > 0) {
      let matchingExercises = exercises;

      // Filtrado inteligente por grado y nivel escolar del aula activa (CNEB)
      if (context?.grade) {
        const gStr = String(context.grade).toLowerCase();
        const isPrim = gStr.includes('prim');
        const isSec = gStr.includes('sec');
        const numMatch = gStr.match(/\b([1-6])(?:°|º)?\b/);
        const reqNum = numMatch ? numMatch[1] : null;

        const filtered = exercises.filter((ex) => {
          let matchesNivel = true;
          if (isPrim && ex.nivel) matchesNivel = ex.nivel === 'primaria';
          if (isSec && ex.nivel) matchesNivel = ex.nivel === 'secundaria';

          let matchesGrado = true;
          if (reqNum && ex.grado) matchesGrado = String(ex.grado) === reqNum;

          return matchesNivel && matchesGrado;
        });

        if (filtered.length > 0) {
          matchingExercises = filtered;
        }
      }

      const gradeLabel = context?.grade ? ` (Alineado a: ${context.grade})` : '';
      extraKnowledge += '\n\n════════════════════════════════════════════════════════════════\n';
      extraKnowledge += `BANCO PEDAGÓGICO MODELO EXTRAÍDO CON DOCLING${gradeLabel} (${matchingExercises.length} referencias):\n`;
      extraKnowledge += '════════════════════════════════════════════════════════════════\n';

      const sample = matchingExercises.slice(0, 8);
      sample.forEach((ex, idx) => {
        extraKnowledge += `\n[EJEMPLO MODELO ${idx + 1}]`;
        if (ex.nivel || ex.grado) {
          extraKnowledge += ` [${(ex.nivel || '').toUpperCase()} ${ex.grado || ''}°]`;
        }
        extraKnowledge += `\nEnunciado: ${ex.statement || ''}`;
        if (ex.diagram_image) {
          extraKnowledge += `\nRecurso Gráfico: ${resolveKnowledgeAssetUrl(subfolder, ex.diagram_image)}`;
        }
        if (Array.isArray(ex.options) && ex.options.length > 0) {
          extraKnowledge += `\nAlternativas: ${ex.options.join(' ')}`;
        }
        extraKnowledge += '\n';
      });
    }

    if (mdContent.trim().length > 0) {
      extraKnowledge += '\n\n════════════════════════════════════════════════════════════════\n';
      extraKnowledge += 'DOCUMENTACIÓN BASE Y TEXTOS OFICIALES MINEDU (PROCESADOS CON DOCLING):\n';
      extraKnowledge += '════════════════════════════════════════════════════════════════\n';

      if (context?.grade) {
        const gStr = String(context.grade).toLowerCase();
        const isPrim = gStr.includes('prim');
        const isSec = gStr.includes('sec');
        const numMatch = gStr.match(/\b([1-6])(?:°|º)?\b/);
        const reqNum = numMatch ? numMatch[1] : null;

        if (reqNum && (isPrim || isSec)) {
          const levelLabel = isPrim ? 'Primaria' : 'Secundaria';
          const searchTag = `Kit_Evaluacion_Diagnostica_Lectura_${reqNum}_${levelLabel}`;
          const sections = mdContent.split('<!-- ORIGEN: ');
          const matchedSec = sections.find((s) => s.includes(searchTag));

          if (matchedSec) {
            const cleaned = matchedSec
              .replace(/<!-- image -->/g, '')
              .replace(/Nombres y apellidos:?/gi, '')
              .replace(/Sección:?/gi, '')
              .replace(/N\.° de orden:?/gi, '')
              .replace(/\n{3,}/g, '\n\n')
              .trim();
            extraKnowledge += `\n[EVALUACIÓN Y TEXTOS DIAGNÓSTICOS PARA ${reqNum}° DE ${levelLabel.toUpperCase()}]\n`;
            extraKnowledge += cleaned.slice(0, 3500) + (cleaned.length > 3500 ? '\n...[referencia curricular contextualizada]' : '');
          } else {
            extraKnowledge += mdContent.slice(0, 2500) + (mdContent.length > 2500 ? '\n...[contenido restante recortado para eficiencia]' : '');
          }
        } else {
          extraKnowledge += mdContent.slice(0, 2500) + (mdContent.length > 2500 ? '\n...[contenido restante recortado para eficiencia]' : '');
        }
      } else {
        extraKnowledge += mdContent.slice(0, 2500) + (mdContent.length > 2500 ? '\n...[contenido restante recortado para eficiencia]' : '');
      }
    }

    return extraKnowledge;
  } catch (err) {
    console.error(`[DoclingKnowledge] Error al cargar memoria docling para ${normId}:`, err);
    return '';
  }
}

function getBaseAgentKnowledge(normId: string, context?: AgentKnowledgeContext): string {

  switch (normId) {
    case 'mateo': {
      const { DIDACTICA_MATEMATICA_CNEB, COMPETENCIAS_MATEMATICA_CNEB, PROTOCOLO_ESCALERA_WILSON_MATEMATICA } = MatematicaKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE DE CONOCIMIENTO Y ENTRENAMIENTO DE ESPECIALIDAD: MATEMÁTICA CNEB',
        '════════════════════════════════════════════════════════════════',
        `ENFOQUE DIDÁCTICO: ${DIDACTICA_MATEMATICA_CNEB.enfoque}`,
        DIDACTICA_MATEMATICA_CNEB.fundamentacion,
        '',
        'LOS 5 PROCESOS DIDÁCTICOS OBLIGATORIOS (DESARROLLO 60 MIN):',
      ];

      DIDACTICA_MATEMATICA_CNEB.procesosDidacticos.forEach((p) => {
        lines.push(`[${p.orden}] ${p.nombre.toUpperCase()}`);
        lines.push(`   - Rol Docente: ${p.rolDocente}`);
        lines.push(`   - Rol Estudiante: ${p.rolEstudiante}`);
        if (p.preguntasMediadoras) {
          lines.push(`   - Preguntas Mediadoras: ${p.preguntasMediadoras.join(' | ')}`);
        }
      });

      lines.push('');
      lines.push('COMPETENCIAS RECTORAS DEL ÁREA:');
      COMPETENCIAS_MATEMATICA_CNEB.forEach((c) => {
        lines.push(`• ${c.nombre} (${c.campoDisciplinar})`);
        lines.push(`  Capacidades: ${c.capacidades.join('; ')}`);
      });

      lines.push('');
      lines.push('PROTOCOLO FORMATIVO DE LA ESCALERA DE WILSON (MATEMÁTICA):');
      lines.push(`1. Clarificar: ${PROTOCOLO_ESCALERA_WILSON_MATEMATICA.paso1_clarificar}`);
      lines.push(`2. Valorar: ${PROTOCOLO_ESCALERA_WILSON_MATEMATICA.paso2_valorar}`);
      lines.push(`3. Expresar inquietudes: ${PROTOCOLO_ESCALERA_WILSON_MATEMATICA.paso3_expresar_inquietudes}`);
      lines.push(`4. Sugerencias: ${PROTOCOLO_ESCALERA_WILSON_MATEMATICA.paso4_hacer_sugerencias}`);

      lines.push('');
      lines.push('ESTÁNDAR OBLIGATORIO DE PRÁCTICA DIRIGIDA Y FICHAS (TIPO COLEGIO/ACADEMIA):');
      lines.push('• CADA ejercicio DEBE formularse con 5 alternativas múltiples: a) ...  b) ...  c) ...  d) ...  e) ...');
      lines.push('• Prohibido redactar preguntas abiertas sin opciones.');
      lines.push('• Clave de respuestas compacta al final.');

      return lines.join('\n');
    }

    case 'carmen': {
      const { DIDACTICA_COMUNICACION_CNEB, COMPETENCIAS_COMUNICACION_CNEB, PROTOCOLO_ESCALERA_WILSON_COMUNICACION } = ComunicacionKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE DE CONOCIMIENTO Y ENTRENAMIENTO DE ESPECIALIDAD: COMUNICACIÓN CNEB',
        '════════════════════════════════════════════════════════════════',
        `ENFOQUE DIDÁCTICO: ${DIDACTICA_COMUNICACION_CNEB.enfoque}`,
        DIDACTICA_COMUNICACION_CNEB.fundamentacion,
        '',
        'PROCESOS DIDÁCTICOS DE COMPRENSIÓN LECTORA (ANTES, DURANTE Y DESPUÉS):',
      ];

      DIDACTICA_COMUNICACION_CNEB.procesosLectura.forEach((p) => {
        lines.push(`[${p.momento.toUpperCase()}]`);
        lines.push(`   - Rol Docente: ${p.rolDocente}`);
        lines.push(`   - Rol Estudiante: ${p.rolEstudiante}`);
        lines.push(`   - Preguntas Clave: ${p.preguntasClave.join(' | ')}`);
      });

      lines.push('');
      lines.push('COMPETENCIAS RECTORAS DE COMUNICACIÓN:');
      COMPETENCIAS_COMUNICACION_CNEB.forEach((c) => {
        lines.push(`• ${c.nombre}`);
        lines.push(`  Capacidades: ${c.capacidades.join('; ')}`);
      });

      lines.push('');
      lines.push('PROTOCOLO FORMATIVO DE LA ESCALERA DE WILSON (COMUNICACIÓN):');
      lines.push(`1. Clarificar: ${PROTOCOLO_ESCALERA_WILSON_COMUNICACION.paso1_clarificar}`);
      lines.push(`2. Valorar: ${PROTOCOLO_ESCALERA_WILSON_COMUNICACION.paso2_valorar}`);
      lines.push(`3. Expresar inquietudes: ${PROTOCOLO_ESCALERA_WILSON_COMUNICACION.paso3_expresar_inquietudes}`);
      lines.push(`4. Sugerencias: ${PROTOCOLO_ESCALERA_WILSON_COMUNICACION.paso4_hacer_sugerencias}`);

      return lines.join('\n');
    }

    case 'diego': {
      const { DIDACTICA_CIENCIA_CNEB, COMPETENCIAS_CIENCIA_CNEB, PROTOCOLO_ESCALERA_WILSON_CIENCIA } = CienciaTecnologiaKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE DE CONOCIMIENTO Y ENTRENAMIENTO: CIENCIA Y TECNOLOGÍA CNEB',
        '════════════════════════════════════════════════════════════════',
        `ENFOQUE DIDÁCTICO: ${DIDACTICA_CIENCIA_CNEB.enfoque}`,
        DIDACTICA_CIENCIA_CNEB.fundamentacion,
        '',
        'PROCESOS DIDÁCTICOS DE INDAGACIÓN CIENTÍFICA:',
      ];

      DIDACTICA_CIENCIA_CNEB.procesosDidacticosIndagacion.forEach((p) => {
        lines.push(`[PASO ${p.paso}] ${p.nombre.toUpperCase()}`);
        lines.push(`   - Rol Docente: ${p.rolDocente}`);
        lines.push(`   - Rol Estudiante: ${p.rolEstudiante}`);
      });

      lines.push('');
      lines.push('COMPETENCIAS RECTORAS DE CIENCIA Y TECNOLOGÍA:');
      COMPETENCIAS_CIENCIA_CNEB.forEach((c) => {
        lines.push(`• ${c.nombre}`);
        lines.push(`  Capacidades: ${c.capacidades.join('; ')}`);
      });

      lines.push('');
      lines.push('PROTOCOLO FORMATIVO DE LA ESCALERA DE WILSON (CIENCIA Y TECNOLOGÍA):');
      lines.push(`1. Clarificar: ${PROTOCOLO_ESCALERA_WILSON_CIENCIA.paso1_clarificar}`);
      lines.push(`2. Valorar: ${PROTOCOLO_ESCALERA_WILSON_CIENCIA.paso2_valorar}`);
      lines.push(`3. Expresar inquietudes: ${PROTOCOLO_ESCALERA_WILSON_CIENCIA.paso3_expresar_inquietudes}`);
      lines.push(`4. Sugerencias: ${PROTOCOLO_ESCALERA_WILSON_CIENCIA.paso4_hacer_sugerencias}`);

      return lines.join('\n');
    }

    case 'rosa': {
      const { DIDACTICA_CCSS_CNEB, COMPETENCIAS_CCSS_CNEB, PROTOCOLO_ESCALERA_WILSON_CCSS } = CienciasSocialesKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE DE CONOCIMIENTO: CIENCIAS SOCIALES Y CIUDADANÍA (DPCC) CNEB',
        '════════════════════════════════════════════════════════════════',
        `ENFOQUE DIDÁCTICO: ${DIDACTICA_CCSS_CNEB.enfoque}`,
        DIDACTICA_CCSS_CNEB.fundamentacion,
        '',
        'PROCESOS DIDÁCTICOS DEL PENSAMIENTO SOCIAL Y CRÍTICO:',
      ];

      DIDACTICA_CCSS_CNEB.procesosDidacticosCCSS.forEach((p) => {
        lines.push(`[PASO ${p.paso}] ${p.nombre.toUpperCase()}`);
        lines.push(`   - Rol Docente: ${p.rolDocente}`);
        lines.push(`   - Rol Estudiante: ${p.rolEstudiante}`);
      });

      lines.push('');
      lines.push('COMPETENCIAS RECTORAS DE CIENCIAS SOCIALES Y DPCC:');
      COMPETENCIAS_CCSS_CNEB.forEach((c) => {
        lines.push(`• ${c.nombre}`);
        lines.push(`  Capacidades: ${c.capacidades.join('; ')}`);
      });

      lines.push('');
      lines.push('PROTOCOLO FORMATIVO DE LA ESCALERA DE WILSON (CIENCIAS SOCIALES):');
      lines.push(`1. Clarificar: ${PROTOCOLO_ESCALERA_WILSON_CCSS.paso1_clarificar}`);
      lines.push(`2. Valorar: ${PROTOCOLO_ESCALERA_WILSON_CCSS.paso2_valorar}`);
      lines.push(`3. Expresar inquietudes: ${PROTOCOLO_ESCALERA_WILSON_CCSS.paso3_expresar_inquietudes}`);
      lines.push(`4. Sugerencias: ${PROTOCOLO_ESCALERA_WILSON_CCSS.paso4_hacer_sugerencias}`);

      return lines.join('\n');
    }

    case 'carlos': {
      const { DIDACTICA_EPT_CNEB, COMPETENCIA_EPT_CNEB, PROTOCOLO_ESCALERA_WILSON_EPT } = EptKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE DE CONOCIMIENTO: EDUCACIÓN PARA EL TRABAJO Y EMPRENDIMIENTO CNEB',
        '════════════════════════════════════════════════════════════════',
        `ENFOQUE DIDÁCTICO: ${DIDACTICA_EPT_CNEB.enfoque}`,
        DIDACTICA_EPT_CNEB.fundamentacion,
        '',
        'FASES METODOLÓGICAS DE EMPRENDIMIENTO (DESIGN THINKING & LEAN CANVAS):',
      ];

      DIDACTICA_EPT_CNEB.fasesDesignThinking.forEach((p) => {
        lines.push(`[FASE ${p.fase}] ${p.nombre.toUpperCase()}`);
        lines.push(`   - Rol Docente: ${p.rolDocente}`);
        lines.push(`   - Rol Estudiante: ${p.rolEstudiante}`);
      });

      lines.push('');
      lines.push('COMPETENCIA RECTORA DE EPT:');
      lines.push(`• ${COMPETENCIA_EPT_CNEB.nombre}`);
      lines.push(`  Capacidades: ${COMPETENCIA_EPT_CNEB.capacidades.join('; ')}`);

      lines.push('');
      lines.push('PROTOCOLO FORMATIVO DE LA ESCALERA DE WILSON (EPT):');
      lines.push(`1. Clarificar: ${PROTOCOLO_ESCALERA_WILSON_EPT.paso1_clarificar}`);
      lines.push(`2. Valorar: ${PROTOCOLO_ESCALERA_WILSON_EPT.paso2_valorar}`);
      lines.push(`3. Expresar inquietudes: ${PROTOCOLO_ESCALERA_WILSON_EPT.paso3_expresar_inquietudes}`);
      lines.push(`4. Sugerencias: ${PROTOCOLO_ESCALERA_WILSON_EPT.paso4_hacer_sugerencias}`);

      return lines.join('\n');
    }

    case 'lucia': {
      const { DIDACTICA_PRIMARIA_CNEB, COMPETENCIAS_PRIMARIA_CNEB, PROTOCOLO_ESCALERA_WILSON_PRIMARIA } = PrimariaKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE DE CONOCIMIENTO: EDUCACIÓN PRIMARIA INTEGRAL EBR (CNEB)',
        '════════════════════════════════════════════════════════════════',
        `ENFOQUE DIDÁCTICO: ${DIDACTICA_PRIMARIA_CNEB.enfoque}`,
        DIDACTICA_PRIMARIA_CNEB.fundamentacion,
        '',
        'PAUTAS DE DIDÁCTICA DE LECTOESCRITURA:',
        `• ${DIDACTICA_PRIMARIA_CNEB.didacticaLectoescritura.metodologia}`,
        ...DIDACTICA_PRIMARIA_CNEB.didacticaLectoescritura.estrategias.map(e => `  - ${e}`),
        '',
        'ESTRATEGIAS CLAVE PARA AULAS MULTIGRADO (MSE RURAL):',
        ...DIDACTICA_PRIMARIA_CNEB.estrategiaMultigrado.pautasDidacticas.map(p => `  - ${p}`),
      ];

      lines.push('');
      lines.push('COMPETENCIAS FUNDAMENTALES DE PRIMARIA:');
      COMPETENCIAS_PRIMARIA_CNEB.forEach((c) => {
        lines.push(`• [${c.area}] ${c.nombre}`);
        lines.push(`  Enfoque didáctico: ${c.enfoqueDidactico}`);
      });

      lines.push('');
      lines.push('PROTOCOLO FORMATIVO DE LA ESCALERA DE WILSON (PRIMARIA):');
      lines.push(`1. Clarificar: ${PROTOCOLO_ESCALERA_WILSON_PRIMARIA.paso1_clarificar}`);
      lines.push(`2. Valorar: ${PROTOCOLO_ESCALERA_WILSON_PRIMARIA.paso2_valorar}`);
      lines.push(`3. Expresar inquietudes: ${PROTOCOLO_ESCALERA_WILSON_PRIMARIA.paso3_expresar_inquietudes}`);
      lines.push(`4. Sugerencias: ${PROTOCOLO_ESCALERA_WILSON_PRIMARIA.paso4_hacer_sugerencias}`);

      return lines.join('\n');
    }

    case 'patricia': {
      const { MARCO_NORMATIVO_RVM094, DIDACTICA_EVALUACION_FORMATIVA, GUIA_CONSTRUCCION_RUBRICAS } = EvaluacionKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE NORMATIVA Y ESPECIALIZADA: EVALUACIÓN FORMATIVA (RVM N° 094-2020-MINEDU)',
        '════════════════════════════════════════════════════════════════',
        `NORMATIVA RECTORA: ${MARCO_NORMATIVO_RVM094.norma}`,
        `PROPÓSITO: ${MARCO_NORMATIVO_RVM094.proposito}`,
        '',
        'ESCALA DE CALIFICACIÓN FORMATIVA OFICIAL:',
        '• AD (Logro Destacado): Supera el nivel esperado, demuestra manejo autónomo en diversas situaciones.',
        '• A (Logro Esperado): Alcanza el nivel esperado para el grado con consistencia y solvencia.',
        '• B (En Proceso): Está próximo o cerca al nivel esperado, requiere acompañamiento periódico.',
        '• C (En Inicio): Muestra dificultades iniciales recurrentes, requiere intervención mediada directa.',
        '',
        'TIPOLOGÍAS DE RETROALIMENTACIÓN FORMATIVA:',
      ];

      DIDACTICA_EVALUACION_FORMATIVA.tiposRetroalimentacion.forEach((t) => {
        lines.push(`• ${t.tipo}: ${t.descripcion}`);
      });

      return lines.join('\n');
    }

    case 'andres': {
      const { DIDACTICA_TUTORIA_CNEB, DIMENSIONES_TUTORIA_CNEB, PROTOCOLO_ESCALERA_WILSON_TUTORIA } = TutoriaKnowledge;
      const lines: string[] = [
        '════════════════════════════════════════════════════════════════',
        'BASE DE CONOCIMIENTO: TUTORÍA Y ORIENTACIÓN EDUCATIVA (TOE) CNEB',
        '════════════════════════════════════════════════════════════════',
        `ENFOQUE DE ACOMPAÑAMIENTO: ${DIDACTICA_TUTORIA_CNEB.enfoque}`,
        DIDACTICA_TUTORIA_CNEB.fundamentacion,
        '',
        'MOMENTOS DE LA SESIÓN DE TUTORÍA:',
      ];

      DIDACTICA_TUTORIA_CNEB.momentosSesionTutoria.forEach((m) => {
        lines.push(`• ${m.momento.toUpperCase()}`);
        lines.push(`   - Rol Tutor: ${m.rolTutor}`);
        lines.push(`   - Rol Estudiante: ${m.rolEstudiante}`);
      });

      lines.push('');
      lines.push('DIMENSIONES DE LA TUTORÍA Y ORIENTACIÓN EDUCATIVA:');
      DIMENSIONES_TUTORIA_CNEB.forEach((d) => {
        lines.push(`• [${d.nombre.toUpperCase()}]: ${d.descripcion}`);
        lines.push(`  Ejes temáticos: ${d.ejesTematicos.join('; ')}`);
      });

      lines.push('');
      lines.push('PROTOCOLO FORMATIVO DE LA ESCALERA DE WILSON (TUTORÍA):');
      lines.push(`1. Clarificar: ${PROTOCOLO_ESCALERA_WILSON_TUTORIA.paso1_clarificar}`);
      lines.push(`2. Valorar: ${PROTOCOLO_ESCALERA_WILSON_TUTORIA.paso2_valorar}`);
      lines.push(`3. Expresar inquietudes: ${PROTOCOLO_ESCALERA_WILSON_TUTORIA.paso3_expresar_inquietudes}`);
      lines.push(`4. Sugerencias: ${PROTOCOLO_ESCALERA_WILSON_TUTORIA.paso4_hacer_sugerencias}`);

      return lines.join('\n');
    }

    default:
      return '';
  }
}

export function getAgentKnowledgeMemory(agentId: string, context?: AgentKnowledgeContext): string {
  const rawKey = (agentId || '').toLowerCase().trim();
  const normId = CANONICAL_AGENT_KEY[rawKey] || rawKey.replace(/_.*$/, '');
  const baseMemory = getBaseAgentKnowledge(normId, context);
  const doclingMemory = loadDoclingKnowledge(normId, context);

  return [baseMemory, doclingMemory].filter(Boolean).join('\n\n').trim();
}

export {
  MatematicaKnowledge,
  ComunicacionKnowledge,
  CienciaTecnologiaKnowledge,
  CienciasSocialesKnowledge,
  EptKnowledge,
  EvaluacionKnowledge,
  PrimariaKnowledge,
  TutoriaKnowledge,
};
