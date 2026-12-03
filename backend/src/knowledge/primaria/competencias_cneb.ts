/**
 * Competencias Integradas de Educación Primaria — CNEB (MINEDU · Perú)
 * Ciclos III (1° y 2°), IV (3° y 4°) y V (5° y 6°)
 */

export interface CompetenciaPrimaria {
  area: string;
  nombre: string;
  enfoqueDidactico: string;
}

export const COMPETENCIAS_PRIMARIA_CNEB: CompetenciaPrimaria[] = [
  {
    area: 'COMUNICACIÓN',
    nombre: 'Se comunica oralmente en su lengua materna / Lee diversos tipos de textos / Escribe diversos tipos de textos',
    enfoqueDidactico: 'Alfabetización inicial y consolidación lectora: letras móviles, letrado significativo del aula, lectura de carteles del entorno y producción de textos libres.',
  },
  {
    area: 'MATEMÁTICA',
    nombre: 'Resuelve problemas de cantidad / regularidad, equivalencia y cambio / forma, movimiento y localización / gestión de datos e incertidumbre',
    enfoqueDidactico: 'Material concreto estructurado (Base Diez, regletas Cuisenaire, ábacos, bloques lógicos) y no estructurado (semillas, chapas, piedritas) en situaciones lúdicas.',
  },
  {
    area: 'PERSONAL SOCIAL',
    nombre: 'Construye su identidad / Convive y participa democráticamente / Construye interpretaciones históricas',
    enfoqueDidactico: 'Desarrollo socioemocional, acuerdos de convivencia en el aula, asambleas de grado y valoración de la historia familiar y comunal.',
  },
  {
    area: 'CIENCIA Y TECNOLOGÍA',
    nombre: 'Indaga mediante métodos científicos / Explica el mundo natural / Diseña y construye soluciones tecnológicas',
    enfoqueDidactico: 'Curiosidad y exploración sensorial del entorno: experimentos sencillos con plantas, mezclas, biohuerto escolar y luz.',
  },
];

