import {
  Sparkles,
  BookOpen,
  Award,
  FileText,
  CheckCircle2,
  FolderOpen,
  Star,
  Layers,
  Grid,
  ClipboardCheck,
  type LucideIcon,
} from 'lucide-react'
import type { DocumentTemplateItem } from './templates'

export interface CatalogTemplateItem extends DocumentTemplateItem {
  area: string
  level: 'Inicial' | 'Primaria' | 'Secundaria' | 'General'
  grade: string
}

interface AreaTopicSeed {
  areaId: string
  areaLabel: string
  badgeColor: string
  level: 'Inicial' | 'Primaria' | 'Secundaria'
  grade: string
  topic: string
  competence: string
}

const AREA_TOPICS_MATRIX: AreaTopicSeed[] = [
  // ─── MATEMÁTICA (16 tópicos × 10 formatos = 160) ───────────────────────────
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Primaria', grade: '1° Primaria', topic: 'Conteo y agrupación de objetos hasta el 20', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Primaria', grade: '2° Primaria', topic: 'Adición y sustracción con canje usando Base Diez', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Primaria', grade: '3° Primaria', topic: 'Multiplicación y reparto equitativo en problemas cotidianos', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Primaria', grade: '4° Primaria', topic: 'Fracciones equivalentes y comparación con regletas', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Primaria', grade: '5° Primaria', topic: 'Operaciones con números decimales y presupuesto escolar', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Primaria', grade: '6° Primaria', topic: 'Proporcionalidad directa, porcentajes y gráficos circulares', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '1° Secundaria', topic: 'Números enteros en temperaturas y economía familiar', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '1° Secundaria', topic: 'Ecuaciones lineales de primer grado en el comercio', competence: 'Resuelve problemas de regularidad, equivalencia y cambio' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '2° Secundaria', topic: 'Proporcionalidad compuesta, regla de tres e IGV', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '2° Secundaria', topic: 'Áreas y perímetros de polígonos regulares e irregulares', competence: 'Resuelve problemas de forma, movimiento y localización' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '3° Secundaria', topic: 'Sistemas de ecuaciones lineales con dos variables', competence: 'Resuelve problemas de regularidad, equivalencia y cambio' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '3° Secundaria', topic: 'Teorema de Pitágoras y triángulos notables en estructuras', competence: 'Resuelve problemas de forma, movimiento y localización' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '4° Secundaria', topic: 'Funciones cuadráticas y modelación de trayectorias', competence: 'Resuelve problemas de regularidad, equivalencia y cambio' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '4° Secundaria', topic: 'Interés simple y compuesto en educación financiera', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '5° Secundaria', topic: 'Razones trigonométricas y ángulos de elevación', competence: 'Resuelve problemas de forma, movimiento y localización' },
  { areaId: 'mateo', areaLabel: 'Matemática', badgeColor: '#3B82F6', level: 'Secundaria', grade: '5° Secundaria', topic: 'Medidas de dispersión, desviación estándar y probabilidad condicional', competence: 'Resuelve problemas de gestión de datos e incertidumbre' },

  // ─── COMUNICACIÓN (14 tópicos × 10 formatos = 140) ─────────────────────────
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Primaria', grade: '2° Primaria', topic: 'Comprensión lectora de cuentos peruanos en nivel literal e inferencial', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Primaria', grade: '3° Primaria', topic: 'Redacción de textos instructivos y recetas tradicionales', competence: 'Escribe diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Primaria', grade: '4° Primaria', topic: 'Lectura de mitos y leyendas regionales del Perú', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Primaria', grade: '5° Primaria', topic: 'Análisis de infografías y textos discontinuos ambientales', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Primaria', grade: '6° Primaria', topic: 'Exposición oral argumentada con organizadores gráficos', competence: 'Se comunica oralmente en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '1° Secundaria', topic: 'Técnicas de subrayado, sumillado y resumen en textos expositivos', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '1° Secundaria', topic: 'Redacción de crónicas escolares con coherencia y cohesión', competence: 'Escribe diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '2° Secundaria', topic: 'Comprensión inferencial y crítica de textos periodísticos', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '2° Secundaria', topic: 'Uso de conectores lógicos, signos de puntuación y ortografía', competence: 'Escribe diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '3° Secundaria', topic: 'Análisis literario del indigenismo y narrativa peruana', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '3° Secundaria', topic: 'Debate académico y argumentación oral respetuosa', competence: 'Se comunica oralmente en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '4° Secundaria', topic: 'Redacción de ensayos argumentativos sobre identidad y ciudadanía', competence: 'Escribe diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '5° Secundaria', topic: 'Reseña crítica literaria y figuras retóricas en poesía', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'carmen', areaLabel: 'Comunicación', badgeColor: '#EC4899', level: 'Secundaria', grade: '5° Secundaria', topic: 'Discurso persuasivo y oratoria escolar con propósito social', competence: 'Se comunica oralmente en su lengua materna' },

  // ─── CIENCIA Y TECNOLOGÍA (13 tópicos × 10 formatos = 130) ──────────────────
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Primaria', grade: '3° Primaria', topic: 'Partes de la planta y necesidades para la germinación', competence: 'Indaga mediante métodos científicos para construir sus conocimientos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Primaria', grade: '4° Primaria', topic: 'Cadenas alimenticias y conservación de ecosistemas locales', competence: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Primaria', grade: '5° Primaria', topic: 'Estados de la materia y ciclo del agua con experimentos caseros', competence: 'Indaga mediante métodos científicos para construir sus conocimientos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Primaria', grade: '6° Primaria', topic: 'Alimentación saludable, nutrientes y sistema digestivo', competence: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '1° Secundaria', topic: 'Célula procariota y eucariota: estructura y funciones', competence: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '1° Secundaria', topic: 'Indagación experimental sobre densidad y flotabilidad de cuerpos', competence: 'Indaga mediante métodos científicos para construir sus conocimientos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '2° Secundaria', topic: 'Oxidación de metales y control de variables experimentales', competence: 'Indaga mediante métodos científicos para construir sus conocimientos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '2° Secundaria', topic: 'Sistema nervioso, circulación y homeostasis humana', competence: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '3° Secundaria', topic: 'Prototipo de filtro de agua casero como solución tecnológica', competence: 'Diseña y construye soluciones tecnológicas para resolver problemas de su entorno' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '3° Secundaria', topic: 'Tabla periódica, enlaces químicos y reacciones cotidianas', competence: 'Explica el mundo físico basándose en conocimientos sobre materia y energía' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '4° Secundaria', topic: 'Genética mendeliana, ADN y herencia biológica', competence: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '5° Secundaria', topic: 'Leyes de Newton, movimiento parabólico y energía mecánica', competence: 'Indaga mediante métodos científicos para construir sus conocimientos' },
  { areaId: 'diego', areaLabel: 'Ciencia y Tecnología', badgeColor: '#10B981', level: 'Secundaria', grade: '5° Secundaria', topic: 'Energías renovables y diseño de panel o cocina solar escolar', competence: 'Diseña y construye soluciones tecnológicas para resolver problemas de su entorno' },

  // ─── CIENCIAS SOCIALES (12 tópicos × 10 formatos = 120) ─────────────────────
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Primaria', grade: '4° Primaria', topic: 'Culturas preincas del Perú y su legado tecnológico', competence: 'Construye interpretaciones históricas' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Primaria', grade: '5° Primaria', topic: 'Las ocho regiones naturales del Perú y cuidado ambiental', competence: 'Gestiona responsablemente el espacio y el ambiente' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Primaria', grade: '6° Primaria', topic: 'Ahorro familiar y uso responsable del dinero', competence: 'Gestiona responsablemente los recursos económicos' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '1° Secundaria', topic: 'Civilización Caral y primeras sociedades andinas mediante fuentes', competence: 'Construye interpretaciones históricas' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '1° Secundaria', topic: 'Gestión del riesgo de desastres ante el Fenómeno El Niño y sismos', competence: 'Gestiona responsablemente el espacio y el ambiente' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '2° Secundaria', topic: 'Organización económica y social del Tahuantinsuyo', competence: 'Construye interpretaciones históricas' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '2° Secundaria', topic: 'Cuencas hidrográficas del Perú y escasez del agua', competence: 'Gestiona responsablemente el espacio y el ambiente' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '3° Secundaria', topic: 'Reformas Borbónicas y rebeliones indígenas del siglo XVIII', competence: 'Construye interpretaciones históricas' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '3° Secundaria', topic: 'Inflación, oferta, demanda y mercado local', competence: 'Gestiona responsablemente los recursos económicos' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '4° Secundaria', topic: 'Independencia del Perú: contraste de fuentes históricas', competence: 'Construye interpretaciones históricas' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '4° Secundaria', topic: 'Sistema financiero, crédito responsable y derechos del consumidor', competence: 'Gestiona responsablemente los recursos económicos' },
  { areaId: 'rosa', areaLabel: 'Ciencias Sociales', badgeColor: '#F59E0B', level: 'Secundaria', grade: '5° Secundaria', topic: 'Perú en el siglo XX, democracia y desarrollo sostenible', competence: 'Construye interpretaciones históricas' },

  // ─── DPCC (10 tópicos × 10 formatos = 100) ──────────────────────────────────
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '1° Secundaria', topic: 'Autoestima, cambios en la adolescencia y valoración personal', competence: 'Construye su identidad' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '1° Secundaria', topic: 'Normas de convivencia democrática y resolución pacífica de conflictos', competence: 'Convive y participa democráticamente en la búsqueda del bien común' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '2° Secundaria', topic: 'Respeto a la diversidad cultural y rechazo a toda discriminación', competence: 'Convive y participa democráticamente en la búsqueda del bien común' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '2° Secundaria', topic: 'Dilemas morales en redes sociales y ciudadanía digital', competence: 'Construye su identidad' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '3° Secundaria', topic: 'Autorregulación emocional frente a la presión de grupo', competence: 'Construye su identidad' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '3° Secundaria', topic: 'Derechos Humanos, Constitución Política del Perú y deberes ciudadanos', competence: 'Convive y participa democráticamente en la búsqueda del bien común' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '4° Secundaria', topic: 'Deliberación sobre asuntos públicos locales: agua, seguridad y ambiente', competence: 'Convive y participa democráticamente en la búsqueda del bien común' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '4° Secundaria', topic: 'Igualdad de oportunidades y prevención de violencia de género', competence: 'Construye su identidad' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '5° Secundaria', topic: 'Ética pública, integridad ciudadana y lucha contra la corrupción', competence: 'Convive y participa democráticamente en la búsqueda del bien común' },
  { areaId: 'hugo', areaLabel: 'DPCC', badgeColor: '#10B981', level: 'Secundaria', grade: '5° Secundaria', topic: 'Proyecto ético de vida y participación estudiantil democrática', competence: 'Construye su identidad' },

  // ─── EPT (10 tópicos × 10 formatos = 100) ───────────────────────────────────
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '1° Secundaria', topic: 'Identificación de necesidades locales y Design Thinking: Empatizar', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '2° Secundaria', topic: 'Definición de retos POV (¿Cómo podríamos...?) e ideación creativa', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '2° Secundaria', topic: 'Elaboración de presupuestos, costos fijos y variables de emprendimiento', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '3° Secundaria', topic: 'Prototipado rápido en baja fidelidad y validación con malla receptora', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '3° Secundaria', topic: 'Habilidades técnicas digitales y diseño gráfico para proyectos escolares', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '4° Secundaria', topic: 'Modelo de negocio Lean Canvas de 9 bloques paso a paso', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '4° Secundaria', topic: 'Marketing digital ético y propuesta de valor para productos locales', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '5° Secundaria', topic: 'Plan de negocio sostenible y análisis de punto de equilibrio', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '5° Secundaria', topic: 'Pitch emprendedor y evaluación de impacto social comunitario', competence: 'Gestiona proyectos de emprendimiento económico o social' },
  { areaId: 'carlos', areaLabel: 'Educación para el Trabajo', badgeColor: '#8B5CF6', level: 'Secundaria', grade: '3° Secundaria', topic: 'Trabajo cooperativo, roles de equipo y seguridad en talleres escolares', competence: 'Gestiona proyectos de emprendimiento económico o social' },

  // ─── PRIMARIA INTEGRAL E INICIAL (14 tópicos × 10 formatos = 140) ───────────
  { areaId: 'lucia', areaLabel: 'Educación Inicial', badgeColor: '#06B6D4', level: 'Inicial', grade: '3 años Inicial', topic: 'Exploración sensorial, colores primarios y juego simbólico', competence: 'Indaga mediante métodos científicos para construir sus conocimientos' },
  { areaId: 'lucia', areaLabel: 'Educación Inicial', badgeColor: '#06B6D4', level: 'Inicial', grade: '4 años Inicial', topic: 'Agrupación, seriación y conteo lúdico con material concreto', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'lucia', areaLabel: 'Educación Inicial', badgeColor: '#06B6D4', level: 'Inicial', grade: '4 años Inicial', topic: 'Expresión oral, rimas, adivinanzas y narración de cuentos ilustrados', competence: 'Se comunica oralmente en su lengua materna' },
  { areaId: 'lucia', areaLabel: 'Educación Inicial', badgeColor: '#06B6D4', level: 'Inicial', grade: '5 años Inicial', topic: 'Psicomotricidad, esquema corporal y lateralidad en circuito motor', competence: 'Se desenvuelve de manera autónoma a través de su motricidad' },
  { areaId: 'lucia', areaLabel: 'Educación Inicial', badgeColor: '#06B6D4', level: 'Inicial', grade: '5 años Inicial', topic: 'Reconocimiento de emociones, convivencia y autonomía en el aula', competence: 'Construye su identidad' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '1° Primaria', topic: 'Lectoescritura inicial con letras móviles, sílabas y nombres propios', competence: 'Escribe diversos tipos de textos en su lengua materna' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '1° Primaria', topic: 'Noción de decena y sumas hasta 20 con chapitas y regletas', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '2° Primaria', topic: 'Descomposición numérica en tablero de valor posicional (U, D, C)', competence: 'Resuelve problemas de cantidad' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '2° Primaria', topic: 'Comprensión lectora de fábulas con secuencia de hechos', competence: 'Lee diversos tipos de textos en su lengua materna' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '3° Primaria', topic: 'Sesión integrada: identidad familiar, árbol genealógico y narración', competence: 'Construye su identidad' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '4° Primaria', topic: 'Cuidado del agua y biohuerto escolar en aula multigrado', competence: 'Gestiona responsablemente el espacio y el ambiente' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '5° Primaria', topic: 'Producción de afiches y campañas escolares de reciclaje', competence: 'Escribe diversos tipos de textos en su lengua materna' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '6° Primaria', topic: 'Proyecto integrado de feria de ciencias y comunicación oral', competence: 'Indaga mediante métodos científicos para construir sus conocimientos' },
  { areaId: 'lucia', areaLabel: 'Primaria Integral', badgeColor: '#06B6D4', level: 'Primaria', grade: '3° y 4° Multigrado', topic: 'Atención diferenciada por ciclos en lectura y problemas cotidianos', competence: 'Resuelve problemas de cantidad' },

  // ─── EVALUACIÓN FORMATIVA RVM 094 (10 tópicos × 10 formatos = 100) ───────────
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Primaria', grade: '1° a 3° Primaria', topic: 'Evaluación diagnóstica de entrada y mapa de calor de logros (AD, A, B, C)', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Primaria', grade: '4° a 6° Primaria', topic: 'Conclusiones descriptivas SIAGIE para competencias de Matemática y Comunicación', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Secundaria', grade: '1° y 2° Secundaria', topic: 'Formulación de criterios de evaluación a partir de estándares Ciclo VI', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Secundaria', grade: '3° a 5° Secundaria', topic: 'Rúbricas analíticas de 4 niveles para exposiciones, debates y ensayos', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Secundaria', grade: '1° a 5° Secundaria', topic: 'Retroalimentación reflexiva con la Escalera de Wilson sobre evidencias', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Primaria', grade: '1° a 6° Primaria', topic: 'Registro auxiliar de evaluación formativa por competencia y bimestre', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Secundaria', grade: '1° a 5° Secundaria', topic: 'Evaluación de salida bimestral con tabla de especificaciones CNEB', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Secundaria', grade: '1° a 5° Secundaria', topic: 'Instrumentos adaptados para estudiantes con NEE (R.V.M. 045-2022)', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Primaria', grade: '1° a 6° Primaria', topic: 'Fichas de autoevaluación y coevaluación estudiantil en aula', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },
  { areaId: 'patricia', areaLabel: 'Evaluación Formativa', badgeColor: '#A855F7', level: 'Secundaria', grade: '1° a 5° Secundaria', topic: 'Informe técnico-pedagógico de resultados de aprendizaje para UGEL', competence: 'Evaluación Formativa CNEB (RVM 094-2020)' },

  // ─── TUTORÍA Y ORIENTACIÓN EDUCATIVA (10 tópicos × 10 formatos = 100) ────────
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Primaria', grade: '3° a 6° Primaria', topic: 'Prevención del acoso escolar (bullying), empatía y buen trato', competence: 'Tutoría y Orientación Educativa (RVM 212-2020)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Secundaria', grade: '1° y 2° Secundaria', topic: 'Adaptación escolar, manejo de emociones y habilidades sociales', competence: 'Tutoría y Orientación Educativa (RVM 212-2020)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Secundaria', grade: '3° Secundaria', topic: 'Prevención de riesgos en internet, ciberbullying y autocuidado digital', competence: 'Tutoría y Orientación Educativa (RVM 212-2020)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Secundaria', grade: '4° Secundaria', topic: 'Hábitos de estudio, organización del tiempo y motivación académica', competence: 'Tutoría y Orientación Educativa (RVM 212-2020)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Secundaria', grade: '5° Secundaria', topic: 'Proyecto de vida, orientación vocacional y transición postescolar', competence: 'Tutoría y Orientación Educativa (RVM 212-2020)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Primaria', grade: '1° a 6° Primaria', topic: 'Acuerdos de convivencia del aula y disciplina positiva sin violencia', competence: 'Convivencia Escolar (D.S. 004-2018-MINEDU)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Secundaria', grade: '1° a 5° Secundaria', topic: 'Protocolo preventivo SíseVe y acompañamiento socioafectivo', competence: 'Convivencia Escolar (D.S. 004-2018-MINEDU)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Primaria', grade: '1° a 6° Primaria', topic: 'Reunión con madres y padres de familia: crianza positiva y apoyo escolar', competence: 'Orientación a Familias (RVM 212-2020)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Secundaria', grade: '1° a 5° Secundaria', topic: 'Prevención del consumo de sustancias y toma de decisiones saludables', competence: 'Tutoría y Orientación Educativa (RVM 212-2020)' },
  { areaId: 'andres', areaLabel: 'Tutoría y TOE', badgeColor: '#14B8A6', level: 'Secundaria', grade: '1° a 5° Secundaria', topic: 'Educación sexual integral preventiva con enfoque de derechos', competence: 'Tutoría y Orientación Educativa (RVM 212-2020)' },

  // ─── ÁREAS COMPLEMENTARIAS CNEB: INGLÉS, ARTE, ED. FÍSICA, RELIGIÓN (14 × 10 = 140) ─
  { areaId: 'carmen', areaLabel: 'Inglés', badgeColor: '#0EA5E9', level: 'Primaria', grade: '4° a 6° Primaria', topic: 'Inglés: Greetings, family members and classroom objects', competence: 'Se comunica oralmente en inglés como lengua extranjera' },
  { areaId: 'carmen', areaLabel: 'Inglés', badgeColor: '#0EA5E9', level: 'Secundaria', grade: '1° Secundaria', topic: 'Inglés: Daily routines and Simple Present in daily life', competence: 'Lee diversos tipos de textos escritos en inglés como lengua extranjera' },
  { areaId: 'carmen', areaLabel: 'Inglés', badgeColor: '#0EA5E9', level: 'Secundaria', grade: '2° Secundaria', topic: 'Inglés: Peruvian food and healthy habits (Countable/Uncountable)', competence: 'Escribe diversos tipos de textos en inglés como lengua extranjera' },
  { areaId: 'carmen', areaLabel: 'Inglés', badgeColor: '#0EA5E9', level: 'Secundaria', grade: '3° Secundaria', topic: 'Inglés: Past Simple stories and Peruvian tourist places', competence: 'Lee diversos tipos de textos escritos en inglés como lengua extranjera' },
  { areaId: 'carmen', areaLabel: 'Inglés', badgeColor: '#0EA5E9', level: 'Secundaria', grade: '4° y 5° Secundaria', topic: 'Inglés: Environmental action and future plans (Going to / Will)', competence: 'Escribe diversos tipos de textos en inglés como lengua extranjera' },
  { areaId: 'carmen', areaLabel: 'Arte y Cultura', badgeColor: '#E11D48', level: 'Primaria', grade: '3° a 6° Primaria', topic: 'Arte y Cultura: Dibujo, pintura con tintes naturales y artes visuales', competence: 'Crea proyectos desde los lenguajes artísticos' },
  { areaId: 'carmen', areaLabel: 'Arte y Cultura', badgeColor: '#E11D48', level: 'Secundaria', grade: '1° y 2° Secundaria', topic: 'Arte y Cultura: Danzas tradicionales del Perú y expresión corporal', competence: 'Aprecia de manera crítica manifestaciones artístico-culturales' },
  { areaId: 'carmen', areaLabel: 'Arte y Cultura', badgeColor: '#E11D48', level: 'Secundaria', grade: '3° a 5° Secundaria', topic: 'Arte y Cultura: Teatro escolar, guion dramático y mensaje social', competence: 'Crea proyectos desde los lenguajes artísticos' },
  { areaId: 'andres', areaLabel: 'Educación Física', badgeColor: '#16A34A', level: 'Primaria', grade: '1° a 6° Primaria', topic: 'Educación Física: Coordinación motriz, juegos tradicionales y postura', competence: 'Se desenvuelve de manera autónoma a través de su motricidad' },
  { areaId: 'andres', areaLabel: 'Educación Física', badgeColor: '#16A34A', level: 'Secundaria', grade: '1° a 3° Secundaria', topic: 'Educación Física: Capacidades físicas, hidratación y vida saludable', competence: 'Asume una vida saludable' },
  { areaId: 'andres', areaLabel: 'Educación Física', badgeColor: '#16A34A', level: 'Secundaria', grade: '4° y 5° Secundaria', topic: 'Educación Física: Juegos predeportivos, vóley/fútbol cooperativo y fair play', competence: 'Interactúa a través de sus habilidades sociomotrices' },
  { areaId: 'hugo', areaLabel: 'Educación Religiosa', badgeColor: '#6366F1', level: 'Primaria', grade: '3° a 6° Primaria', topic: 'Educación Religiosa: Valores de solidaridad, respeto y cuidado de la creación', competence: 'Construye su identidad como persona humana, amada por Dios' },
  { areaId: 'hugo', areaLabel: 'Educación Religiosa', badgeColor: '#6366F1', level: 'Secundaria', grade: '1° a 3° Secundaria', topic: 'Educación Religiosa: Dignidad humana, servicio al prójimo y método Ver-Juzgar-Actuar', competence: 'Asume la experiencia del encuentro personal y comunitario con Dios' },
  { areaId: 'hugo', areaLabel: 'Educación Religiosa', badgeColor: '#6366F1', level: 'Secundaria', grade: '4° y 5° Secundaria', topic: 'Educación Religiosa: Proyecto de vida con valores éticos y compromiso social', competence: 'Asume la experiencia del encuentro personal y comunitario con Dios' },
]

interface FormatVariant {
  id: string
  category: string
  icon: LucideIcon
  labelBuilder: (seed: AreaTopicSeed) => string
  promptBuilder: (seed: AreaTopicSeed) => string
}

const FORMAT_VARIANTS: FormatVariant[] = [
  {
    id: 'sesion_urbana',
    category: 'Sesiones CNEB',
    icon: BookOpen,
    labelBuilder: (s) => `Sesión CNEB (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Elabora una Sesión de Aprendizaje Oficial CNEB completa para ${s.areaLabel} (${s.grade}) sobre "${s.topic}" para la competencia "${s.competence}", con tabla de Datos Informativos, Propósitos de Aprendizaje, Secuencia Didáctica de 3 columnas (| M | Actividades de aprendizajes | T |) aplicando los procesos didácticos del área, ficha del estudiante e instrumento RVM 094-2020.`,
  },
  {
    id: 'sesion_rural',
    category: 'Rural / Multigrado',
    icon: Sparkles,
    labelBuilder: (s) => `Sesión Rural / Multigrado (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Diseña una Sesión de Aprendizaje contextualizada para zona rural / aula multigrado (MSE Rural - R.M. 519-2018-MINEDU) en ${s.areaLabel} (${s.grade}) sobre "${s.topic}" vinculada al calendario comunal y materiales concretos del entorno, con atención diferenciada por niveles.`,
  },
  {
    id: 'sesion_dua',
    category: 'Inclusión DUA y Refuerzo',
    icon: Award,
    labelBuilder: (s) => `Sesión Inclusiva DUA (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Redacta una Sesión de Aprendizaje aplicando Diseño Universal para el Aprendizaje (DUA - Ley 29973 y R.V.M. 045-2022-MINEDU) para ${s.areaLabel} (${s.grade}) sobre "${s.topic}", incluyendo múltiples formas de representación, acción y motivación más ajustes razonables para estudiantes con NEE.`,
  },
  {
    id: 'sesion_gamificada',
    category: 'Actividades Lúdicas',
    icon: Star,
    labelBuilder: (s) => `Sesión Gamificada / Dinámica (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Planifica una Sesión de Aprendizaje gamificada por equipos con retos graduales, dinámica de 10 minutos, tarjetas de misión y evaluación formativa para ${s.areaLabel} (${s.grade}) sobre "${s.topic}".`,
  },
  {
    id: 'alternativas_3',
    category: 'Alternativas de Clase',
    icon: Sparkles,
    labelBuilder: (s) => `3 Alternativas de Clase (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Tengo una clase de ${s.areaLabel} para ${s.grade} sobre "${s.topic}". Antes de redactar la sesión, dame 3 a 4 alternativas pedagógicas distintas (Vivencial/Concreta, Gamificada en Equipos, ABPr/Reto Real y DUA) con estrategia, actividad estrella y evidencia para elegir una.`,
  },
  {
    id: 'ficha_1col',
    category: 'Fichas y Prácticas',
    icon: FileText,
    labelBuilder: (s) => `Ficha de Desarrollo 1 Columna (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Elabora una Ficha de Trabajo imprimible a 1 columna para estudiantes de ${s.grade} en ${s.areaLabel} sobre "${s.topic}" con situación motivadora, actividades graduales (Básico, Intermedio, Reto), organizador visual y autoevaluación formativa RVM 094.`,
  },
  {
    id: 'practica_2col',
    category: 'Fichas y Prácticas',
    icon: Grid,
    labelBuilder: (s) => `Práctica / Examen 2 Columnas con Clave (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Genera una Práctica Dirigida / Evaluación a 2 Columnas (formato compacto listo para imprimir) con 10 ítems graduales, alternativas A-E en una línea, tabla de especificaciones y Clave de Respuestas para ${s.areaLabel} (${s.grade}) sobre "${s.topic}".`,
  },
  {
    id: 'rubrica_094',
    category: 'Evaluación Formativa',
    icon: Award,
    labelBuilder: (s) => `Rúbrica Analítica AD/A/B/C (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Diseña una Rúbrica Analítica oficial según la R.V.M. N° 094-2020-MINEDU con 4 niveles de logro (AD, A, B, C), criterios precisados para "${s.competence}" y registro auxiliar para ${s.areaLabel} (${s.grade}) sobre "${s.topic}".`,
  },
  {
    id: 'cotejo_094',
    category: 'Evaluación Formativa',
    icon: CheckCircle2,
    labelBuilder: (s) => `Lista de Cotejo RVM 094 (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Elabora una Lista de Cotejo oficial (R.V.M. N° 094-2020-MINEDU) con criterios observables (Sí/No/Observaciones) y guía de retroalimentación (Escalera de Wilson) para ${s.areaLabel} (${s.grade}) sobre "${s.topic}".`,
  },
  {
    id: 'eda_proyecto',
    category: 'Planificación Anual',
    icon: Layers,
    labelBuilder: (s) => `Experiencia / Unidad de Aprendizaje (${s.grade}): ${s.topic}`,
    promptBuilder: (s) =>
      `Diseña una Unidad / Experiencia de Aprendizaje completa (4 semanas) alineada al CNEB para ${s.areaLabel} (${s.grade}) centrada en "${s.topic}", con situación significativa, matriz de competencias, secuencia de sesiones articuladas y producto integrador.`,
  },
]

const MANAGEMENT_AREAS = [
  'Matemática',
  'Comunicación',
  'Ciencia y Tecnología',
  'Ciencias Sociales',
  'DPCC',
  'Educación para el Trabajo',
  'Primaria Integral',
  'Inglés',
  'Arte y Cultura',
  'Educación Física',
]

const MANAGEMENT_GRADES = [
  { level: 'Inicial' as const, grade: '4 y 5 años Inicial' },
  { level: 'Primaria' as const, grade: '1° y 2° Primaria' },
  { level: 'Primaria' as const, grade: '3° y 4° Primaria' },
  { level: 'Primaria' as const, grade: '5° y 6° Primaria' },
  { level: 'Secundaria' as const, grade: '1° y 2° Secundaria' },
  { level: 'Secundaria' as const, grade: '3° Secundaria' },
  { level: 'Secundaria' as const, grade: '4° y 5° Secundaria' },
]

let cachedFullCatalog: CatalogTemplateItem[] | null = null

export function getFullCnebTemplatesCatalog(): CatalogTemplateItem[] {
  if (cachedFullCatalog) return cachedFullCatalog

  const items: CatalogTemplateItem[] = []

  // 1. Matriz curricular completa: 110+ tópicos reales × 10 formatos = 1,100+ plantillas
  for (const seed of AREA_TOPICS_MATRIX) {
    for (const variant of FORMAT_VARIANTS) {
      items.push({
        label: variant.labelBuilder(seed),
        icon: variant.icon,
        badgeColor: seed.badgeColor,
        category: variant.category,
        area: seed.areaLabel,
        level: seed.level,
        grade: seed.grade,
        prompt: variant.promptBuilder(seed),
      })
    }
  }

  // 2. Gestión Pedagógica Anual, SIAGIE, Refuerzo Escolar, Informes UGEL y Familias (por área × nivel = ~280 plantillas adicionales)
  for (const area of MANAGEMENT_AREAS) {
    for (const g of MANAGEMENT_GRADES) {
      items.push(
        {
          label: `Programación Curricular Anual (PCA) — ${area} (${g.grade})`,
          icon: Layers,
          badgeColor: '#1D4ED8',
          category: 'Planificación Anual',
          area,
          level: g.level,
          grade: g.grade,
          prompt: `Elabora la Programación Curricular Anual (PCA) completa alineada al CNEB y R.M. 587-2023-MINEDU para ${area} (${g.grade}), con organización en 4 bimestres / 8 unidades, matriz de competencias, estándares y enfoques transversales.`,
        },
        {
          label: `Evaluación Diagnóstica + Mapa de Calor — ${area} (${g.grade})`,
          icon: ClipboardCheck,
          badgeColor: '#9333EA',
          category: 'Evaluación Formativa',
          area,
          level: g.level,
          grade: g.grade,
          prompt: `Genera una Evaluación Diagnóstica completa para ${area} (${g.grade}) con tabla de especificaciones CNEB, prueba de 10 ítems, clave de respuestas y matriz de logros (AD, A, B, C).`,
        },
        {
          label: `Plan de Refuerzo Escolar (R.M. 587-2023) — ${area} (${g.grade})`,
          icon: CheckCircle2,
          badgeColor: '#EA580C',
          category: 'Inclusión DUA y Refuerzo',
          area,
          level: g.level,
          grade: g.grade,
          prompt: `Redacta un Plan de Refuerzo Escolar según la R.M. N° 587-2023-MINEDU para estudiantes en nivel C y B de ${area} (${g.grade}), con diagnóstico de brechas, metas, cronograma de sesiones de nivelación y seguimiento.`,
        },
        {
          label: `Informe Técnico-Pedagógico Bimestral UGEL — ${area} (${g.grade})`,
          icon: FolderOpen,
          badgeColor: '#1E3A8A',
          category: 'Gestión UGEL / Informes',
          area,
          level: g.level,
          grade: g.grade,
          prompt: `Redacta un Informe Técnico-Pedagógico Bimestral dirigido a Dirección y UGEL para ${area} (${g.grade}), con tabla estadística AD/A/B/C, logros, dificultades identificadas, conclusiones descriptivas SIAGIE y plan de mejora.`,
        }
      )
    }
  }

  // 3. Gestión Tutorial, Actas, Comunicados a Padres y Convivencia Escolar por grado (~42 plantillas)
  for (const g of MANAGEMENT_GRADES) {
    items.push(
      {
        label: `Conclusiones Descriptivas SIAGIE (AD, A, B, C) — ${g.grade}`,
        icon: Award,
        badgeColor: '#A855F7',
        category: 'Evaluación Formativa',
        area: 'Evaluación Formativa',
        level: g.level,
        grade: g.grade,
        prompt: `Elabora un banco completo de Conclusiones Descriptivas para el SIAGIE (R.V.M. 094-2020-MINEDU) en niveles AD, A, B y C con recomendaciones de mejora para ${g.grade}.`,
      },
      {
        label: `Registro Auxiliar de Evaluación Formativa — ${g.grade}`,
        icon: Grid,
        badgeColor: '#7E22CE',
        category: 'Evaluación Formativa',
        area: 'Evaluación Formativa',
        level: g.level,
        grade: g.grade,
        prompt: `Genera un Registro Auxiliar oficial de Evaluación Formativa (R.V.M. 094-2020-MINEDU) listo para Word y PDF con criterios observables, escala AD/A/B/C y conclusiones descriptivas para ${g.grade}.`,
      },
      {
        label: `Plan Educativo Personalizado (PEP - Ley 29973) — ${g.grade}`,
        icon: FileText,
        badgeColor: '#6D28D9',
        category: 'Inclusión DUA y Refuerzo',
        area: 'Inclusión DUA',
        level: g.level,
        grade: g.grade,
        prompt: `Elabora un Plan Educativo Personalizado (PEP) según D.S. 007-2021-MINEDU y R.V.M. 045-2022-MINEDU con ajustes razonables y apoyos pedagógicos (sin datos reales de menores) para un estudiante de ${g.grade}.`,
      },
      {
        label: `Acta de Reunión de Padres de Familia — ${g.grade}`,
        icon: FileText,
        badgeColor: '#0F766E',
        category: 'Familias y Tutoría',
        area: 'Tutoría y TOE',
        level: g.level,
        grade: g.grade,
        prompt: `Elabora un Acta formal de Reunión con Madres y Padres de Familia de ${g.grade} con agenda, informe académico y socioemocional, acuerdos compartidos y cuadro de firmas.`,
      },
      {
        label: `Comunicado para Familias por WhatsApp — ${g.grade}`,
        icon: Sparkles,
        badgeColor: '#10B981',
        category: 'Familias y Tutoría',
        area: 'Tutoría y TOE',
        level: g.level,
        grade: g.grade,
        prompt: `Redacta un comunicado claro y cordial para enviar por WhatsApp a los padres de familia de ${g.grade} informando sobre el propósito de aprendizaje semanal, materiales y apoyo en casa.`,
      },
      {
        label: `Protocolo de Convivencia y Prevención SíseVe — ${g.grade}`,
        icon: Award,
        badgeColor: '#BE123C',
        category: 'Familias y Tutoría',
        area: 'Tutoría y TOE',
        level: g.level,
        grade: g.grade,
        prompt: `Elabora una guía operativa y acta formativa alineada al D.S. 004-2018-MINEDU, Ley 30403 y protocolos SíseVe para promover la convivencia pacífica en ${g.grade}.`,
      }
    )
  }

  cachedFullCatalog = items
  return items
}
