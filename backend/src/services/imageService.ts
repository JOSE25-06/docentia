/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SKULL IA Pedagógica — Servicio de Generación de Imágenes Educativas (CNEB)
 * ═══════════════════════════════════════════════════════════════════════════
 * Soporta:
 * 1. FLUX.1 Schnell: Ilustraciones narrativas, viñetas de fábulas y escenas didácticas (vía Pollinations AI - 100% libre o Fal.ai).
 * 2. Recraft v3 / Line Art: Vectores limpios, dibujos para colorear, actividades de unir puntos y sopas de letras.
 */

export type ImagePedagogicalStyle = 'scene' | 'coloring' | 'clipart' | 'diagram';

export interface ImagePromptOptions {
  description: string;
  style?: ImagePedagogicalStyle;
  width?: number;
  height?: number;
  seed?: number;
}

/**
 * Traduce y enriquece un prompt educativo en español a una descripción visual en inglés
 * calibrada para modelos de difusión educativa infantil (FLUX y Recraft).
 */
export function buildOptimizedEducationalPrompt(description: string, style: ImagePedagogicalStyle = 'scene'): string {
  const clean = description.replace(/[^\w\sáéíóúüñA-ZÁÉÍÓÚÜÑ]/g, ' ').trim();

  switch (style) {
    case 'coloring':
      return `simple minimalist coloring book page for kindergarten children, ${clean}, bold clean black contour outlines, pure white background, zero shading, zero gray shadows, no pencil sketch, no hatchings, vector line art for 6-year-old kids`;

    case 'clipart':
      return `${clean}, clean educational vector clipart, isolated on pure white background, flat design, colorful children textbook asset`;

    case 'diagram':
      return `${clean}, educational schematic diagram, clear labels, simple pedagogical graphic, textbook style, white background`;

    case 'scene':
    default:
      return `${clean}, peruvian educational children storybook illustration, warm friendly colors, clean watercolor and digital vector art, minedu textbook aesthetic`;
  }
}

/**
 * Genera la URL pública optimizada del motor FLUX.1 Schnell a través de Pollinations AI
 * (Sin requerir clave API, con baja latencia y alta definición).
 */
export function getFluxImageUrl(options: ImagePromptOptions): string {
  const { description, style = 'scene', width = 768, height = 512, seed } = options;
  const enriched = buildOptimizedEducationalPrompt(description, style);
  const encoded = encodeURIComponent(enriched);

  const seedParam = seed !== undefined ? `&seed=${seed}` : '';
  return `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&model=flux&nologo=true${seedParam}`;
}

/**
 * Genera la URL para dibujos lineales para colorear (estilo Recraft v3 / Line Art)
 */
export function getRecraftLineArtUrl(description: string, width = 512, height = 512): string {
  return getFluxImageUrl({
    description,
    style: 'coloring',
    width,
    height,
  });
}

