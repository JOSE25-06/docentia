import { PEDAGOGICAL_SKILLS, normalizeSkillId, getSkill } from './agents'
import type { PedagogicalSkill } from '@/types'

export interface SkillDetectionResult {
  skill: PedagogicalSkill
  confidence: 'high' | 'medium'
  reason: string
  matchedTerm: string
}

interface SkillPattern {
  id: string
  name: string
  shortReason: string
  // Términos determinantes de especialidad (peso máximo: 6 puntos, certeza inmediata)
  coreKeywords?: string[]
  // Frases compuestas con mayor peso (score: 5)
  phrases: string[]
  // Palabras clave individuales con peso moderado (score: 2)
  keywords: string[]
}

const SKILL_PATTERNS: SkillPattern[] = [
  {
    id: 'comunicacion',
    name: 'Comunicación',
    shortReason: 'comprensión lectora, textos y gramática',
    coreKeywords: [
      'comunicacion',
      'comunicación',
      'lenguaje',
      'plan lector',
      'comprension lectora',
      'comprensión lectora',
      'lectura',
      'redaccion',
      'redacción',
    ],
    phrases: [
      'comprension lectora',
      'comprensión lectora',
      'produccion de textos',
      'producción de textos',
      'expresion oral',
      'expresión oral',
      'texto argumentativo',
      'texto narrativo',
      'texto expositivo',
      'texto instructivo',
      'texto descriptivo',
      'texto discontinuo',
      'plan lector',
      'tres momentos de lectura',
      'antes de la lectura',
      'durante la lectura',
      'despues de la lectura',
      'después de la lectura',
      'conectores logicos',
      'conectores lógicos',
      'sinonimos y antonimos',
      'sinónimos y antónimos',
      'sujeto y predicado',
      'signos de puntuacion',
      'signos de puntuación',
      'nivel literal',
      'nivel inferencial',
      'nivel critico',
      'nivel crítico',
    ],
    keywords: [
      'lectura',
      'redaccion',
      'redacción',
      'cuento',
      'fabula',
      'fábula',
      'leyenda',
      'poema',
      'poesia',
      'poesía',
      'verso',
      'estrofa',
      'oracion',
      'oración',
      'sustantivo',
      'sustantivos',
      'adjetivo',
      'adjetivos',
      'verbo',
      'verbos',
      'adverbio',
      'adverbios',
      'pronombre',
      'pronombres',
      'ortografia',
      'ortografía',
      'tildacion',
      'tildación',
      'diptongo',
      'hiato',
      'afiche',
      'infografia',
      'infografía',
      'ensayo',
      'paronimo',
      'parónimo',
      'metafora',
      'metáfora',
      'rimas',
      'literatura',
      'declamacion',
      'declamación',
    ],
  },
  {
    id: 'matematica',
    name: 'Matemática',
    shortReason: 'cálculo, álgebra, geometría y resolución de problemas',
    coreKeywords: [
      'matematica',
      'matemática',
      'matematicas',
      'matemáticas',
      'matematic',
      'amatematic',
      'mate',
      'aritmetica',
      'aritmética',
      'algebra',
      'álgebra',
      'geometria',
      'geometría',
      'trigonometria',
      'trigonometría',
      'calculo',
      'cálculo',
    ],
    phrases: [
      'ejercicios de matematica',
      'ejercicios de matematicas',
      'ejercicios de mate',
      'ejercicios para matematica',
      'ejercicios par amatematic',
      'para matematica',
      'para matematicas',
      'para mate',
      'sesion de matematica',
      'sesión de matemática',
      'sesion de mate',
      'problemas de matematica',
      'problemas de matemáticas',
      'ficha de matematica',
      'ficha de matemáticas',
      'resolucion de problemas',
      'resolución de problemas',
      'metodo de polya',
      'método de pólya',
      'regla de tres',
      'operaciones combinadas',
      'calculo mental',
      'cálculo mental',
      'numeros enteros',
      'números enteros',
      'numeros naturales',
      'números naturales',
      'fracciones equivalentes',
      'fracciones homogeneas',
      'fracciones heterogeneas',
      'ecuaciones lineales',
      'ecuaciones cuadraticas',
      'ecuaciones cuadráticas',
      'teorema de pitagoras',
      'teorema de pitágoras',
      'tablas de frecuencias',
      'grafico de barras',
      'gráfico de barras',
      'sistema de ecuaciones',
      'productos notables',
      'regletas de cuisenaire',
      'resuelve problemas de cantidad',
      'resuelve problemas de regularidad',
      'resuelve problemas de forma',
    ],
    keywords: [
      'matematica',
      'matemática',
      'fraccion',
      'fracción',
      'fracciones',
      'algebra',
      'álgebra',
      'geometria',
      'geometría',
      'estadistica',
      'estadística',
      'probabilidad',
      'ecuacion',
      'ecuación',
      'ecuaciones',
      'polinomio',
      'factorizacion',
      'factorización',
      'perimetro',
      'perímetro',
      'poligono',
      'polígono',
      'triangulo',
      'triángulo',
      'angulo',
      'ángulo',
      'angulos',
      'multiplicacion',
      'multiplicación',
      'division',
      'división',
      'porcentaje',
      'porcentajes',
      'desviacion',
      'desviación',
      'hipotenusa',
      'cateto',
      'aritmética',
      'trigonometría',
      'logaritmos',
      'matrices',
    ],
  },
  {
    id: 'ciencia_tecnologia',
    name: 'Ciencia y Tecnología',
    shortReason: 'indagación científica, experimentos y biología/química',
    phrases: [
      'indagacion cientifica',
      'indagación científica',
      'pregunta investigable',
      'solucion tecnologica',
      'solución tecnológica',
      'seres vivos',
      'cadena alimenticia',
      'metodo cientifico',
      'método científico',
      'tabla periodica',
      'tabla periódica',
      'cambios fisicos',
      'cambios físicos',
      'cambios quimicos',
      'cambios químicos',
      'sistema digestivo',
      'sistema respiratorio',
      'sistema circulatorio',
      'sistema nervioso',
      'sistema inmunologico',
      'aparato reproductor',
      'célula animal',
      'célula vegetal',
      'explica el mundo fisico',
    ],
    keywords: [
      'fotosintesis',
      'fotosíntesis',
      'celula',
      'célula',
      'celulas',
      'células',
      'organelo',
      'organelos',
      'cloroplasto',
      'mitocondria',
      'ecosistema',
      'ecosistemas',
      'biodiversidad',
      'atomo',
      'átomo',
      'molecula',
      'molécula',
      'gravedad',
      'magnetismo',
      'electricidad',
      'invertebrados',
      'vertebrados',
      'oxigeno',
      'oxígeno',
      'microorganismos',
      'bacterias',
      'virus',
      'biologia',
      'biología',
      'quimica',
      'química',
      'fisica',
      'física',
      'experimento',
      'laboratorio',
      'microscopio',
    ],
  },
  {
    id: 'ciencias_sociales',
    name: 'Ciencias Sociales',
    shortReason: 'historia, geografía, economía y análisis de fuentes',
    coreKeywords: [
      'ciencias sociales',
      'sociales',
      'ccss',
      'historia',
      'geografia',
      'geografía',
      'economia',
      'economía',
      'tahuantinsuyo',
      'virreinato',
    ],
    phrases: [
      'ciencias sociales',
      'para ciencias sociales',
      'de ciencias sociales',
      'en ciencias sociales',
      'cultura chavin',
      'cultura chavín',
      'cultura paracas',
      'cultura moche',
      'cultura nazca',
      'cultura tiahuanaco',
      'imperio incaico',
      'tahuantinsuyo',
      'reformas borbonicas',
      'reformas borbónicas',
      'independencia del peru',
      'independencia del perú',
      'guerra del pacifico',
      'guerra del pacífico',
      'revolucion francesa',
      'revolución francesa',
      'revolucion industrial',
      'revolución industrial',
      'gestion del riesgo',
      'gestión del riesgo',
      'construye interpretaciones historicas',
      'espacio y ambiente',
      'recursos economicos',
    ],
    keywords: [
      'virreinato',
      'conquista',
      'republica',
      'república',
      'chavin',
      'chavín',
      'paracas',
      'nazca',
      'moche',
      'incas',
      'virrey',
      'huaico',
      'huaicos',
      'sismo',
      'terremoto',
      'desastres',
      'tributos',
      'sunat',
      'geografia',
      'geografía',
      'cordillera',
      'continente',
      'poblacion',
      'población',
      'cartografia',
      'cartografía',
      'inflacion',
      'inflación',
    ],
  },
  {
    id: 'dpcc',
    name: 'DPCC (Desarrollo Personal)',
    shortReason: 'identidad, dilemas éticos, ciudadanía y convivencia',
    coreKeywords: [
      'dpcc',
      'desarrollo personal',
      'ciudadania',
      'ciudadanía',
      'civica',
      'cívica',
      'autoestima',
      'dilema moral',
      'dilema etico',
      'dilema ético',
    ],
    phrases: [
      'desarrollo personal',
      'ciudadania y civica',
      'ciudadanía y cívica',
      'para dpcc',
      'de dpcc',
      'en dpcc',
      'dilema etico',
      'dilema ético',
      'dilema moral',
      'convivencia democratica',
      'convivencia democrática',
      'asuntos publicos',
      'asuntos públicos',
      'derechos humanos',
      'constitucion politica',
      'constitución política',
      'construye su identidad',
      'convive y participa',
      'acuerdos de convivencia',
      'resolucion de conflictos',
      'resolución de conflictos',
      'sexualidad responsable',
      'proyecto de vida',
    ],
    keywords: [
      'dpcc',
      'autoestima',
      'identidad',
      'empatia',
      'empatía',
      'asertividad',
      'democracia',
      'ciudadania',
      'ciudadanía',
      'civica',
      'cívica',
      'emociones',
      'valores',
      'etico',
      'ético',
      'moral',
      'bullying',
      'acoso',
      'sexualidad',
      'derechos',
      'deberes',
      'ciudadano',
      'ciudadana',
    ],
  },
  {
    id: 'ept',
    name: 'Educación para el Trabajo (EPT)',
    shortReason: 'Design Thinking, Lean Canvas y emprendimiento',
    phrases: [
      'design thinking',
      'lean canvas',
      'educacion para el trabajo',
      'educación para el trabajo',
      'propuesta de valor',
      'plan de negocio',
      'estudio de mercado',
      'publico objetivo',
      'público objetivo',
      'mapa de empatia',
      'mapa de empatía',
      'tecnica scamper',
      'técnica scamper',
      'fase empatizar',
      'fase prototipar',
      'fase idear',
      'producto minimo viable',
      'producto mínimo viable',
    ],
    keywords: [
      'emprendimiento',
      'emprendedor',
      'prototipo',
      'prototipado',
      'scamper',
      'negocio',
      'clientes',
      'mockup',
      'canales',
      'costos',
    ],
  },
  {
    id: 'tutoria',
    name: 'Tutoría y Convivencia',
    shortReason: 'orientación socioemocional, empatía y prevención',
    phrases: [
      'orientacion educativa',
      'orientación educativa',
      'tutoria y orientacion',
      'tutoría y orientación',
      'habilidades socioemocionales',
      'regulacion emocional',
      'regulación emocional',
      'prevencion del bullying',
      'prevención del bullying',
      'acoso escolar',
      'violencia escolar',
      'proyecto de vida',
      'normas de convivencia',
      'acuerdos de convivencia',
      'convivencia escolar',
    ],
    keywords: [
      'tutoria',
      'tutoría',
      'bullying',
      'ciberacoso',
      'empatia',
      'empatía',
      'asertividad',
      'socioemocional',
      'emociones',
      'vocacional',
    ],
  },
  {
    id: 'evaluacion',
    name: 'Evaluación Formativa',
    shortReason: 'rúbricas analíticas, RVM 094 y listas de cotejo',
    phrases: [
      'rvm 094',
      'rvm 094-2020',
      'evaluacion formativa',
      'evaluación formativa',
      'rubrica analitica',
      'rúbrica analítica',
      'rubrica holistica',
      'rúbrica holística',
      'lista de cotejo',
      'escalera de wilson',
      'criterios de evaluacion',
      'criterios de evaluación',
      'retroalimentacion reflexiva',
      'retroalimentación reflexiva',
      'conclusiones descriptivas',
      'sistema siagie',
      'niveles de logro',
    ],
    keywords: [
      'rubrica',
      'rúbrica',
      'cotejo',
      'siagie',
      'retroalimentacion',
      'retroalimentación',
      'evidencias',
    ],
  },
  {
    id: 'primaria',
    name: 'Primaria Integral',
    shortReason: 'lectoescritura inicial y metodologías de primaria',
    phrases: [
      'lectoescritura inicial',
      'letras moviles',
      'letras móviles',
      'conciencia fonologica',
      'conciencia fonológica',
      'metodo silabico',
      'método silábico',
      'tablero posicional',
      'descomposicion aditiva',
      'descomposición aditiva',
    ],
    keywords: [
      'grafomotricidad',
      'trazos',
      'silabas',
      'sílabas',
      'abecedario',
      'fonemas',
      'inicial',
    ],
  },
]

function cleanSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Quita acentos para matching robusto
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Detecta si el texto ingresado por el docente corresponde a un área curricular distinta a la actual.
 * Retorna la sugerencia con el skill correspondiente, o null si pertenece al área activa o no hay suficiente certeza.
 */
export function detectSuggestedSkill(
  prompt: string,
  currentSkillId: string
): SkillDetectionResult | null {
  if (!prompt || typeof prompt !== 'string') return null

  const trimmed = prompt.trim()
  // No evaluar textos triviales o muy cortos
  if (trimmed.length < 8) return null

  const cleaned = cleanSearchText(trimmed)
  const words = cleaned.split(' ').filter(Boolean)
  if (words.length < 2) return null

  const normalizedCurrent = normalizeSkillId(currentSkillId)

  let bestMatch: {
    pattern: SkillPattern
    score: number
    matchedTerm: string
  } | null = null

  for (const pattern of SKILL_PATTERNS) {
    let score = 0
    let matchedTerm = ''

    // 0. Evaluar palabras clave determinantes de área (peso máximo: 6 puntos, certeza inmediata)
    if (pattern.coreKeywords && pattern.coreKeywords.length > 0) {
      for (const core of pattern.coreKeywords) {
        const cleanCore = cleanSearchText(core)
        const coreRegex = new RegExp(`\\b${cleanCore}\\b`, 'i')
        if (coreRegex.test(cleaned) || cleaned.includes(` ${cleanCore}`) || cleaned.startsWith(cleanCore)) {
          score += 6
          if (!matchedTerm) matchedTerm = core
          break
        }
      }
    }

    // 1. Evaluar frases compuestas (peso alto: 5 puntos)
    for (const phrase of pattern.phrases) {
      const cleanPhrase = cleanSearchText(phrase)
      if (cleaned.includes(cleanPhrase)) {
        score += 5
        if (!matchedTerm) matchedTerm = phrase
      }
    }

    // 2. Evaluar palabras clave con límite de palabras (peso: 2 puntos)
    for (const keyword of pattern.keywords) {
      const cleanKw = cleanSearchText(keyword)
      // Comprobar coincidencia de palabra completa
      const kwRegex = new RegExp(`\\b${cleanKw}\\b`, 'i')
      if (kwRegex.test(cleaned)) {
        score += 2
        if (!matchedTerm) matchedTerm = keyword
      }
    }

    if (score > 0) {
      if (!bestMatch || score > bestMatch.score) {
        bestMatch = { pattern, score, matchedTerm }
      }
    }
  }

  // Si no hay coincidencias con puntuación suficiente (umbral de certeza >= 3)
  if (!bestMatch || bestMatch.score < 3) return null

  // Si la coincidencia es el área que el docente YA tiene activa, no molestar
  if (bestMatch.pattern.id === normalizedCurrent) return null

  const skill = getSkill(bestMatch.pattern.id)

  return {
    skill,
    confidence: bestMatch.score >= 5 ? 'high' : 'medium',
    reason: bestMatch.pattern.shortReason,
    matchedTerm: bestMatch.matchedTerm,
  }
}

