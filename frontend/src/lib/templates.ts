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

export interface DocumentTemplateItem {
  label: string
  icon: LucideIcon
  badgeColor: string
  prompt: string
  category?: string
}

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
