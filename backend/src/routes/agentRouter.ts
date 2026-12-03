type AgentRoutingRule = {
  label: string;
  keywords: string[];
};

export const AGENT_ROUTING_RULES: Record<string, AgentRoutingRule> = {
  mateo: {
    label: 'Matemática',
    keywords: [
      'matematica', 'calculo', 'fracciones', 'ecuaciones', 'geometria', 'algebra',
      'trigonometria', 'estadistica', 'probabilidad', 'polya', 'resolucion de problemas',
      'cantidad', 'regularidad', 'equivalencia', 'cambio', 'forma movimiento',
      'datos e incertidumbre', 'numeros enteros', 'numeros racionales', 'multiplicacion',
      'division', 'tablero posicional', 'porcentajes', 'regla de tres', 'teorema de pitagoras',
      'funcion lineal', 'inecuaciones', 'areas y perimetros', 'cuerpos geometricos'
    ],
  },
  carmen: {
    label: 'Comunicación',
    keywords: [
      'comunicacion', 'comprension lectora', 'lectura', 'redaccion', 'texto argumentativo',
      'ensayo', 'narrativo', 'descriptivo', 'instructivo', 'cuento', 'poesia', 'oralidad',
      'expresion oral', 'debate', 'mesa redonda', 'ortografia', 'gramatica', 'conectores',
      'signos de puntuacion', 'coherencia y cohesion', 'subrayado', 'sumillado',
      'antes durante despues de la lectura', 'nivel literal', 'nivel inferencial', 'nivel critico',
      'produccion de textos', 'textualizacion', 'planificacion textual'
    ],
  },
  diego: {
    label: 'Ciencia y Tecnología',
    keywords: [
      'ciencia y tecnologia', 'cyt', 'indagacion cientifica', 'metodo cientifico',
      'hipotesis', 'variable dependiente', 'variable independiente', 'experimento',
      'laboratorio', 'biologia', 'quimica', 'fisica escolar', 'ecosistema', 'cadena alimenticia',
      'celula', 'fotosintesis', 'materia y energia', 'biodiversidad', 'tierra y universo',
      'solucion tecnologica', 'prototipo', 'filtro de agua', 'medio ambiente', 'reciclaje'
    ],
  },
  rosa: {
    label: 'Ciencias Sociales y DPCC',
    keywords: [
      'ciencias sociales', 'dpcc', 'historia del peru', 'historia universal', 'geografia',
      'ciudadania', 'democracia', 'derechos humanos', 'convivencia democratica', 'identidad',
      'autoestima', 'deliberacion', 'asuntos publicos', 'fuentes historicas', 'tiempo historico',
      'gestion del ambiente', 'gestion del riesgo de desastres', 'recursos economicos',
      'culturas preincas', 'imperio incaico', 'virreinato', 'republica', 'independencia del peru'
    ],
  },
  carlos: {
    label: 'Educación para el Trabajo (EPT)',
    keywords: [
      'ept', 'educacion para el trabajo', 'emprendimiento', 'design thinking', 'lean canvas',
      'business model canvas', 'modelo de negocio', 'prototipado', 'empatizar', 'definir',
      'idear', 'prototipar', 'evaluar', 'malla receptora', 'punto de vista', 'pov',
      'publico objetivo', 'estudio de mercado', 'presupuesto de negocio', 'costos y ventas',
      'marketing escolar', 'feria escolar', 'innovacion'
    ],
  },
  lucia: {
    label: 'Primaria Integral',
    keywords: [
      'primaria', 'primaria integral', 'primer grado', 'segundo grado', 'tercer grado',
      'cuarto grado', 'quinto grado', 'sexto grado', 'lectoescritura', 'alfabetizacion inicial',
      'conciencia fonologica', 'letras moviles', 'metodo ludico', 'juegos pedagogicos',
      'material concreto', 'base diez', 'regletas de cuisenaire', 'multigrado', 'unidocente',
      'polidocente', 'canciones educativas', 'grafomotricidad', 'aprendo en casa primaria'
    ],
  },
  patricia: {
    label: 'Evaluación Formativa',
    keywords: [
      'evaluacion formativa', 'rvm 094', 'rvm 094-2020', 'criterios de evaluacion',
      'rubrica', 'rubrica analitica', 'rubrica holistica', 'lista de cotejo', 'guia de observacion',
      'escala de valoracion', 'registro auxiliar',
      'escalera de wilson', 'retroalimentacion', 'retroalimentacion reflexiva',
      'retroalimentacion por descubrimiento', 'evidencia de aprendizaje', 'instrumento de evaluacion',
      'nivel de logro', 'logro destacado ad', 'logro esperado a', 'en proceso b', 'en inicio c',
      'estandar de aprendizaje', 'desempeno precisado'
    ],
  },
  andres: {
    label: 'Tutoría y Orientación Educativa (TOE)',
    keywords: [
      'tutoria', 'toe', 'orientacion educativa', 'socioemocional', 'habilidades socioemocionales',
      'bullying', 'acoso escolar', 'convivencia escolar', 'empatia', 'resolucion de conflictos',
      'asertividad', 'autoestima escolar', 'proyecto de vida', 'orientacion vocacional',
      'toma de decisiones', 'prevencion del consumo', 'dinamica grupal', 'tutoria individual',
      'tutoria grupal', 'acuerdos de convivencia'
    ],
  },
};

const AGENT_NAMES: Record<string, string> = {
  mateo: 'Prof. Mateo',
  carmen: 'Prof. Carmen',
  diego: 'Prof. Diego',
  rosa: 'Prof. Rosa',
  carlos: 'Prof. Carlos',
  lucia: 'Prof. Lucía',
  patricia: 'Asesora Patricia',
  andres: 'Prof. Andrés',
};

const AGENT_ID_ALIASES: Record<string, string> = {
  mateo: 'mateo',
  mateo_matematica: 'mateo',
  matematica: 'mateo',
  carmen: 'carmen',
  carmen_comunicacion: 'carmen',
  comunicacion: 'carmen',
  diego: 'diego',
  diego_cyt: 'diego',
  ciencia_tecnologia: 'diego',
  ciencia: 'diego',
  cyt: 'diego',
  rosa: 'rosa',
  rosa_sociales: 'rosa',
  ciencias_sociales: 'rosa',
  sociales: 'rosa',
  ccss: 'rosa',
  hugo: 'hugo',
  hugo_dpcc: 'hugo',
  dpcc: 'hugo',
  desarrollo_personal: 'hugo',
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
  toe: 'andres',
};

const EXPLICIT_BRANCH_TRIGGERS: Array<{
  agentId: string;
  label: string;
  name: string;
  triggers: string[];
}> = [
  {
    agentId: 'mateo',
    label: 'Matemática',
    name: 'Prof. Mateo',
    triggers: [
      'sesion de matematica', 'clase de matematica', 'problema matematico',
      'calculo matematico', 'fracciones', 'ecuaciones', 'geometria', 'algebra',
    ],
  },
  {
    agentId: 'carmen',
    label: 'Comunicación',
    name: 'Prof. Carmen',
    triggers: [
      'sesion de comunicacion', 'comprension lectora', 'redaccion de textos',
      'analisis de texto', 'ensayo escolar', 'expresion oral', 'ortografia',
    ],
  },
  {
    agentId: 'diego',
    label: 'Ciencia y Tecnología',
    name: 'Prof. Diego',
    triggers: [
      'sesion de ciencia', 'indagacion cientifica', 'experimento escolar',
      'metodo cientifico', 'ecosistemas', 'solucion tecnologica',
    ],
  },
  {
    agentId: 'rosa',
    label: 'Ciencias Sociales y DPCC',
    name: 'Prof. Rosa',
    triggers: [
      'sesion de ciencias sociales', 'clase de historia', 'sesion de dpcc',
      'ciudadania escolar', 'deliberacion', 'geografia del peru',
    ],
  },
  {
    agentId: 'carlos',
    label: 'Educación para el Trabajo (EPT)',
    name: 'Prof. Carlos',
    triggers: [
      'sesion de ept', 'proyecto de emprendimiento', 'design thinking',
      'lean canvas', 'modelo de negocio escolar',
    ],
  },
  {
    agentId: 'lucia',
    label: 'Primaria Integral',
    name: 'Prof. Lucía',
    triggers: [
      'sesion de primaria', 'clase de primer grado', 'segundo grado primaria',
      'lectoescritura inicial', 'letras moviles', 'material concreto', 'multigrado',
    ],
  },
  {
    agentId: 'patricia',
    label: 'Evaluación Formativa',
    name: 'Asesora Patricia',
    triggers: [
      'rubrica de evaluacion', 'evaluacion formativa', 'rvm 094', 'lista de cotejo',
      'criterios de evaluacion', 'escalera de wilson', 'retroalimentacion',
    ],
  },
  {
    agentId: 'andres',
    label: 'Tutoría (TOE)',
    name: 'Prof. Andrés',
    triggers: [
      'sesion de tutoria', 'convivencia escolar', 'prevencion del bullying',
      'habilidades socioemocionales', 'proyecto de vida', 'orientacion vocacional',
    ],
  },
];

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreTopic(input: string, keywords: string[]): { score: number; hits: string[] } {
  const hits: string[] = [];
  const paddedInput = ` ${input} `;

  for (const keyword of keywords) {
    const normalizedKeyword = normalize(keyword);
    if (!normalizedKeyword) continue;

    let matched = false;
    if (normalizedKeyword.length <= 4) {
      const regex = new RegExp(`(?:^|\\s)${normalizedKeyword}(?:\\s|$)`, 'i');
      matched = regex.test(input);
    } else {
      matched = paddedInput.includes(` ${normalizedKeyword} `) || input.includes(normalizedKeyword);
    }

    if (matched) {
      const weight = normalizedKeyword.includes(' ') ? 2 : 1;
      for (let i = 0; i < weight; i++) hits.push(keyword);
    }
  }

  return { score: hits.length, hits: Array.from(new Set(hits)) };
}

export type AgentTransferSuggestion = {
  agentId: string;
  agentLabel: string;
  agentName: string;
  matchedKeywords: string[];
};

export function suggestAgentTransfer(
  currentAgentId: string,
  userText: string
): AgentTransferSuggestion | null {
  const canonicalCurrentId = AGENT_ID_ALIASES[currentAgentId.toLowerCase()] || currentAgentId.toLowerCase();
  const normalizedInput = normalize(userText);
  if (!normalizedInput || normalizedInput.length < 5) return null;

  // Si el docente adjunta un archivo, solicita Simulacro MINEDU o pide revisar su sesión/unidad propia, no transferir
  const isDocumentOrDraftReview =
    normalizedInput.includes('revisa mi') ||
    normalizedInput.includes('revisar mi') ||
    normalizedInput.includes('corrige mi') ||
    normalizedInput.includes('mi sesion') ||
    normalizedInput.includes('esta sesion') ||
    normalizedInput.includes('mi unidad') ||
    normalizedInput.includes('mi rubrica') ||
    normalizedInput.includes('simulacro minedu') ||
    normalizedInput.includes('ascenso de escala') ||
    normalizedInput.includes('nombramiento docente') ||
    normalizedInput.includes('pupiletras') ||
    userText.includes('--- CONTENIDO EXTRAÍDO DEL DOCUMENTO ---');

  if (isDocumentOrDraftReview) {
    return null;
  }

  // 1. Chequeo del especialista actual
  const currentRule = AGENT_ROUTING_RULES[canonicalCurrentId];
  const currentCheck = currentRule ? scoreTopic(normalizedInput, currentRule.keywords) : { score: 0, hits: [] };
  if (currentCheck.score >= 1) {
    return null;
  }

  // 2. Transferencia explícita
  for (const item of EXPLICIT_BRANCH_TRIGGERS) {
    if (item.agentId !== canonicalCurrentId) {
      for (const phrase of item.triggers) {
        const normPhrase = normalize(phrase);
        if (normPhrase && normalizedInput.includes(normPhrase)) {
          return {
            agentId: item.agentId,
            agentLabel: item.label,
            agentName: item.name,
            matchedKeywords: [phrase],
          };
        }
      }
    }
  }

  // 3. Ranking de compatibilidad
  const ranking = Object.entries(AGENT_ROUTING_RULES)
    .map(([agentId, rule]) => {
      const { score, hits } = scoreTopic(normalizedInput, rule.keywords);
      return {
        agentId,
        label: rule.label,
        score,
        hits,
      };
    })
    .sort((a, b) => b.score - a.score);

  const best = ranking[0];
  if (!best || best.score < 2 || best.agentId === canonicalCurrentId) return null;

  return {
    agentId: best.agentId,
    agentLabel: best.label,
    agentName: AGENT_NAMES[best.agentId] || best.label,
    matchedKeywords: best.hits.slice(0, 3),
  };
}
