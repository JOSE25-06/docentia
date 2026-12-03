import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// Voces neuronales HD de Microsoft Edge (100% Gratuitas, sin API Key y máxima calidad en español)
const VOICE_FEMALE_PE = process.env.EDGE_VOICE_CARMEN || process.env.EDGE_VOICE_VALENTINA || 'es-PE-CamilaNeural';
const VOICE_FEMALE_MX = process.env.EDGE_VOICE_LUCIA || process.env.EDGE_VOICE_CAMILA || 'es-MX-DaliaNeural';
const VOICE_FEMALE_CO = process.env.EDGE_VOICE_ROSA || process.env.EDGE_VOICE_FERNANDA || 'es-CO-SalomeNeural';
const VOICE_FEMALE_ES = process.env.EDGE_VOICE_PATRICIA || process.env.EDGE_VOICE_ADRIANA || 'es-ES-ElviraNeural';

const VOICE_MALE_PE = process.env.EDGE_VOICE_MATEO || process.env.EDGE_VOICE_SEBASTIAN || 'es-PE-AlexNeural';
const VOICE_MALE_MX = process.env.EDGE_VOICE_DIEGO || 'es-MX-JorgeNeural';
const VOICE_MALE_CO = process.env.EDGE_VOICE_CARLOS || process.env.EDGE_VOICE_RODRIGO || 'es-CO-GonzaloNeural';
const VOICE_MALE_ES = process.env.EDGE_VOICE_ANDRES || process.env.EDGE_VOICE_MARCO || 'es-ES-AlvaroNeural';

const EDGE_VOICE_IDS: Record<string, string> = {
  // Mujeres (SKULL CNEB)
  carmen: VOICE_FEMALE_PE,
  carmen_comunicacion: VOICE_FEMALE_PE,
  comunicacion: VOICE_FEMALE_PE,
  rosa: VOICE_FEMALE_CO,
  rosa_sociales: VOICE_FEMALE_CO,
  ciencias_sociales: VOICE_FEMALE_CO,
  sociales: VOICE_FEMALE_CO,
  lucia: VOICE_FEMALE_MX,
  lucia_primaria: VOICE_FEMALE_MX,
  primaria: VOICE_FEMALE_MX,
  primaria_integral: VOICE_FEMALE_MX,
  patricia: VOICE_FEMALE_ES,
  patricia_evaluacion: VOICE_FEMALE_ES,
  evaluacion: VOICE_FEMALE_ES,
  evaluacion_formativa: VOICE_FEMALE_ES,
  // Legacy
  valentina: VOICE_FEMALE_PE,
  camila: VOICE_FEMALE_MX,
  fernanda: VOICE_FEMALE_CO,
  adriana: VOICE_FEMALE_ES,

  // Hombres (SKULL CNEB)
  mateo: VOICE_MALE_PE,
  mateo_matematica: VOICE_MALE_PE,
  matematica: VOICE_MALE_PE,
  diego: VOICE_MALE_MX,
  diego_cyt: VOICE_MALE_MX,
  ciencia_tecnologia: VOICE_MALE_MX,
  cyt: VOICE_MALE_MX,
  carlos: VOICE_MALE_CO,
  carlos_ept: VOICE_MALE_CO,
  ept: VOICE_MALE_CO,
  andres: VOICE_MALE_ES,
  andres_tutoria: VOICE_MALE_ES,
  tutoria: VOICE_MALE_ES,
  hugo: VOICE_MALE_PE,
  hugo_dpcc: VOICE_MALE_PE,
  dpcc: VOICE_MALE_PE,
  desarrollo_personal: VOICE_MALE_PE,
  // Legacy
  sebastian: VOICE_MALE_PE,
  rodrigo: VOICE_MALE_CO,
  marco: VOICE_MALE_ES,
};

// ElevenLabs Voice IDs (para cuando se active API Key de pago)
const DEFAULT_FEMALE_VOICE = process.env.ELEVENLABS_VOICE_FEMALE || 'p18tR9wFA5Ng9WhfWI0o';
const DEFAULT_MALE_VOICE = process.env.ELEVENLABS_VOICE_MALE || '6HCwgZXWcrhF6ZoTZJkf';

const ELEVENLABS_VOICE_IDS: Record<string, string> = {
  carmen: process.env.ELEVENLABS_VOICE_CARMEN || DEFAULT_FEMALE_VOICE,
  comunicacion: process.env.ELEVENLABS_VOICE_CARMEN || DEFAULT_FEMALE_VOICE,
  rosa: process.env.ELEVENLABS_VOICE_ROSA || DEFAULT_FEMALE_VOICE,
  ciencias_sociales: process.env.ELEVENLABS_VOICE_ROSA || DEFAULT_FEMALE_VOICE,
  sociales: process.env.ELEVENLABS_VOICE_ROSA || DEFAULT_FEMALE_VOICE,
  dpcc: process.env.ELEVENLABS_VOICE_ROSA || DEFAULT_FEMALE_VOICE,
  lucia: process.env.ELEVENLABS_VOICE_LUCIA || DEFAULT_FEMALE_VOICE,
  primaria: process.env.ELEVENLABS_VOICE_LUCIA || DEFAULT_FEMALE_VOICE,
  patricia: process.env.ELEVENLABS_VOICE_PATRICIA || DEFAULT_FEMALE_VOICE,
  evaluacion: process.env.ELEVENLABS_VOICE_PATRICIA || DEFAULT_FEMALE_VOICE,
  mateo: process.env.ELEVENLABS_VOICE_MATEO || DEFAULT_MALE_VOICE,
  matematica: process.env.ELEVENLABS_VOICE_MATEO || DEFAULT_MALE_VOICE,
  diego: process.env.ELEVENLABS_VOICE_DIEGO || DEFAULT_MALE_VOICE,
  ciencia_tecnologia: process.env.ELEVENLABS_VOICE_DIEGO || DEFAULT_MALE_VOICE,
  cyt: process.env.ELEVENLABS_VOICE_DIEGO || DEFAULT_MALE_VOICE,
  carlos: process.env.ELEVENLABS_VOICE_CARLOS || DEFAULT_MALE_VOICE,
  ept: process.env.ELEVENLABS_VOICE_CARLOS || DEFAULT_MALE_VOICE,
  andres: process.env.ELEVENLABS_VOICE_ANDRES || DEFAULT_MALE_VOICE,
  tutoria: process.env.ELEVENLABS_VOICE_ANDRES || DEFAULT_MALE_VOICE,
  valentina: process.env.ELEVENLABS_VOICE_VALENTINA || DEFAULT_FEMALE_VOICE,
  camila: process.env.ELEVENLABS_VOICE_CAMILA || DEFAULT_FEMALE_VOICE,
  fernanda: process.env.ELEVENLABS_VOICE_FERNANDA || DEFAULT_FEMALE_VOICE,
  adriana: process.env.ELEVENLABS_VOICE_ADRIANA || DEFAULT_FEMALE_VOICE,
  sebastian: process.env.ELEVENLABS_VOICE_SEBASTIAN || DEFAULT_MALE_VOICE,
  rodrigo: process.env.ELEVENLABS_VOICE_RODRIGO || DEFAULT_MALE_VOICE,
  marco: process.env.ELEVENLABS_VOICE_MARCO || DEFAULT_MALE_VOICE,
};

/**
 * Procesa y enriquece el texto para que el motor neuronal de voz aplique
 * la entonación correcta (preguntas, pausas, comas, puntos y siglas legales).
 */
function enrichTextForSpeech(text: string): string {
  let t = text;

  // 1. Quitar bloques de código o enlaces markdown pero conservando su texto descriptivo
  t = t.replace(/```[\s\S]*?```/g, '');
  t = t.replace(/`([^`]+)`/g, '$1');
  t = t.replace(/\[(.*?)\]\((.*?)\)/g, '$1');

  // 2. Encabezados markdown (# Titulo) -> Convertir en oraciones con punto y pausa
  t = t.replace(/^#{1,6}\s*(.*?)$/gm, '$1. ');

  // 3. Viñetas y listas -> Agregar pausa y numeración hablada para que no se lean de corrido
  t = t.replace(/^\s*[\*\-\•]\s+/gm, '. ');
  t = t.replace(/^\s*(\d+)[\.\)]\s+/gm, '. Punto $1: ');

  // 4. Pronunciación de abreviaturas pedagógicas e institucionales de Perú (MINEDU / CNEB)
  t = t.replace(/\bArt\.\s*(\d+)/gi, 'Artículo $1');
  t = t.replace(/\bArts\.\s*(\d+)/gi, 'Artículos $1');
  t = t.replace(/\binc\.\s*([a-z0-9]+)/gi, 'inciso $1');
  t = t.replace(/\b(D\.L\.|DL)\s*(\d+)/gi, 'Decreto Legislativo $2');
  t = t.replace(/\b(D\.S\.|DS)\s*(\d+)/gi, 'Decreto Supremo $2');
  t = t.replace(/\b(R\.V\.M\.|RVM)\s*(?:N°|Nro\.?|Nº)?\s*(\d+[-\d]*)/gi, 'Resolución Viceministerial $2');
  t = t.replace(/\b(R\.M\.|RM)\s*(\d+)/gi, 'Resolución Ministerial $2');
  t = t.replace(/\bN°\s*(\d+)/gi, 'número $1');
  t = t.replace(/\bNro\.\s*(\d+)/gi, 'número $1');
  t = t.replace(/\bProf\.\s+/gi, 'Profesor ');
  t = t.replace(/\bProfa\.\s+/gi, 'Profesora ');
  t = t.replace(/\bDr\.\s+/gi, 'Doctor ');
  t = t.replace(/\bDra\.\s+/gi, 'Doctora ');
  t = t.replace(/\bej\.\s+/gi, 'por ejemplo, ');
  t = t.replace(/\bvs\.?\s+/gi, 'versus ');
  t = t.replace(/\bpág\.\s*(\d+)/gi, 'página $1');
  t = t.replace(/\bpágs\.\s*(\d+)/gi, 'páginas $1');
  t = t.replace(/\bI\.E\.E\.\b/g, 'Institución Educativa Emblemática');
  t = t.replace(/\bI\.E\.\b/g, 'Institución Educativa');
  t = t.replace(/\bII\.EE\.\b/g, 'Instituciones Educativas');

  // Expansión fonética de siglas pedagógicas y normativas del sistema educativo peruano
  t = t.replace(/\bS\/\.?\s*(\d+(?:,\d+)*(?:\.\d+)?)/gi, '$1 soles');
  t = t.replace(/\bUIT\b/g, 'U-I-T');
  t = t.replace(/\bCNEB\b/g, 'Currículo Nacional de la Educación Básica');
  t = t.replace(/\bMINEDU\b/g, 'Minedu');
  t = t.replace(/\bUGEL\b/g, 'Ugel');
  t = t.replace(/\bDRE\b/g, 'Dirección Regional de Educación');
  t = t.replace(/\bMBDD\b/g, 'Marco de Buen Desempeño Docente');
  t = t.replace(/\bDUA\b/g, 'Diseño Universal para el Aprendizaje');
  t = t.replace(/\bEPT\b/g, 'Educación para el Trabajo');
  t = t.replace(/\bDPCC\b/g, 'Desarrollo Personal, Ciudadanía y Cívica');
  t = t.replace(/\bCC\.?\s*SS\.?\b/gi, 'Ciencias Sociales');
  t = t.replace(/\bCyT\b/g, 'Ciencia y Tecnología');
  t = t.replace(/\bTOE\b/g, 'Tutoría y Orientación Educativa');
  t = t.replace(/\bEBR\b/g, 'Educación Básica Regular');
  t = t.replace(/\bEIB\b/g, 'Educación Intercultural Bilingüe');
  t = t.replace(/\bJEC\b/g, 'Jornada Escolar Completa');
  t = t.replace(/\bMSE\b/g, 'Modelo de Servicio Educativo');
  t = t.replace(/\bSIAGIE\b/g, 'Siagie');
  t = t.replace(/\bNEE\b/g, 'necesidades educativas especiales');
  t = t.replace(/\bPEI\b/g, 'Proyecto Educativo Institucional');
  t = t.replace(/\bPAT\b/g, 'Plan Anual de Trabajo');
  t = t.replace(/\bPCI\b/g, 'Proyecto Curricular Institucional');
  t = t.replace(/\bS[ií]seVe\b/gi, 'SíseVe');

  // 5. Garantizar signos de interrogación en español para que module la curva de pregunta
  // Si hay una pregunta cerrada con '?' sin '¿' al inicio de la frase, la normalizamos
  t = t.replace(/(^|[.?!;\n])\s*([A-ZÁÉÍÓÚÑa-záéíóúñ\s,]+)\?/g, '$1 ¿$2?');
  // Asegurar doble interrogación limpia si quedó ¿¿
  t = t.replace(/¿\s*¿/g, '¿');

  // 6. Limpieza de caracteres de marcado restantes sin borrar puntuación
  t = t.replace(/[*_~|=#><]/g, ' ');

  // 7. Normalizar espacios y signos duplicados
  t = t.replace(/\s+/g, ' ');
  t = t.replace(/\.\s*\./g, '.');
  t = t.replace(/,\s*,/g, ',');
  t = t.replace(/\s*([,.;:?!])/g, '$1'); // Pegar signos a la palabra previa

  const cleaned = t.trim();
  const MAX_CHARS = 1200;
  if (cleaned.length <= MAX_CHARS) {
    return cleaned;
  }
  // Cortar en el último punto o signo de interrogación antes de MAX_CHARS
  const sub = cleaned.slice(0, MAX_CHARS);
  const lastPunctuation = Math.max(
    sub.lastIndexOf('. '),
    sub.lastIndexOf('? '),
    sub.lastIndexOf('! '),
    sub.lastIndexOf('.\n'),
    sub.lastIndexOf('\n')
  );
  if (lastPunctuation > 300) {
    return sub.slice(0, lastPunctuation + 1).trim();
  }
  return sub.trim();
}

const FEMALE_AGENTS = new Set([
  'carmen',
  'carmen_comunicacion',
  'comunicacion',
  'rosa',
  'rosa_sociales',
  'ciencias_sociales',
  'sociales',
  'dpcc',
  'lucia',
  'lucia_primaria',
  'primaria',
  'primaria_integral',
  'patricia',
  'patricia_evaluacion',
  'evaluacion',
  'evaluacion_formativa',
  'valentina',
  'camila',
  'fernanda',
  'adriana',
]);

export function isFemaleAgent(agentId?: string): boolean {
  if (!agentId) return false;
  return FEMALE_AGENTS.has(agentId.toLowerCase().trim());
}

export function getEdgeVoiceForAgent(agentId?: string): string {
  const norm = String(agentId || '').toLowerCase().trim();
  if (EDGE_VOICE_IDS[norm]) return EDGE_VOICE_IDS[norm];
  return isFemaleAgent(norm) ? VOICE_FEMALE_PE : VOICE_MALE_PE;
}

export function getElevenLabsVoiceForAgent(agentId?: string): string {
  const norm = String(agentId || '').toLowerCase().trim();
  if (ELEVENLABS_VOICE_IDS[norm]) return ELEVENLABS_VOICE_IDS[norm];
  return isFemaleAgent(norm) ? DEFAULT_FEMALE_VOICE : DEFAULT_MALE_VOICE;
}

export { enrichTextForSpeech };

export async function generateEdgeSpeech(text: string, agentId: string): Promise<Buffer> {
  const enrichedText = enrichTextForSpeech(text);
  if (!enrichedText) {
    throw new Error('Texto vacío para síntesis de voz');
  }

  const voiceName = getEdgeVoiceForAgent(agentId);
  console.log(`[Edge TTS] Generando voz HD con entonación: voice=${voiceName}, agent=${agentId}, length=${enrichedText.length}`);

  const runSynthesis = async (voice: string, payload: string): Promise<Buffer> => {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

    return new Promise((resolve, reject) => {
      let resolved = false;
      const chunks: Buffer[] = [];

      const { audioStream } = tts.toStream(payload, {
        rate: '-2%',
        pitch: '+0Hz',
        volume: '+0%',
      });

      const finishWithAudio = () => {
        if (resolved) return;
        if (chunks.length > 0) {
          const totalBuffer = Buffer.concat(chunks);
          if (totalBuffer.length >= 500) {
            resolved = true;
            return resolve(totalBuffer);
          }
        }
        resolved = true;
        reject(new Error('No se recibieron datos de audio válidos del motor TTS'));
      };

      audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
      audioStream.on('end', finishWithAudio);
      audioStream.on('error', (err: any) => {
        const msg = String(err?.message || err);
        console.warn(`[Edge TTS Stream Info]: ${msg}`);
        // Si el stream se cerró prematuramente por el servidor (ej. 'no turn.end received'),
        // pero ya se recibieron bytes de audio MP3, el archivo es válido y perfectamente reproducible
        if (chunks.length > 0) {
          const totalBuffer = Buffer.concat(chunks);
          if (totalBuffer.length >= 500) {
            console.log(`[Edge TTS] Audio rescatado exitosamente (${totalBuffer.length} bytes) tras cierre del stream.`);
            resolved = true;
            return resolve(totalBuffer);
          }
        }
        if (!resolved) {
          resolved = true;
          reject(err);
        }
      });
    });
  };

  try {
    return await runSynthesis(voiceName, enrichedText);
  } catch (firstErr: any) {
    console.warn('[Edge TTS] Intento inicial falló, reintentando con payload compacto...', firstErr?.message || firstErr);
    const compactText = enrichedText.slice(0, 500);
    return await runSynthesis(voiceName, compactText);
  }
}

export async function generateElevenLabsSpeech(text: string, agentId: string): Promise<Buffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY no está configurada');
  }

  const voiceId = getElevenLabsVoiceForAgent(agentId);
  const enrichedText = enrichTextForSpeech(text);
  if (!enrichedText) {
    throw new Error('Texto vacío para síntesis de voz');
  }

  const modelId = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`;

  console.log(`[ElevenLabs TTS] voiceId=${voiceId}, agentId=${agentId}, textLength=${enrichedText.length}`);

  const elController = new AbortController();
  const elTimer = setTimeout(() => elController.abort(), 25000);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: enrichedText,
        model_id: modelId,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
        },
      }),
      signal: elController.signal,
    });
  } finally {
    clearTimeout(elTimer);
  }

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`ElevenLabs API error (${response.status}): ${errorBody}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function generateGoogleSpeech(text: string, agentId?: string): Promise<Buffer> {
  const enrichedText = enrichTextForSpeech(text);
  if (!enrichedText) {
    throw new Error('Texto vacío para síntesis de voz');
  }

  // Fragmentar en oraciones naturales de máx 180 caracteres para la API de Google TTS
  const sentences = enrichedText.match(/[^.!?\n]+[.!?\n]+/g) || [enrichedText];
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if ((current + ' ' + trimmed).length <= 180) {
      current = current ? `${current} ${trimmed}` : trimmed;
    } else {
      if (current) chunks.push(current);
      if (trimmed.length > 180) {
        const words = trimmed.split(' ');
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).length <= 180) {
            sub = sub ? `${sub} ${w}` : w;
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        if (sub) chunks.push(sub);
        current = '';
      } else {
        current = trimmed;
      }
    }
  }
  if (current) chunks.push(current);

  const buffers: Buffer[] = [];
  for (const chunk of chunks.slice(0, 10)) {
    try {
      const q = encodeURIComponent(chunk);
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${q}&tl=es-ES&client=tw-ob`;
      const gController = new AbortController();
      const gTimer = setTimeout(() => gController.abort(), 8000);
      let res: Response;
      try {
        res = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Referer': 'https://translate.google.com/',
          },
          signal: gController.signal,
        });
      } finally {
        clearTimeout(gTimer);
      }
      if (res.ok) {
        const ab = await res.arrayBuffer();
        if (ab.byteLength > 200) {
          buffers.push(Buffer.from(ab));
        }
      }
    } catch {
      // Ignorar fragmentos aislados
    }
  }

  if (buffers.length > 0) {
    return Buffer.concat(buffers);
  }

  throw new Error('No se pudo generar audio mediante Google TTS');
}

// Función principal de síntesis de voz con alta resiliencia multicanal
export async function generateSpeech(text: string, agentId: string): Promise<Buffer> {
  // 1. ElevenLabs si está configurado
  if (process.env.TTS_PROVIDER === 'elevenlabs' && process.env.ELEVENLABS_API_KEY) {
    try {
      return await generateElevenLabsSpeech(text, agentId);
    } catch (err: any) {
      console.warn('[TTS] ElevenLabs falló, usando motores de respaldo:', err?.message || err);
    }
  }

  // 2. Microsoft Edge Neural TTS
  try {
    return await generateEdgeSpeech(text, agentId);
  } catch (edgeErr: any) {
    console.warn('[TTS] Edge TTS no disponible en la red (403/200), activando respaldo neuronal Google TTS:', edgeErr?.message || edgeErr);
  }

  // 3. Respaldo universal garantizado: Google TTS
  return await generateGoogleSpeech(text, agentId);
}
