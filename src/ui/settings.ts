// Ajustes del jugador (fase 11): calidad gráfica y sonido; fase 21: recuadro del gancho, vibración, ayudas, modo
// experto y tamaño del HUD. Se guardan en localStorage; ?calidad=bajo|medio|alto en
// la URL manda sobre lo guardado (para comparar). Sin three.js, para poder probarlo.

export type Quality = 'bajo' | 'medio' | 'alto';
export const QUALITIES: Quality[] = ['bajo', 'medio', 'alto'];

export interface QualitySpec {
  /** antialias del renderer (no se puede cambiar en marcha: cambiar la calidad recarga la página) */
  antialias: boolean;
  /** tope de la escala de píxel (devicePixelRatio se recorta a esto) */
  prMax: number;
  /** escala de píxel mínima: en bajo se dibuja por debajo de la resolución de la pantalla */
  prScale: number;
  /** sombras; 0 = sin sombras */
  shadowMap: number;
}

/** alto = lo de siempre (60 fps en la laptop de Jesús); medio y bajo para equipos más justos. */
export const QUALITY: Record<Quality, QualitySpec> = {
  alto: { antialias: true, prMax: 1.5, prScale: 1, shadowMap: 2048 },
  medio: { antialias: true, prMax: 1, prScale: 1, shadowMap: 1024 },
  bajo: { antialias: false, prMax: 1, prScale: 0.75, shadowMap: 0 },
};

export interface Settings {
  calidad: Quality;
  /** sonido encendido (tecla N) */
  sonido: boolean;
  /** volumen 0…1 */
  volumen: number;
  /** Fase 21: recuadro con la cámara del gancho */
  recuadro: boolean;
  /** Fase 21: vibración del mando */
  vibracion: boolean;
  /** Fase 21: ayudas (plomada, marca de la carga, radios) */
  ayudas: boolean;
  /** Fase 21: modo experto (sin LMI ni capacidad en el HUD, sin ayudas) */
  experto: boolean;
  /** Fase 21: tamaño del HUD (1 = el de siempre) */
  hud: number;
  /** Fase 22: todo desbloqueado (sin licencias) */
  desbloquear: boolean;
  /** Fase 23: voz del señalero (síntesis de voz del navegador) */
  voz: boolean;
  /** Fase 37: radio de la cabina (música generada) y su volumen 0…1 */
  radio: boolean;
  radioVol: number;
}

/** Tamaños del HUD que se pueden elegir */
export const HUD_SIZES = [0.8, 1, 1.25, 1.5];

const STORE = 'gruas-ajustes';
export const DEFAULTS: Settings = { calidad: 'alto', sonido: true, volumen: 0.6, recuadro: false, vibracion: true, ayudas: false, experto: false, hud: 1, desbloquear: false, voz: false, radio: false, radioVol: 0.5 };

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

function isQuality(v: unknown): v is Quality {
  return typeof v === 'string' && (QUALITIES as string[]).includes(v);
}

/** Ajustes guardados (los que falten o estén mal, por defecto) y ?calidad= de la URL. */
/**
 * Fase 32: celular o tableta (pantalla táctil sin ratón): sin ajustes guardados, la calidad por defecto es baja (la
 * calidad adaptativa de la fase 15 baja la resolución además si hace falta)
 */
export const isMobile = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

export function loadSettings(search = typeof location !== 'undefined' ? location.search : '', raw?: string | null, mobile = isMobile()): Settings {
  let saved: Partial<Settings> = {};
  try {
    const txt = raw !== undefined ? raw : localStorage.getItem(STORE);
    saved = JSON.parse(txt || '{}') || {};
  } catch { /* sin almacenamiento o dañado: por defecto */ }
  const s: Settings = {
    calidad: isQuality(saved.calidad) ? saved.calidad : mobile ? 'bajo' : DEFAULTS.calidad,
    sonido: typeof saved.sonido === 'boolean' ? saved.sonido : DEFAULTS.sonido,
    volumen: typeof saved.volumen === 'number' && saved.volumen >= 0 && saved.volumen <= 1 ? saved.volumen : DEFAULTS.volumen,
    recuadro: bool(saved.recuadro, DEFAULTS.recuadro),
    vibracion: bool(saved.vibracion, DEFAULTS.vibracion),
    ayudas: bool(saved.ayudas, DEFAULTS.ayudas),
    experto: bool(saved.experto, DEFAULTS.experto),
    hud: typeof saved.hud === 'number' && HUD_SIZES.includes(saved.hud) ? saved.hud : DEFAULTS.hud,
    desbloquear: bool(saved.desbloquear, DEFAULTS.desbloquear),
    voz: bool(saved.voz, DEFAULTS.voz),
    radio: bool(saved.radio, DEFAULTS.radio),
    radioVol: typeof saved.radioVol === 'number' && saved.radioVol >= 0 && saved.radioVol <= 1 ? saved.radioVol : DEFAULTS.radioVol,
  };
  const q = new URLSearchParams(search).get('calidad');
  if (isQuality(q)) s.calidad = q;
  return s;
}

export function saveSettings(s: Settings) {
  try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* sin almacenamiento: no pasa nada */ }
}

/** Escala de píxel para una calidad (prOverride = ?pr= de la URL). */
export function pixelRatio(q: Quality, dpr: number, prOverride?: number) {
  if (prOverride) return prOverride;
  const Q = QUALITY[q];
  return Math.min(dpr, Q.prMax) * Q.prScale;
}

/**
 * Contador de fps y tiempos (fase 13): en desarrollo siempre; en la versión publicada solo con ?fps=1
 * (?fps=0 lo quita también en desarrollo).
 */
export function showFps(dev: boolean, search: string) {
  const v = new URLSearchParams(search).get('fps');
  return v === null ? dev : v !== '0';
}

/** Parámetros de la URL que se conservan al cambiar de nivel, de grúa o volver al menú (fase 13: ?fps=) */
export function stickyParams(search: string) {
  const v = new URLSearchParams(search).get('fps');
  return v === null ? [] : [['fps', v] as [string, string]];
}
