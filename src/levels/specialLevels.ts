import type { Level, LevelBox, LevelCrate } from './levels';

// Fase 35: trabajos especiales (rescates y grúa torre por piezas). Medidas, masas y tiempos del juego (la fase pedía
// las medidas de la grúa torre fija; Jesús pidió hacer el bloque sin esperar): en CLAUDE.md para revisarlos.

const B = (x: number, z: number, w: number, d: number, h: number, kind: LevelBox['kind'] = 'building', color?: string): LevelBox =>
  ({ x, z, w, d, h, kind, ...(color ? { color } : {}) });
const NO_FIT = 'Demasiado grande para esta obra';
const TC = '#e3b23c';

/** 36. Camión volcado: enderezarlo tirando del canto de arriba y bajarlo despacio sobre las ruedas */
export const OVERTURNED: Level = {
  name: 'Camión volcado', type: 'Rescate', par: 180, time: 480, wind: [2, 1, 90], ground: '#4a4842',
  cranes: ['large', 'at300'], rec: 'large',
  why: { small: 'Capacidad insuficiente', medium: 'Capacidad insuficiente', rt: 'No llega por la carretera', xl: NO_FIT, at450: NO_FIT, at650: NO_FIT, crawler: 'No llega a tiempo', lr: NO_FIT, sk: 'Capacidad insuficiente' },
  start: { x: 26, z: 30, h: 0 },
  hard: true,
  brief: 'Un camión de 12 t volcó en la cuneta y hay prisa. Hay que ponerlo sobre sus ruedas sin dañarlo más. Tiene dos puntos de enganche en el lado que queda arriba: tirando del bueno, el camión gira sobre el canto de abajo hasta quedar de pie. Cuando pase de la vertical, baja el cable despacio: si toca el suelo a más de 0,8 m/s, se daña.',
  tips: ['Engancha en el punto del canto del techo: el camión gira sobre el canto de las ruedas, que toca el suelo.',
    'Sube el cable muy despacio (Shift) hasta que el camión cuelgue del gancho.',
    'Después bájalo despacio: apoya primero el canto de las ruedas y termina de girar hasta quedar de pie.'],
  boxes: [],
  crates: [{ x: 44, z: 20, w: 8, d: 3, h: 2.5, m: 12, label: 'CAMIÓN', color: '#b84a3a', kind: 'wreck', stand: 'z', fragile: 0.8,
    cog: { x: 0, y: 0, z: -0.35 }, picks: [{ x: 0, z: 1.3 }, { x: 0, z: -1.3 }] }],
  zones: [{ x: 44, z: 19.5, w: 10, d: 6, y: 0, label: 'CUNETA' }],
  env: 'field', seed: 35136,
};

/** 37. Coche en el río: el agua lo frena y le añade peso al sacarlo; escurre poco a poco */
export const RIVER_CAR: Level = {
  name: 'Coche en el río', type: 'Rescate', par: 240, time: 360, wind: [3, 2, 180], ground: '#4b4a44',
  cranes: ['medium', 'large'], rec: 'medium',
  why: { small: 'No llega al coche', rt: 'No llega por el camino', xl: NO_FIT, at300: NO_FIT, at450: NO_FIT, at650: NO_FIT, crawler: 'No llega a tiempo', lr: NO_FIT, sk: 'No llega al coche' },
  start: { x: 30, z: 28, h: 0 },
  hard: true,
  brief: 'Un coche cayó al río. Sácalo y déjalo sobre la grúa de auxilio. Dentro del agua se mueve despacio, y al salir lleva más de una tonelada de agua que escurre poco a poco: mira la tensión del cable y el LMI.',
  tips: ['Saca los estabilizadores ({outriggers}): el coche está lejos de la orilla.',
    'Súbelo despacio al salir del agua y espera un poco antes de alargar el radio: el agua pesa.',
    'Apóyalo en la plataforma a menos de 0,9 m/s.'],
  boxes: [B(22, 12, 6, 2.4, 1.1, 'bed', '#6d7a80'), B(26.6, 12, 2.2, 2.4, 2.8, 'cab', '#c93b2c')],
  crates: [{ x: 48, z: 20, w: 4.4, d: 1.8, h: 1.5, m: 1.4, label: 'COCHE', color: '#3a6ea8', kind: 'wreckcar', fragile: 0.9 }],
  zones: [{ x: 21.5, z: 12, w: 5.6, d: 2.4, y: 1.1, label: 'AUXILIO' }],
  soft: [{ x: 64, z: 28, w: 40, d: 56, kind: 'water', y: 1.0 }],
  env: 'bridge', seed: 35137,
};

const TOWER = { x: 52, z: 28 };
const tramo = (k: number) => 2 + 5 * k; // base del tramo k (0, 1, 2): encima de la base de 1,5 m sobre el pedestal de 0,5 m

/** 38. Montaje de una grúa torre fija por piezas, cada una en su sitio y en orden */
export const TOWER_BUILD: Level = {
  name: 'Montaje de grúa torre', type: 'Montaje', par: 1500, wind: [2, 1, 270], ground: '#4b4a44',
  cranes: ['at300', 'at450'], rec: 'at300',
  why: { small: 'No llega a la altura', medium: 'No llega a la altura', large: 'No llega con la pluma de la torre', rt: 'No llega a la altura', xl: NO_FIT, at650: NO_FIT, crawler: NO_FIT, lr: NO_FIT, sk: 'No llega a la altura' },
  start: { x: 28, z: 28, h: 0 },
  hard: true, bolt: true,
  brief: 'Monta una grúa torre fija pieza a pieza: base, tres tramos de torre, cabeza giratoria, pluma, contrapluma y contrapeso. Cada pieza va en su sitio marcado y en ese orden; al dejarla quieta en su sitio, se atornilla sola.',
  tips: ['Monta el lastre ({ballast}) y saca los estabilizadores antes de empezar.',
    'Los tramos tienen que entrar justo encima del anterior: baja despacio (Shift) y oriéntalos con las cuerdas guía ({tgl} / {tgr}).',
    'La pluma y la contrapluma se atornillan a la cabeza aunque sigan colgando: después suelta el gancho.'],
  boxes: [B(TOWER.x, TOWER.z, 6, 6, 0.5, 'pad', '#8a8478')],
  crates: [
    { x: 40, z: 12, w: 4, d: 4, h: 1.5, m: 10, label: 'BASE', color: TC, kind: 'tcpiece', seq: 0 },
    ...[0, 1, 2].map((k): LevelCrate => ({ x: 30 + 3 * k, z: 11, w: 2, d: 2, h: 5, m: 3, label: `TRAMO ${k + 1}`, color: TC, kind: 'tcpiece', seq: 1 + k })),
    { x: 30, z: 46, w: 2.2, d: 2.2, h: 2.5, m: 4, label: 'CABEZA', color: TC, kind: 'tcpiece', seq: 4 },
    { x: 46, z: 50, w: 24, d: 1.2, h: 1.4, m: 5, label: 'PLUMA', color: TC, kind: 'tcpiece', seq: 5 },
    { x: 36, z: 44, w: 8, d: 1.2, h: 1.2, m: 3, label: 'CONTRAPLUMA', color: TC, kind: 'tcpiece', seq: 6 },
    { x: 43, z: 44, w: 2, d: 1.2, h: 1.6, m: 6, label: 'CONTRAPESO', color: '#8f969c', kind: 'tcpiece', seq: 7 },
  ],
  zones: [
    { x: TOWER.x, z: TOWER.z, w: 4.4, d: 4.4, y: 0.5, label: 'BASE' },
    ...[0, 1, 2].map((k) => ({ x: TOWER.x, z: TOWER.z, w: 2.4, d: 2.4, y: tramo(k), label: `TRAMO ${k + 1}` })),
    { x: TOWER.x, z: TOWER.z, w: 2.6, d: 2.6, y: 17, label: 'CABEZA' },
    { x: TOWER.x + 1.1 + 12, z: TOWER.z, w: 24.4, d: 1.6, y: 19.5, label: 'PLUMA' },
    { x: TOWER.x - 1.1 - 4, z: TOWER.z, w: 8.4, d: 1.6, y: 19.5, label: 'CONTRAPLUMA' },
    { x: TOWER.x - 1.1 - 7, z: TOWER.z, w: 2.4, d: 1.6, y: 20.7, label: 'CONTRAPESO' },
  ],
  env: 'urban', seed: 35138,
};

/** 39. Trepado: subir la grúa torre dos tramos con su jaula */
export const TOWER_CLIMB: Level = {
  name: 'Trepado de la grúa torre', type: 'Montaje', par: 480, wind: [2, 1, 270], ground: '#4b4a44',
  cranes: ['at300', 'at450'], rec: 'at300',
  why: { small: 'No llega a la altura', medium: 'No llega a la altura', large: 'No llega a la altura del carril', rt: 'No llega a la altura', xl: NO_FIT, at650: NO_FIT, crawler: NO_FIT, lr: NO_FIT, sk: 'No llega a la altura' },
  start: { x: 28, z: 28, h: 0 },
  hard: true,
  climb: { n: 2, H: 5, top: 17, rail: { x: TOWER.x, z: 24.6 }, gap: TOWER },
  brief: 'La grúa torre tiene que crecer dos tramos. Su jaula de trepado sube la parte de arriba y deja un hueco donde entra el tramo nuevo por un carril lateral. Para cada tramo: déjalo de pie en el carril de la jaula y suelta el gancho; pulsa {tool} para subir la parte de arriba; cuando termine, pulsa {tool} otra vez para meter el tramo.',
  tips: ['El carril está en el lado sur de la torre, a la altura del hueco: baja el tramo despacio (Shift) hasta apoyarlo.',
    'La jaula no se mueve con el tramo enganchado: suéltalo primero.',
    'Después del primer tramo, el carril sube 5 m para el segundo.'],
  boxes: [B(TOWER.x, TOWER.z, 6, 6, 0.5, 'pad', '#8a8478')],
  crates: [
    { x: TOWER.x, z: TOWER.z, w: 4, d: 4, h: 1.5, m: 10, label: 'BASE', color: TC, kind: 'tcfix', fixed: true },
    ...[0, 1, 2].map((k): LevelCrate => ({ x: TOWER.x, z: TOWER.z, w: 2, d: 2, h: 5, m: 3, label: `TRAMO ${k + 1}`, color: TC, kind: 'tcfix', fixed: true })),
    { x: TOWER.x, z: TOWER.z, w: 2.2, d: 2.2, h: 2.5, m: 4, label: 'CABEZA', color: TC, kind: 'tcfix', top: true },
    { x: TOWER.x + 1.1 + 12, z: TOWER.z, w: 24, d: 1.2, h: 1.4, m: 5, y: 19.5, label: 'PLUMA', color: TC, kind: 'tcfix', top: true },
    { x: TOWER.x - 1.1 - 4, z: TOWER.z, w: 8, d: 1.2, h: 1.2, m: 3, y: 19.5, label: 'CONTRAPLUMA', color: TC, kind: 'tcfix', top: true },
    { x: TOWER.x - 1.1 - 7, z: TOWER.z, w: 2, d: 1.2, h: 1.6, m: 6, y: 20.7, label: 'CONTRAPESO', color: '#8f969c', kind: 'tcfix', top: true },
    { x: TOWER.x, z: 24.6, w: 2.8, d: 2.6, h: 0.3, m: 1, y: 16.7, label: 'CARRIL', color: '#5b6168', kind: 'tcfix', rail: true },
    ...[0, 1].map((k): LevelCrate => ({ x: 36 + 4 * k, z: 11, w: 2, d: 2, h: 5, m: 3, label: `NUEVO ${k + 1}`, color: TC, kind: 'tcnew' })),
  ],
  zones: [],
  env: 'urban', seed: 35139,
};

export const SPECIAL_LEVELS: Level[] = [OVERTURNED, RIVER_CAR, TOWER_BUILD, TOWER_CLIMB];
