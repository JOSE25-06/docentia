/**
 * Banco de Situaciones Significativas Contextualizadas
 * Diferenciadas por contexto: Urbana (JEC / JER) vs. Rural (DISER / EIB / Multigrado).
 */

export interface SituacionSignificativa {
  contexto: 'urbano' | 'rural' | 'ambos';
  tema: string;
  competencia: string;
  grado: string;
  descripcion: string;
  retoPregunta: string;
}

export const SITUACIONES_SIGNIFICATIVAS_MATEMATICA: SituacionSignificativa[] = [
  // ── Contexto Urbano ──
  {
    contexto: 'urbano',
    tema: 'Teorema de Pitágoras y accesibilidad universal',
    competencia: 'Resuelve problemas de forma, movimiento y localización',
    grado: '3° de Secundaria',
    descripcion: 'En la institución educativa se requiere construir una rampa de acceso para estudiantes en silla de ruedas. La rampa debe conectar el patio principal con el ingreso al pabellón de aulas, salvando un desnivel de 3 metros, con una base de 4 metros.',
    retoPregunta: '¿Cuál debe ser la longitud mínima de la rampa para cumplir con la norma técnica de accesibilidad? ¿Qué relación matemática nos permite calcularla?',
  },
  {
    contexto: 'urbano',
    tema: 'Presupuesto familiar y ahorro en el comercio local',
    competencia: 'Resuelve problemas de cantidad',
    grado: '1° y 2° de Secundaria',
    descripcion: 'Las familias de la comunidad escolar realizan compras semanales en mercados mayoristas o supermercados. Ante la inflación y variación de precios, requieren comparar descuentos porcentuales y costos fijos.',
    retoPregunta: '¿Qué opción de compra genera un mayor ahorro real familiar y cómo se modela con números enteros y porcentajes?',
  },

  // ── Contexto Rural / EIB / Multigrado ──
  {
    contexto: 'rural',
    tema: 'Cálculo de áreas de cultivo y distribución de fuentes de agua (Pitágoras / Geometría)',
    competencia: 'Resuelve problemas de forma, movimiento y localización',
    grado: '3° a 5° de Secundaria (Aulas integradas / Multigrado)',
    descripcion: 'En la comunidad campesina se distribuyen parcelas de terreno de cultivo en laderas. Los comuneros necesitan tender canales de regadío desde un reservorio en lo alto de una colina hasta los linderos de sus chacras.',
    retoPregunta: '¿Cómo calculamos la longitud del canal en pendiente usando medidas del terreno y la regla de Pitágoras? ¿Cómo optimizamos la distancia para ahorrar tuberías comunales?',
  },
  {
    contexto: 'rural',
    tema: 'Calendario agrofestivo y rendimiento de la cosecha (Estadística y Proporcionalidad)',
    competencia: 'Resuelve problemas de gestión de datos e incertidumbre / Cantidad',
    grado: '1° a 3° de Secundaria',
    descripcion: 'Durante la época de cosecha de papa y maíz según el calendario comunal, las familias registran arrobas y quintales recolectados para el trueque en la feria dominical y el almacenamiento en trojes.',
    retoPregunta: '¿Cómo representamos en gráficos estadísticos la producción de las diferentes variedades y calculamos la ganancia o intercambio justo?',
  },
];

