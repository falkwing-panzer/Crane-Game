import type { Level, LevelBox } from './levels';

// Fase 37: obra nevada. Agarre del suelo, peso del hielo y medidas del juego: en CLAUDE.md para revisarlos.

const B = (x: number, z: number, w: number, d: number, h: number, kind: LevelBox['kind'] = 'building', color?: string): LevelBox =>
  ({ x, z, w, d, h, kind, ...(color ? { color } : {}) });
const NO_FIT = 'Demasiado grande para esta obra';

/** 40. Obra nevada: llevar los palés helados colgados, conduciendo sobre hielo */
export const SNOW_SITE: Level = {
  name: 'Obra nevada', type: 'Clima', par: 600, wind: [3, 2, 0], ground: '#dfe3e6',
  cranes: ['medium'], rec: 'medium',
  why: { small: 'Capacidad insuficiente para llevar carga', large: 'Demasiado pesada para el suelo helado (aproximación del juego)', rt: 'Sin cadenas para el hielo (aproximación del juego)', xl: NO_FIT, at300: NO_FIT, at450: NO_FIT, at650: NO_FIT, crawler: NO_FIT, lr: NO_FIT, sk: 'No lleva carga colgada' },
  start: { x: 18, z: 28, h: 0 },
  hard: true, snow: true, ice: 0.3,
  brief: 'Nevó toda la noche y el suelo está helado. Lleva los dos palés de ladrillo al otro lado de la obra con la carga colgada (sin estabilizadores). Sobre el hielo la grúa tarda mucho más en frenar, y la carga se balancea. Además, el hielo pesa: los palés pesan más de lo que dice su etiqueta.',
  tips: ['Recoge el palé con la pluma corta y empinada, súbelo un poco y conduce despacio (Shift).',
    'Suelta la marcha mucho antes de llegar: sobre hielo la grúa sigue deslizando.',
    'Mira la tensión del cable: el hielo añade casi media tonelada a cada palé.'],
  boxes: [B(48, 10, 6, 4, 2.8, 'shelter', '#9aa7b0'), B(48, 46, 6, 4, 2.8, 'shelter', '#9aa7b0'), B(60, 20, 1, 6, 1.2, 'wall', '#c9ccce')],
  crates: [
    { x: 28, z: 21, w: 1.2, d: 1.2, h: 1.2, m: 2.4, declared: 2, label: 'PALÉ 1', color: '#c9b9a8', kind: 'pallet' },
    { x: 28, z: 35, w: 1.2, d: 1.2, h: 1.2, m: 2.4, declared: 2, label: 'PALÉ 2', color: '#c9b9a8', kind: 'pallet' },
  ],
  zones: [{ x: 72, z: 28, w: 5, d: 5, y: 0, label: 'ACOPIO' }],
  env: 'forest', seed: 37140,
};

export const WINTER_LEVELS: Level[] = [SNOW_SITE];
