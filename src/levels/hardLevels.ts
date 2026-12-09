import type { Level, LevelBox, LevelCrate } from './levels';
import { toolCrate } from './toolLevels';

// Fase 34: cargas difíciles. Medidas, masas y límites del juego (la fase no trae datos; Jesús pidió no esperar): están
// en CLAUDE.md para revisarlos.

const B = (x: number, z: number, w: number, d: number, h: number, kind: LevelBox['kind'] = 'building', color?: string): LevelBox =>
  ({ x, z, w, d, h, kind, ...(color ? { color } : {}) });
const NO_FIT = 'Demasiado grande para esta obra';

/** 31. Centro de gravedad descentrado: tres puntos de enganche marcados en cada carga; solo uno la sube nivelada */
export const OFFSET_COG: Level = {
  name: 'Carga descentrada', type: 'Cargas difíciles', par: 360, wind: [2, 1, 90], ground: '#4a4842',
  cranes: ['medium', 'large'], rec: 'medium',
  why: { small: 'Capacidad insuficiente a ese radio', rt: 'No cabe entre las cajas', xl: NO_FIT, at300: NO_FIT, at450: NO_FIT, at650: NO_FIT, crawler: NO_FIT, lr: NO_FIT, sk: 'No llega con la carga' },
  start: { x: 22, z: 28, h: 0 },
  hard: true,
  brief: 'Una máquina y un grupo electrógeno llevan el motor a un lado: su centro de gravedad no está en el medio. Cada carga tiene tres puntos de enganche marcados en amarillo. Engancha en uno y despega un poco: si sube ladeada, bájala y prueba en otro punto hasta que suba nivelada.',
  tips: ['Despega la carga solo unos centímetros para ver hacia dónde se ladea.',
    'Si se ladea hacia un lado, el centro de gravedad está de ese lado: engancha en el punto que queda encima.',
    'Colgada muy ladeada más de unos segundos, la eslinga se corre y el izaje falla.'],
  boxes: [B(36, 28, 1.2, 6, 2.4, 'wall')],
  crates: [
    { x: 30, z: 17, w: 6, d: 2.4, h: 2.2, m: 8, label: 'MÁQUINA', color: '#3f6e8c', kind: 'machine', cog: { x: 1.6, y: -0.2, z: 0 }, picks: [{ x: -1.6, z: 0 }, { x: 0, z: 0 }, { x: 1.6, z: 0 }] },
    { x: 30, z: 39, w: 4.4, d: 2, h: 2, m: 5, label: 'GRUPO', color: '#c0862e', kind: 'machine', cog: { x: -1.1, y: 0, z: 0 }, picks: [{ x: -1.1, z: 0 }, { x: 0, z: 0 }, { x: 1.1, z: 0 }] },
  ],
  zones: [{ x: 15, z: 16, w: 8, d: 4, y: 0, label: 'BANCADA A' }, { x: 15, z: 40, w: 6.4, d: 3.6, y: 0, label: 'BANCADA B' }],
  env: 'industrial', seed: 34131,
};

/** 32. Peso desconocido: el albarán dice una cosa y la tensión del cable otra */
export const WRONG_NOTE: Level = {
  name: 'Albarán equivocado', type: 'Cargas difíciles', par: 360, wind: [2, 1, 0], ground: '#46443e',
  cranes: ['medium'], rec: 'medium',
  why: { small: 'Capacidad insuficiente a ese radio', large: 'Con más grúa no se nota el error del albarán (aproximación del juego)', rt: 'No cabe junto a los palés', xl: NO_FIT, at300: NO_FIT, at450: NO_FIT, at650: NO_FIT, crawler: NO_FIT, lr: NO_FIT, sk: 'No llega con la carga' },
  start: { x: 24, z: 28, h: 0 },
  hard: true,
  brief: 'Llegaron tres bultos con su albarán, y el LMI calcula con el peso que pone el albarán. Llévalos al almacén. Pero mira la tensión del cable al despegar: si un bulto pesa más de lo que dice y el LMI se pone en rojo, bájalo y déjalo en la zona de devolución, junto a la grúa.',
  tips: ['El peso del albarán está pintado en cada bulto. La tensión del cable del panel dice el de verdad (más el gancho).',
    'Seguir con la carga colgada y el LMI en sobrecarga más de unos segundos hace fallar el izaje.',
    'La zona de devolución está cerca: con poco radio, la grúa aguanta más.'],
  boxes: [],
  crates: [
    { x: 30, z: 18, w: 2.4, d: 2, h: 1.6, m: 3, declared: 3, label: 'BULTO 1', color: '#6b7f3a', kind: 'crate' },
    { x: 33.5, z: 21.5, w: 2.6, d: 2.2, h: 1.8, m: 9.5, declared: 4, label: 'BULTO 2', color: '#8c4b3a', kind: 'crate' },
    { x: 29.5, z: 22.5, w: 2.2, d: 2, h: 1.6, m: 2.5, declared: 2.5, label: 'BULTO 3', color: '#3a5f8c', kind: 'crate' },
  ],
  zones: [{ x: 36, z: 37, w: 7, d: 6, y: 0, label: 'ALMACÉN' }, { x: 24, z: 16, w: 3.6, d: 3.2, y: 0, label: 'DEVOLUCIÓN' }],
  env: 'industrial', seed: 34132,
};

/** 33. Depósito con agua: el líquido se mueve al girar y frenar */
export const SLOSH_TANK: Level = {
  name: 'Depósito con agua', type: 'Cargas difíciles', par: 420, wind: [2, 1, 180], ground: '#4b4a44',
  cranes: ['large', 'at300'], rec: 'large',
  why: { small: 'Capacidad insuficiente', medium: 'Capacidad insuficiente', rt: 'Capacidad insuficiente', xl: NO_FIT, at450: NO_FIT, at650: NO_FIT, crawler: NO_FIT, lr: NO_FIT, sk: 'Capacidad insuficiente' },
  start: { x: 26, z: 30, h: 0 },
  hard: true,
  brief: 'Hay que pasar un depósito con 12 t de agua a su bancada, al otro lado de la grúa. El agua se mueve dentro: al arrancar o frenar el giro de golpe empuja el depósito y rebosa. Gira suave y espera a que se calme.',
  tips: ['Arranca y para el giro poco a poco (Shift para los movimientos finos).',
    'Si el depósito empieza a balancearse, para y espera: el agua y la carga se calman solas.',
    'Cada vez que rebosa es una falta; demasiadas, y el trabajo falla.'],
  boxes: [B(26, 46, 3.4, 3.4, 1.2, 'pad', '#8a8478')],
  crates: [{ x: 26, z: 13, w: 5, d: 2.4, h: 2.4, m: 15, label: 'AGUA', color: '#5f8fa8', kind: 'liquid', liquid: { m: 9, depth: 1.9 } }],
  zones: [{ x: 26, z: 46, w: 5.6, d: 3.2, y: 1.2, label: 'BANCADA' }],
  env: 'refinery', seed: 34033,
};

/** 34. Tubería por tramos: se dobla si se levanta de un punto; con el balancín, no */
export const FLEX_PIPE: Level = {
  name: 'Tubería por tramos', type: 'Cargas difíciles', par: 300, wind: [2, 1, 90], ground: '#4a4740',
  cranes: ['medium', 'large'], rec: 'medium',
  why: { small: 'Capacidad insuficiente con el balancín', rt: 'No cabe junto a la tubería', xl: NO_FIT, at300: NO_FIT, at450: NO_FIT, at650: NO_FIT, crawler: NO_FIT, lr: NO_FIT, sk: 'No lleva balancín' },
  start: { x: 22, z: 28, h: 0 },
  hard: true,
  brief: 'Una tubería de 21 m hecha de tres tramos unidos por juntas flexibles tiene que ir a sus soportes. Si la levantas de un solo punto, se dobla por las juntas. Engancha el balancín, bájalo sobre la tubería y cuelga de él los tres tramos ({tool}).',
  tips: ['El balancín está en el suelo junto a la grúa: engánchalo ({hook}).',
    'Bájalo casi hasta tocar la tubería, a lo largo de ella, y pulsa {tool}: cuelga los tramos que tiene debajo de sus tres puntos.',
    'Para soltar, apoya la tubería, pulsa {tool} y suelta el gancho.'],
  boxes: [],
  crates: [
    toolCrate('spreader', 27, 45),
    ...[0, 1, 2].map((i): LevelCrate => ({ x: 19.96 + i * 7.04, z: 39, w: 7, d: 0.8, h: 0.8, m: 2, label: `TRAMO ${i + 1}`, color: '#7f8b93', kind: 'pipeseg', group: 1 })),
  ],
  zones: [{ x: 27, z: 17, w: 23.5, d: 2.4, y: 0, label: 'SOPORTES' }],
  env: 'refinery', seed: 34034,
};

/** 35. Barcaza con oleaje: descargar sobre el muelle desde una cubierta que sube, baja y cabecea */
export const BARGE: Level = {
  name: 'Barcaza con oleaje', type: 'Cargas difíciles', par: 660, wind: [4, 2, 270], ground: '#3d3f43',
  cranes: ['large', 'at300'], rec: 'at300',
  why: { small: 'No llega a la barcaza', medium: 'No llega a la barcaza', rt: 'No llega a la barcaza', xl: 'Demasiado grande para este muelle', at450: 'Demasiado grande para este muelle', at650: 'Demasiado grande para este muelle', crawler: 'No se puede trasladar por el muelle (aproximación del juego)', lr: 'Demasiado grande para este muelle', sk: 'Capacidad insuficiente' },
  start: { x: 34, z: 26, h: 0 },
  hard: true,
  brief: 'Una barcaza con dos contenedores se mueve con las olas junto al muelle: sube, baja y cabecea. Descárgalos en el muelle. Engancha y despega cuando la cubierta empieza a bajar, rápido y en vertical, para que no vuelva a golpear la carga.',
  tips: ['Monta el lastre ({ballast}) antes de empezar.',
    'Despega justo cuando la cubierta está arriba y empieza a bajar: así la carga no la vuelve a tocar.',
    'Los contenedores van con balancín: oriéntalos con las cuerdas guía ({tgl} / {tgr}).'],
  boxes: [],
  crates: [
    { x: 36, z: 48.5, w: 6.1, d: 2.44, h: 2.6, m: 11, label: 'CONTENEDOR 1', color: '#3d7ea6', kind: 'container' },
    { x: 46, z: 48.5, w: 6.1, d: 2.44, h: 2.6, m: 9, label: 'CONTENEDOR 2', color: '#a8473a', kind: 'container' },
  ],
  zones: [{ x: 20, z: 12, w: 7.2, d: 3.6, y: 0, label: 'MUELLE 1' }, { x: 30, z: 12, w: 7.2, d: 3.6, y: 0, label: 'MUELLE 2' }],
  soft: [{ x: 42, z: 52, w: 84, d: 24, kind: 'water' }],
  barge: { x: 41, z: 48.5, w: 24, d: 9, h: 2.8, y: 0.9, heave: 0.35, pitch: 0.02, roll: 0.025, period: 7 },
  env: 'port', seed: 34035,
};

export const HARD_LEVELS: Level[] = [OFFSET_COG, WRONG_NOTE, SLOSH_TANK, FLEX_PIPE, BARGE];
