import type { LucideIcon } from 'lucide-react'
import {
  Sparkles,
  BookOpen,
  Award,
  GraduationCap,
  FileText,
  CheckCircle2,
  FolderOpen,
  Star,
  Layers,
  Grid,
  ClipboardCheck,
} from 'lucide-react'
import { getFullCnebTemplatesCatalog, type CatalogTemplateItem } from './templatesCatalog'

export interface DocumentTemplateItem {
  label: string
  icon: LucideIcon
  badgeColor: string
  prompt: string
  category?: string
  area?: string
  level?: 'Inicial' | 'Primaria' | 'Secundaria' | 'General'
  grade?: string
}

export const DAILY_TEACHER_TOOLKIT_TEMPLATES: DocumentTemplateItem[] = [
  {
    label: 'Dame 3 Alternativas Distintas para mi Clase (Elegir Enfoque)',
    icon: Sparkles,
    badgeColor: '#D97706',
    category: 'Alternativas de Clase',
    prompt: 'Tengo una clase sobre [indica tema y grado]. Antes de redactar la sesión, dame 3 a 4 alternativas pedagógicas distintas (Vivencial/Concreta, Gamificada en Equipos, Aprendizaje Basado en Proyectos y DUA) con su estrategia, actividad estrella y evidencia para elegir cuál desarrollar completa.',
  },
  {
    label: 'Programación Curricular Anual (PCA) por Bimestres',
    icon: Layers,
    badgeColor: '#1D4ED8',
    category: 'Planificación Anual',
    prompt: 'Elabora la Programación Curricular Anual (PCA) completa alineada al CNEB y R.M. 587-2023-MINEDU (Datos Informativos, Caracterización del contexto y estudiantes, Organización de 8 Unidades/Proyectos en 4 Bimestres, Matriz de Competencias y Enfoques Transversales) para: [indica área y grado]',
  },
  {
    label: 'Experiencia / Proyecto de Aprendizaje (EdA / ABPr)',
    icon: FolderOpen,
    badgeColor: '#0284C7',
    category: 'Planificación Anual',
    prompt: 'Diseña una Experiencia / Proyecto de Aprendizaje completa de 4 semanas (Situación Significativa contextualizada al Perú, Reto, Producto Integrador, Matriz de Propósitos CNEB, Secuencia de Sesiones articuladas y Rúbrica Holística) sobre: [indica problemática o proyecto y grado]',
  },
  {
    label: 'Sesión Gamificada con Retos y Dinámica Colaborativa',
    icon: Star,
    badgeColor: '#059669',
    category: 'Actividad Lúdica',
    prompt: 'Planifica una sesión de aprendizaje CNEB altamente motivadora usando gamificación (misiones por equipos, tarjetas de reto, sistema de puntos formativo e insignias), con ficha práctica e instrumento de evaluación sobre: [indica tema y grado]',
  },
  {
    label: 'Sesión con Diseño Universal para el Aprendizaje (DUA - Ley 29973)',
    icon: Award,
    badgeColor: '#7C3AED',
    category: 'Inclusión DUA y Refuerzo',
    prompt: 'Elabora una sesión de aprendizaje oficial aplicando los 3 principios del DUA (múltiples formas de representación visual/auditiva/concreta, acción/expresión y motivación) y ajustes razonables para estudiantes con NEE (R.V.M. 045-2022-MINEDU) sobre: [indica tema y grado]',
  },
  {
    label: 'Sesión Contextualizada para Aula Rural / Multigrado (MSE)',
    icon: BookOpen,
    badgeColor: '#0D9488',
    category: 'Planificación CNEB',
    prompt: 'Diseña una sesión de aprendizaje para contexto rural / aula multigrado articulada al calendario comunal, saberes locales y materiales concretos del entorno, con actividades diferenciadas por ciclo/grado sobre: [indica tema y grados]',
  },
  {
    label: 'Evaluación Diagnóstica (Inicio / Proceso / Salida) + Matriz',
    icon: ClipboardCheck,
    badgeColor: '#9333EA',
    category: 'Evaluación Formativa',
    prompt: 'Elabora una Evaluación Diagnóstica completa alineada al CNEB y RVM 094-2020 con: Tabla de Especificaciones (Competencia, Capacidad, Desempeño, Ítem), Prueba de 10 ítems graduales, Clave de Respuestas y Matriz de Sistematización de Logros (AD, A, B, C) para: [indica grado y tema/unidad]',
  },
  {
    label: 'Registro Auxiliar de Evaluación Formativa (AD, A, B, C)',
    icon: Grid,
    badgeColor: '#7E22CE',
    category: 'Evaluación Formativa',
    prompt: 'Genera un Registro Auxiliar oficial de Evaluación Formativa (RVM 094-2020-MINEDU) en tabla lista para imprimir/Word con nómina de ejemplo, 4 criterios observables por competencia, niveles AD/A/B/C, columna de conclusiones descriptivas y resumen estadístico para: [indica área, grado y competencia]',
  },
  {
    label: 'Plan de Refuerzo Escolar (R.M. N° 587-2023-MINEDU)',
    icon: CheckCircle2,
    badgeColor: '#EA580C',
    category: 'Inclusión DUA y Refuerzo',
    prompt: 'Redacta un Plan de Refuerzo Escolar para estudiantes en nivel Inicio (C) y Proceso (B) con diagnóstico de brechas, metas bimestrales, cronograma de sesiones de nivelación, estrategias diferenciadas y ficha de seguimiento para: [indica área y grado]',
  },
  {
    label: 'Plan Educativo Personalizado (PEP) y Ajustes Razonables',
    icon: FileText,
    badgeColor: '#6D28D9',
    category: 'Inclusión DUA y Refuerzo',
    prompt: 'Elabora un Plan Educativo Personalizado (PEP) según D.S. N° 007-2021-MINEDU y R.V.M. N° 045-2022-MINEDU con perfil de fortalezas/barreras, competencias priorizadas, ajustes de acceso/metodológicos/evaluación y acuerdos con la familia para un estudiante con: [indica necesidad educativa sin datos personales reales y grado]',
  },
  {
    label: 'Informe Técnico-Pedagógico Bimestral para Dirección / UGEL',
    icon: FileText,
    badgeColor: '#1E3A8A',
    category: 'Gestión UGEL / Informes',
    prompt: 'Redacta un Informe Técnico-Pedagógico formal dirigido a Dirección / Subdirección / UGEL sobre el avance curricular del bimestre: datos informativos, tabla de resultados cuantitativos y cualitativos (AD, A, B, C), logros alcanzados, dificultades identificadas, acciones de mejora y compromisos para: [indica área, grado y bimestre]',
  },
  {
    label: 'Acta de Reunión de Padres de Familia y Acuerdos de Aula',
    icon: FileText,
    badgeColor: '#0F766E',
    category: 'Familias y Tutoría',
    prompt: 'Elabora un modelo formal de Acta de Reunión con Madres y Padres de Familia (agenda, informe académico y socioemocional, acuerdos y compromisos compartidos y cuadro de firmas de asistencia) para: [indica grado y motivo de reunión]',
  },
  {
    label: 'Comunicado Breve para Familias (Listo para WhatsApp / Circular)',
    icon: Sparkles,
    badgeColor: '#10B981',
    category: 'Familias y Tutoría',
    prompt: 'Redacta un comunicado claro, cálido y formal para enviar por WhatsApp o agenda escolar a los padres de familia informando sobre el propósito de aprendizaje de la semana, materiales requeridos y recomendaciones de apoyo en casa sobre: [indica tema o actividad y grado]',
  },
  {
    label: 'Protocolo de Atención de Convivencia Escolar (D.S. 004-2018)',
    icon: Award,
    badgeColor: '#BE123C',
    category: 'Familias y Tutoría',
    prompt: 'Elabora una ficha operativa y acta de atención preventiva/formativa alineada al D.S. N° 004-2018-MINEDU, Ley N° 30403 y pasos del portal SíseVe (sin exponer datos reales de menores) para orientar la convivencia democrática ante: [indica situación escolar]',
  },
]

export const SPECIALIST_TEMPLATES: Record<string, DocumentTemplateItem[]> = {
  mateo: [
    {
      label: 'Ficha 2 Columnas (Academia / Concurso)',
      icon: FileText,
      badgeColor: '#4338CA',
      category: 'Material de Clase',
      prompt: 'Elabora una Ficha de Práctica Dirigida a 2 Columnas (formato academia preuniversitaria / concurso con 10 ejercicios numerados, alternativas compactas A, B, C, D, E en una sola línea horizontal y Clave de Respuestas final) para: [indica tema y grado]',
    },
    {
      label: 'Unidad Didáctica CNEB (4 semanas)',
      icon: Layers,
      badgeColor: '#0284c7',
      category: 'Planificación Anual',
      prompt: 'Elabora una Unidad Didáctica completa alineada al CNEB y RVM 094-2020 (Datos Informativos, Situación Significativa, Matriz de Propósitos y Enfoques Transversales, Secuencia de 4 Sesiones y Evaluación Formativa) sobre: [indica eje o situación y grado]',
    },
    {
      label: 'Pupiletras Pedagógico Imprimible (SVG)',
      icon: Grid,
      badgeColor: '#0284c7',
      category: 'Actividad Lúdica',
      prompt: 'Crea un pupiletras pedagógico imprimible con grilla visual SVG, banco de pistas conceptuales y preguntas de transferencia sobre: [indica tema y grado]',
    },
    {
      label: 'Sesión CNEB de Resolución de Problemas (Método Pólya)',
      icon: Sparkles,
      badgeColor: '#3B82F6',
      category: 'Planificación CNEB',
      prompt: 'Planifica una sesión de aprendizaje completa de Matemática aplicando los 5 Procesos Didácticos de Pólya (Familiarización, Búsqueda de estrategias, Representación vivencial/gráfica/simbólica, Formalización y Transferencia): [indica grado, competencia y tema]',
    },
    {
      label: 'Ficha Práctica de Problemas Contextualizados',
      icon: FileText,
      badgeColor: '#3B82F6',
      category: 'Material de Clase',
      prompt: 'Diseña una ficha de trabajo para estudiantes con 4 problemas graduales del contexto peruano, espacio para desarrollo gráfico y simbólico, y preguntas de metacognición: [indica grado y tema]',
    },
    {
      label: 'Lista de Cotejo para Competencia Matemática',
      icon: CheckCircle2,
      badgeColor: '#3B82F6',
      category: 'Evaluación Formativa',
      prompt: 'Elabora una lista de cotejo con criterios observables y desempeños precisados para evaluar la resolución de problemas: [indica competencia y grado]',
    },
    {
      label: 'Sesión con Material Concreto (Base Diez / Regletas)',
      icon: BookOpen,
      badgeColor: '#3B82F6',
      category: 'Didáctica Vivencial',
      prompt: 'Redacta una sesión de matemática vivencial que utilice material concreto estructurado (Base Diez o regletas de Cuisenaire) con momentos de inicio, desarrollo y cierre: [indica grado y tema]',
    },
  ],

  carmen: [
    {
      label: 'Ficha Informativa Conceptual (Lectura + Glosario)',
      icon: BookOpen,
      badgeColor: '#EC4899',
      category: 'Fichas Informativas',
      prompt: 'Elabora una Ficha Informativa conceptual para el estudiante con Propósito CNEB, Marco Conceptual Sintético, Cuadro Comparativo, Glosario Fundamental y preguntas de lectura (Literal, Inferencial, Crítico) sobre: [indica tema y grado]',
    },
    {
      label: 'Ficha 2 Columnas (Academia / Comprensión)',
      icon: FileText,
      badgeColor: '#4338CA',
      category: 'Fichas de Aplicación',
      prompt: 'Elabora una Ficha de Práctica Dirigida a 2 Columnas (formato academia preuniversitaria con texto breve, 10 preguntas con alternativas compactas A, B, C, D, E en una línea y Clave de Respuestas final) para: [indica tema y grado]',
    },
    {
      label: 'Sesión de Comprensión Lectora en Tres Momentos',
      icon: BookOpen,
      badgeColor: '#EC4899',
      category: 'Comprensión Lectora',
      prompt: 'Planifica una sesión de Comunicación para la competencia "Lee diversos tipos de textos", estructurada en: Antes de la lectura (hipótesis), Durante la lectura (inferencias guiadas) y Después de la lectura (niveles literal, inferencial y crítico): [indica texto o tema y grado]',
    },
    {
      label: 'Sesión de Producción de Textos Argumentativos',
      icon: FileText,
      badgeColor: '#EC4899',
      category: 'Escritura',
      prompt: 'Diseña una sesión de redacción de textos argumentativos/ensayos siguiendo los procesos de Planificación, Textualización y Revisión con rúbrica: [indica tema polémico y grado]',
    },
    {
      label: 'Ficha de Lectura con Preguntas por Tres Niveles',
      icon: Sparkles,
      badgeColor: '#EC4899',
      category: 'Fichas de Aplicación',
      prompt: 'Genera un texto narrativo/expositivo breve y una ficha de comprensión con preguntas explícitas en nivel literal, inferencial y de juicio crítico: [indica tema y grado]',
    },
    {
      label: 'Rúbrica Analítica de Expresión Oral / Debate',
      icon: Award,
      badgeColor: '#EC4899',
      category: 'Evaluación Formativa',
      prompt: 'Elabora una rúbrica analítica de 4 niveles (AD, A, B, C) para evaluar la competencia "Se comunica oralmente en su lengua materna": [indica situación comunicativa y grado]',
    },
  ],

  diego: [
    {
      label: 'Sesión de Indagación Científica (6 Procesos Didácticos)',
      icon: Sparkles,
      badgeColor: '#10B981',
      category: 'Indagación CNEB',
      prompt: 'Diseña una sesión completa para la competencia "Indaga mediante métodos científicos", cubriendo los 6 procesos: Pregunta investigable, Hipótesis y variables, Plan de acción, Recojo de datos, Contrastación y Conclusiones: [indica fenómeno o tema y grado]',
    },
    {
      label: 'Guía de Laboratorio Escolar con Materiales Accesibles',
      icon: FileText,
      badgeColor: '#10B981',
      category: 'Experimentación',
      prompt: 'Elabora una guía práctica de experimentación con materiales caseros o reciclables, tabla de registro de datos y normas de bioseguridad escolar: [indica experimento y grado]',
    },
    {
      label: 'Sesión de Solución Tecnológica Escolar',
      icon: BookOpen,
      badgeColor: '#10B981',
      category: 'Tecnología',
      prompt: 'Planifica una sesión para la competencia "Diseña y construye soluciones tecnológicas" (Determinación de la alternativa, diseño, implementación y validación): [indica reto tecnológico y grado]',
    },
  ],

  rosa: [
    {
      label: 'Sesión de Contraste de Fuentes Históricas',
      icon: BookOpen,
      badgeColor: '#F59E0B',
      category: 'Ciencias Sociales',
      prompt: 'Planifica una sesión de Ciencias Sociales basada en el análisis y comparación de 2 fuentes históricas contrastantes sobre un hecho del Perú: [indica proceso histórico y grado]',
    },
    {
      label: 'Sesión de Gestión del Riesgo y Medio Ambiente',
      icon: FileText,
      badgeColor: '#F59E0B',
      category: 'Gestión Ambiental',
      prompt: 'Diseña una sesión para la competencia "Gestiona responsablemente el espacio y el ambiente" sobre prevención de desastres naturales en la comunidad: [indica fenómeno y grado]',
    },
    {
      label: 'Sesión de Educación Financiera y Recursos Económicos',
      icon: FileText,
      badgeColor: '#F59E0B',
      category: 'Economía y Finanzas',
      prompt: 'Diseña una sesión de Ciencias Sociales para la competencia "Gestiona responsablemente los recursos económicos" sobre presupuesto familiar y consumo responsable: [indica grado]',
    },
  ],

  hugo: [
    {
      label: 'Sesión de Deliberación de Dilemas Morales',
      icon: Award,
      badgeColor: '#10B981',
      category: 'DPCC y Ética',
      prompt: 'Planifica una sesión de DPCC sobre un dilema moral contemporáneo, con preguntas de reflexión ética y argumentos basados en los Derechos Humanos: [indica dilema y grado]',
    },
    {
      label: 'Taller de Identidad y Autorregulación Emocional',
      icon: FileText,
      badgeColor: '#10B981',
      category: 'Desarrollo Personal',
      prompt: 'Diseña una sesión de DPCC para la competencia "Construye su identidad" sobre reconocimiento y autorregulación de emociones frente a la presión social: [indica grado]',
    },
    {
      label: 'Sesión de Deliberación sobre Asuntos Públicos',
      icon: Sparkles,
      badgeColor: '#10B981',
      category: 'Ciudadanía Activa',
      prompt: 'Planifica una sesión de DPCC para la competencia "Convive y participa democráticamente" donde los estudiantes deliberen sobre una problemática de su comunidad y formulen compromisos: [indica asunto público y grado]',
    },
  ],

  carlos: [
    {
      label: 'Sesión de Design Thinking: Empatizar y Definir',
      icon: Sparkles,
      badgeColor: '#8B5CF6',
      category: 'Innovación y EPT',
      prompt: 'Planifica una sesión de Educación para el Trabajo (EPT) para la fase Empatizar y Definir del Design Thinking, con diseño de guía de entrevista cualitativa: [indica reto o necesidad local y grado]',
    },
    {
      label: 'Taller de Modelo de Negocio Escolar (Lean Canvas)',
      icon: FileText,
      badgeColor: '#8B5CF6',
      category: 'Emprendimiento',
      prompt: 'Diseña una sesión práctica para completar el lienzo Lean Canvas con los 9 bloques explicados de manera sencilla para estudiantes: [indica idea de proyecto y grado]',
    },
  ],

  lucia: [
    {
      label: 'Sesión de Lectoescritura con Letras Móviles (1° y 2°)',
      icon: Sparkles,
      badgeColor: '#06B6D4',
      category: 'Primaria Inicial',
      prompt: 'Planifica una sesión lúdica de lectoescritura inicial usando letras móviles, nombres propios y canciones infantiles con ficha ilustrada: [indica fonema/palabra y grado]',
    },
    {
      label: 'Sesión Integrada: Personal Social y Comunicación',
      icon: BookOpen,
      badgeColor: '#06B6D4',
      category: 'Articulación de Áreas',
      prompt: 'Diseña una sesión articulada para primaria que conecte la identidad personal o familiar con la producción oral o escrita: [indica grado y tema]',
    },
  ],

  patricia: [
    {
      label: 'Rúbrica Analítica de 4 Niveles (AD, A, B, C)',
      icon: Award,
      badgeColor: '#A855F7',
      category: 'Evaluación Formativa (094)',
      prompt: 'Diseña una rúbrica analítica completa con descriptores observables en 4 niveles de logro (Logro Destacado AD, Logro Esperado A, En Proceso B, En Inicio C) alineada al estándar de aprendizaje: [indica área, competencia y grado]',
    },
    {
      label: 'Lista de Cotejo con Desempeños Precisados',
      icon: CheckCircle2,
      badgeColor: '#A855F7',
      category: 'Instrumentos CNEB',
      prompt: 'Elabora una lista de cotejo con criterios de evaluación desglosados a partir del desempeño precisado de la sesión: [indica competencia y evidencia]',
    },
    {
      label: 'Guía de Observación Directa en Aula',
      icon: ClipboardCheck,
      badgeColor: '#A855F7',
      category: 'Instrumentos RVM 094',
      prompt: 'Elabora una Guía de Observación directa en aula alineada a la RVM N° 094-2020-MINEDU con indicadores observables, registro de conductas esperadas y nómina auxiliar para evaluar: [indica actividad o evidencia y grado]',
    },
    {
      label: 'Escala de Valoración Formativa (Frecuencia)',
      icon: CheckCircle2,
      badgeColor: '#A855F7',
      category: 'Instrumentos RVM 094',
      prompt: 'Diseña una Escala de Valoración formativa con indicadores precisados (Nunca, A veces, Casi siempre, Siempre), equivalencia CNEB (C, B, A, AD) y registro auxiliar para: [indica desempeño y grado]',
    },
    {
      label: 'Protocolo de Retroalimentación (Escalera de Wilson)',
      icon: FileText,
      badgeColor: '#A855F7',
      category: 'Retroalimentación',
      prompt: 'Diseña una guía práctica de retroalimentación reflexiva para docentes aplicando los 4 peldaños de la Escalera de Wilson (Clarificar, Valorar, Preguntar/Expresar inquietudes, Sugerir): [indica producto o evidencia de los estudiantes]',
    },
  ],

  andres: [
    {
      label: 'Sesión de Prevención del Acoso Escolar y Bullying',
      icon: GraduationCap,
      badgeColor: '#14B8A6',
      category: 'Convivencia Escolar',
      prompt: 'Planifica una sesión de tutoría grupal orientada a la empatía, el buen trato y la identificación/rechazo del acoso escolar (bullying) con dinámica vivencial: [indica nivel y grado]',
    },
    {
      label: 'Taller de Proyecto de Vida y Metas a Futuro',
      icon: Star,
      badgeColor: '#14B8A6',
      category: 'Orientación Vocacional',
      prompt: 'Diseña una sesión de tutoría para estudiantes de secundaria sobre autoconocimiento, vocación y formulación de su proyecto de vida a corto y mediano plazo: [indica grado]',
    },
  ],
}

export function getTemplatesForSpecialist(agentId?: string): CatalogTemplateItem[] {
  const aid = (agentId || 'mateo').toLowerCase().trim()
  const areaSpecific = SPECIALIST_TEMPLATES[aid] || SPECIALIST_TEMPLATES.mateo || []
  const fullCatalog = getFullCnebTemplatesCatalog()
  const seen = new Set<string>()
  const combined: CatalogTemplateItem[] = []

  const pushUnique = (tpl: DocumentTemplateItem, fallbackArea: string) => {
    if (seen.has(tpl.label)) return
    seen.add(tpl.label)
    combined.push({
      ...tpl,
      area: tpl.area || fallbackArea,
      level: tpl.level || 'General',
      grade: tpl.grade || 'Todos los grados',
    })
  }

  for (const t of areaSpecific) pushUnique(t, 'Especialidad Activa')
  for (const t of DAILY_TEACHER_TOOLKIT_TEMPLATES) pushUnique(t, 'Herramientas Docentes')
  for (const t of fullCatalog) pushUnique(t, t.area)

  return combined
}

// Aliases para compatibilidad (IDs heredados y canónicos CNEB)
SPECIALIST_TEMPLATES.valentina = SPECIALIST_TEMPLATES.carmen
SPECIALIST_TEMPLATES.sebastian = SPECIALIST_TEMPLATES.mateo
SPECIALIST_TEMPLATES.diego_cyt = SPECIALIST_TEMPLATES.diego
SPECIALIST_TEMPLATES.carmen_comunicacion = SPECIALIST_TEMPLATES.carmen
SPECIALIST_TEMPLATES.mateo_matematica = SPECIALIST_TEMPLATES.mateo
SPECIALIST_TEMPLATES.rosa_sociales = SPECIALIST_TEMPLATES.rosa
SPECIALIST_TEMPLATES.carlos_ept = SPECIALIST_TEMPLATES.carlos
SPECIALIST_TEMPLATES.lucia_primaria = SPECIALIST_TEMPLATES.lucia
SPECIALIST_TEMPLATES.patricia_evaluacion = SPECIALIST_TEMPLATES.patricia
SPECIALIST_TEMPLATES.andres_tutoria = SPECIALIST_TEMPLATES.andres
SPECIALIST_TEMPLATES.matematica = SPECIALIST_TEMPLATES.mateo
SPECIALIST_TEMPLATES.comunicacion = SPECIALIST_TEMPLATES.carmen
SPECIALIST_TEMPLATES.ciencia_tecnologia = SPECIALIST_TEMPLATES.diego
SPECIALIST_TEMPLATES.ciencias_sociales = SPECIALIST_TEMPLATES.rosa
SPECIALIST_TEMPLATES.hugo_dpcc = SPECIALIST_TEMPLATES.hugo
SPECIALIST_TEMPLATES.dpcc = SPECIALIST_TEMPLATES.hugo
SPECIALIST_TEMPLATES.ept = SPECIALIST_TEMPLATES.carlos
SPECIALIST_TEMPLATES.primaria = SPECIALIST_TEMPLATES.lucia
SPECIALIST_TEMPLATES.evaluacion = SPECIALIST_TEMPLATES.patricia
SPECIALIST_TEMPLATES.tutoria = SPECIALIST_TEMPLATES.andres
