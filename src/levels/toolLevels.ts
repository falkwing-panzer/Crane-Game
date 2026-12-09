import type { Level, LevelBox, LevelCrate } from './levels';
import { TOOLS, type ToolKind } from '../physics/tools';

// Fase 33: niveles con accesorios del gancho. Medidas, masas y objetivos del juego (la fase pedía preguntarlos y Jesús
// pidió hacerlo sin esperar): están en CLAUDE.md para revisarlos.

const B = (x: number, z: number, w: number, d: number, h: number, kind: LevelBox['kind'] = 'building', color?: string): LevelBox =>
  ({ x, z, w, d, h, kind, ...(color ? { color } : {}) });

const TOOL_LABEL: Record<ToolKind, [string, string]> = {
  ball: ['BOLA', '#3a3d42'], clam: ['ALMEJA', '#c9a227'], magnet: ['IMÁN', '#3c5f8a'], grapple: ['PINZA', '#c06a2b'], vibro: ['VIBRO', '#d14a3a'], spreader: ['BALANCÍN', '#d39a1c'],
};
/** Un accesorio apoyado en el suelo, listo para engancharlo */
export const toolCrate = (kind: ToolKind, x: number, z: number): LevelCrate => {
  const d = TOOLS[kind];
  return { x, z, w: d.half.x * 2, d: d.half.z * 2, h: d.half.y * 2, m: d.m, label: TOOL_LABEL[kind][0], color: TOOL_LABEL[kind][1], kind };
};

/** 27. Demolición: derribar un muro viejo con la bola sin que salga escombro de la zona vallada */
export const DEMOLITION: Level = {
  name: 'Demolición con bola', type: 'Accesorios', par: 1200, wind: [2, 1, 90], ground: '#4a4740',
  cranes: ['crawler', 'large'], rec: 'crawler',
  why: { small: 'No puede balancear la bola', medium: 'No puede balancear la bola', rt: 'No puede balancear la bola', at300: 'Demasiado grande para esta parcela', at450: 'Demasiado grande para esta parcela', xl: 'Demasiado grande para esta parcela', at650: 'Demasiado grande para esta parcela', lr: 'Demasiado grande para esta parcela', sk: 'No puede balancear la bola' },
  start: { x: 18, z: 32, h: 0 },
  size: [90, 64],
  brief: 'Hay que derribar el muro del almacén viejo con la bola de demolición. Engancha la bola, balancéala girando la superestructura y golpea el muro hasta que no quede nada en pie. Ningún bloque puede salir de la zona vallada.',
  tips: ['La bola está en el suelo junto a la grúa: bájale el gancho y engánchala ({hook}).',
    'La bola rompe los bloques si los golpea a más de 1,2 m/s; lo que se queda sin apoyo se cae.',
    'Golpea desde fuera hacia dentro y empieza por arriba: así los bloques caen dentro de la zona.'],
  boxes: [B(52, 8, 50, 0.4, 2, 'wall'), B(52, 56, 50, 0.4, 2, 'wall'), B(77, 32, 0.4, 48, 2, 'wall')],
  crates: [toolCrate('ball', 30, 42)],
  zones: [],
  wall: { x: 54, z: 32, cols: 8, rows: 5, bw: 1.6, bh: 1.2, bd: 0.8, m: 1.2, axis: 'z' },
  safety: { x0: 30, x1: 77, z0: 8, z1: 56 },
  env: 'industrial', seed: 33027,
};

/** 28. Almeja: sacar material del montón y cargarlo en el camión */
export const CLAMSHELL: Level = {
  name: 'Excavación con almeja', type: 'Accesorios', par: 720, wind: [2, 1, 180], ground: '#4d463c',
  cranes: ['crawler'], rec: 'crawler',
  why: { small: 'Sin cabrestante para la almeja (aproximación del juego)', medium: 'Sin cabrestante para la almeja (aproximación del juego)', rt: 'Sin cabrestante para la almeja (aproximación del juego)', large: 'Sin cabrestante para la almeja (aproximación del juego)', at300: 'Demasiado grande para esta obra', at450: 'Demasiado grande para esta obra', xl: 'Demasiado grande para esta obra', at650: 'Demasiado grande para esta obra', lr: 'Demasiado grande para esta obra', sk: 'No lleva almeja' },
  start: { x: 20, z: 32, h: 0 },
  size: [90, 64],
  brief: 'Con la almeja, saca material del montón de la excavación y cárgalo en el camión: 16 t. Cada cucharada son unas 4 t. Abre la almeja solo encima de la caja del camión.',
  tips: ['Engancha la almeja ({hook}). Bájala dentro del montón y ciérrala ({tool}); súbela, llévala sobre la caja del camión y ábrela ({tool}).',
    'Con la almeja llena el gancho lleva 6,4 t: mira el LMI antes de alargar el radio.',
    'Si se derraman más de 4 t fuera del camión, el trabajo falla.'],
  boxes: [B(50, 50, 9, 2.6, 1.4, 'bed'), B(56.1, 50, 3, 2.6, 3.2, 'cab')],
  crates: [toolCrate('clam', 32, 42)],
  zones: [],
  material: { x: 50, z: 22, r: 5, t: 24 },
  dump: { x: 50, z: 50, w: 9, d: 2.6, y: 1.4 },
  digTarget: 16, spillMax: 4,
  env: 'field', seed: 33028,
};

/** 29. Electroimán: chatarra del desguace al contenedor */
export const SCRAPYARD: Level = {
  name: 'Desguace con electroimán', type: 'Accesorios', par: 900, wind: [2, 1, 0], ground: '#3f3d3a',
  cranes: ['medium', 'large', 'crawler'], rec: 'medium',
  why: { small: 'Capacidad insuficiente con el imán', rt: 'No cabe entre las pilas', at300: 'Demasiado grande para el desguace', at450: 'Demasiado grande para el desguace', xl: 'Demasiado grande para el desguace', at650: 'Demasiado grande para el desguace', lr: 'Demasiado grande para el desguace', sk: 'No lleva electroimán' },
  start: { x: 22, z: 32, h: 0 },
  size: [84, 56],
  brief: 'Mete toda la chatarra en el contenedor abierto con el electroimán. El imán levanta hasta 5 t a la vez: lo que esté debajo al encenderlo se pega, y cae al apagarlo.',
  tips: ['Saca los estabilizadores ({outriggers}) y engancha el imán ({hook}).',
    'Baja el imán casi hasta tocar la chatarra y enciéndelo ({tool}); sobre el contenedor, apágalo ({tool}).',
    'La chatarra puede quedar amontonada dentro del contenedor.'],
  boxes: [B(46, 40.6, 7, 0.2, 1.4, 'container'), B(46, 47.4, 7, 0.2, 1.4, 'container'), B(42.6, 44, 0.2, 7, 1.4, 'container'), B(49.4, 44, 0.2, 7, 1.4, 'container')],
  crates: [toolCrate('magnet', 30, 22),
    ...[[44, 16, 0.9], [46, 18.5, 1.1], [48.5, 15.5, 0.7], [50, 19, 1.3], [52.5, 16, 0.8], [44.5, 21, 0.6], [48, 22, 1.0], [53, 21.5, 1.2]]
      .map(([x, z, m], i): LevelCrate => ({ x, z, w: 1.3, d: 0.9, h: 0.5, m, label: `CHATARRA ${i + 1}`, color: ['#6b5a4a', '#7a6650', '#5f6062'][i % 3], kind: 'scrap' }))],
  zones: [{ x: 46, z: 44, w: 6.6, d: 6.6, y: 0, label: 'CONTENEDOR', loose: true }],
  env: 'logistics', seed: 33029,
};

/** 30. Pinza y vibrohincador: tubos al estante y dos pilotes hincados */
export const PILING: Level = {
  name: 'Pinza y pilotes', type: 'Accesorios', par: 900, wind: [2, 1, 270], ground: '#4b4a44',
  cranes: ['medium', 'large'], rec: 'medium',
  why: { small: 'No llega a la altura del pilote con el vibrohincador', rt: 'No cabe junto al estante', crawler: 'Demasiado grande para esta obra', at300: 'Demasiado grande para esta obra', at450: 'Demasiado grande para esta obra', xl: 'Demasiado grande para esta obra', at650: 'Demasiado grande para esta obra', lr: 'Demasiado grande para esta obra', sk: 'No lleva vibrohincador' },
  start: { x: 22, z: 32, h: 0 },
  size: [84, 56],
  brief: 'Primero, con la pinza, lleva los tres tubos al estante. Después cambia de accesorio (deja la pinza en el suelo y engancha el vibrohincador) e hinca los dos pilotes en sus marcas, hasta 2,5 m de profundidad y bien verticales.',
  tips: ['La pinza cierra sobre lo que tiene debajo ({tool}); vuelve a pulsar para abrirla.',
    'El vibrohincador se sujeta a la cabeza del pilote al encenderlo ({tool}). Pon la punta sobre la marca y baja el cable despacio: el pilote solo entra vibrando.',
    'Al apagarlo, el pilote hincado queda fijo. Un pilote torcido más de 3° no vale.'],
  boxes: [B(62, 14, 9, 0.3, 0.6, 'rack'), B(62, 19, 9, 0.3, 0.6, 'rack')],
  crates: [toolCrate('grapple', 30, 22), toolCrate('vibro', 30, 42),
    ...[0, 1, 2].map((i): LevelCrate => ({ x: 44, z: 14 + i * 1.6, w: 6, d: 0.5, h: 0.5, m: 1.5, label: `TUBO ${i + 1}`, color: '#8f9aa3', kind: 'pipe' })),
    ...[0, 1].map((i): LevelCrate => ({ x: 44 + i * 2.5, z: 44, w: 0.6, d: 0.6, h: 6, m: 2.5, label: `PILOTE ${i + 1}`, color: '#6d7880', kind: 'pile' }))],
  zones: [{ x: 62, z: 16.5, w: 9, d: 4.4, y: 0, label: 'ESTANTE', loose: true }],
  pileSpots: [{ x: 60, z: 38, r: 0.6, depth: 2.5 }, { x: 60, z: 46, r: 0.6, depth: 2.5 }],
  env: 'industrial', seed: 33030,
};

export const TOOL_LEVELS: Level[] = [DEMOLITION, CLAMSHELL, SCRAPYARD, PILING];
