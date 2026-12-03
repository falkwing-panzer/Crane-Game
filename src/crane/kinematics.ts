import type { CraneSpec } from './cranes';
import { towerHead, towerPivot, towerTip } from './tower';

export interface CraneState {
  /** Giro de la superestructura (rad). Positivo = antihorario visto desde arriba. */
  slew: number;
  /** Ángulo de la pluma sobre la horizontal (rad) */
  ang: number;
  /** Largo de pluma, del pie a la cabeza (m) */
  Lb: number;
  /** Largo de cable de la cabeza al gancho (m) */
  cable: number;
  /** Velocidades actuales (con rampa) */
  v: { slew: number; ang: number; Lb: number; cable: number; jib: number };
  /** Estabilizadores: avance 0 (recogidos) … 1 (apoyados) y objetivo (outS / outT de la referencia) */
  out: number;
  outT: 0 | 1;
  /** Inclinación incipiente al vuelco (rad) y su velocidad (phi / phiV de la referencia) */
  phi: number;
  phiV: number;
  /** Arista de vuelco mientras phi > 0 (índice de tipEdge), −1 si no hay */
  edge: number;
  /** Portador en el mundo: origen del chasis (x, z) y rumbo h (rad, antihorario visto desde arriba; 0 = +x) */
  x: number;
  z: number;
  h: number;
  /**
   * Fase 18: suelo bajo el chasis (groundFit): altura del origen y pendiente del plano en el marco del chasis
   * (gb = dy/dx, + sube hacia delante; gc = dy/dz, + sube hacia la derecha). 0 en suelo plano.
   */
  gy: number;
  gb: number;
  gc: number;
  /** Irregularidad del suelo bajo el chasis (GroundFit.spread, m) */
  gspread: number;
  /** Velocidad de marcha (m/s, + adelante) y dirección (rad, + izquierda), como S.v y S.steer de la referencia */
  vd: number;
  steer: number;
  /** Giro acumulado de las ruedas (rad), solo para el dibujo */
  spin: number;
  /** Orugas: recorrido acumulado de la oruga izquierda (−z) y derecha (m), para el dibujo */
  trackL: number;
  trackR: number;
  /** Orugas: se está pulsando la dirección (mode() de la referencia: girar en el sitio también es "crawlMove") */
  turnKey: boolean;
  /** Suspensión (visual y en la pose): cabeceo y balanceo (rad) con sus velocidades */
  sus: { pitch: number; bank: number; vp: number; vb: number };
  /** Lastre: avance del montaje 0…1 y objetivo (cwS / cwT de la referencia) */
  cw: number;
  cwT: 0 | 1;
  /** Arriostramiento en Y: avance 0…1 y objetivo (yg / ygT de la referencia) */
  yg: number;
  ygT: 0 | 1;
  /** Plumín abatible (AT 650-8): avance del montaje 0…1 y objetivo (jg / jgT de la referencia) */
  jg: number;
  jgT: 0 | 1;
  /** Ángulo del plumín respecto de la pluma (rad, + hacia abajo): ángulo absoluto = ang − jibRel (referencia) */
  jibRel: number;
  /** Grúa torre (SK 60): avance del montaje 0 (plegada) … 1 (montada) y objetivo (er / erT de la referencia) */
  er: number;
  /** Fase 34: segundos que faltan para terminar de cambiar los ramales (0 = no se cambian) y ramales nuevos */
  rv?: number; rvF?: number;
  erT: 0 | 1;
}

export interface CraneInput {
  slew: number; // +1 izquierda (A), -1 derecha (D)
  luff: number; // +1 sube (W)
  tele: number; // +1 extiende (E)
  hoist: number; // +1 baja gancho (F), -1 sube (R)
  fine: boolean;
  /** Radio del superlift: +1 alejar (L), −1 acercar (K) */
  sl?: number;
  /** Plumín: +1 bajar (G), −1 subir (T) (jd − ju de la referencia) */
  jib?: number;
  /** Cuerdas guía (fase 26): +1 girar la carga a la izquierda (Z), −1 a la derecha (U) */
  guide?: number;
}

/** Límites que impone el LMI en un paso (ver guard en step() de la referencia). */
export interface StepLimits {
  /** LMI estático con el estado actual de S */
  lmi: (S: CraneState) => number;
  /** LMI al empezar el paso: se permite cualquier movimiento que no lo haga subir por encima de 1 */
  L0: number;
  /** Fase 34: velocidad del cabrestante respecto de la de siempre (menos ramales, más rápido) */
  hoistK?: number;
  /** No dejar subir la carga (la carga enganchada supera la capacidad aquí) */
  noHoistUp: boolean;
  /** Grúa inclinada (phi > 0): solo se permiten movimientos que la recuperan */
  tilted: boolean;
  /** Largo máximo de pluma permitido ahora (sin Y-guy tensado: yguy.teleMax) */
  teleMax?: number;
  /** ¿El giro deja la superestructura (bandeja del superlift) tocando algo? Si es así, se deshace */
  slewBlocked?: (S: CraneState) => boolean;
  /**
   * Choque del plumín o de la torre y su pluma (boomHit de la referencia, más el suelo): cuánto toca (0 = libre). Si al final del paso toca
   * y toca más que al principio, se deshace todo el paso (como Object.assign(S, prev) de la referencia); así un
   * movimiento que lo aleja sigue permitido.
   */
  jibHit?: (S: CraneState) => number;
  /** Se deshizo el paso por un choque del plumín */
  onHit?: () => void;
}

export const CABLE_MIN = 1.2;
export const CABLE_MAX = 70;
/** Largo máximo de cable: 70 m, o hasta 3 m bajo el suelo si la punta está más alta (la referencia: punta + 3) */
export const cableMax = (T: CraneSpec, S: TipState) => Math.max(CABLE_MAX, tipPos(T, S).y + 3);
const RAMP = 0.4; // s para llegar a velocidad plena
const FINE = 0.3; // factor de mando fino (igual que la referencia)
/** Lo que se levanta el chasis con los estabilizadores apoyados (lift() de la referencia) */
export const OUT_LIFT = 0.3;

export function initialState(T: CraneSpec): CraneState {
  const S: CraneState = {
    // la referencia empieza las orugas con la pluma a 70°
    // orugas: gancho a 4 m del suelo como la referencia (S.L = punta − 4); las de ruedas conservan los 4 m
    // de cable de la fase 0
    slew: 0, ang: (T.crawler ? 70 : 40) * Math.PI / 180, Lb: T.boom.min,
    cable: T.crawler ? Math.max(4, T.pivH + T.boom.min * Math.sin(70 * Math.PI / 180) - 4 - 1.5) : 4, v: { slew: 0, ang: 0, Lb: 0, cable: 0, jib: 0 },
    out: 0, outT: 0, phi: 0, phiV: 0, edge: -1,
    x: 0, z: 0, h: 0, gy: 0, gb: 0, gc: 0, gspread: 0, vd: 0, steer: 0, spin: 0, trackL: 0, trackR: 0, turnKey: false, sus: { pitch: 0, bank: 0, vp: 0, vb: 0 },
    cw: 0, cwT: 0, yg: 0, ygT: 0,
    jg: 0, jgT: 0, jibRel: 20 * Math.PI / 180, // la referencia empieza con jibRel = 20°
    er: 0, erT: 0,
  };
  // grúa torre: pluma horizontal, carro adentro y cable colgando de la punta de la torre plegada (S.L = punta − 4,
  // al menos 1,5 m, como la referencia)
  if (T.tower) {
    S.ang = 0;
    S.Lb = T.boom.min;
    S.cable = Math.max(1.5, tipPos(T, S).y - 4);
  }
  return S;
}

function ramp(vel: number, cmd: number, vmax: number, dt: number) {
  const acc = vmax / RAMP;
  return vel + Math.max(-acc * dt, Math.min(acc * dt, cmd * vmax - vel));
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Un paso de los mandos de la grúa. Con `lim`, cada movimiento que deja el LMI en 100 % o más y además
 * lo aumenta se deshace y su velocidad queda en 0 (guard de la referencia). Devuelve true si hubo corte.
 */
export function stepCrane(T: CraneSpec, S: CraneState, inp: CraneInput, dt: number, lim?: StepLimits): boolean {
  const k = inp.fine ? FINE : 1;
  let cut = false;
  const prev = { slew: S.slew, ang: S.ang, Lb: S.Lb, jibRel: S.jibRel };
  const hit0 = lim?.jibHit && hitChecked(T, S) ? lim.jibHit(S) : 0;
  const guard = (apply: () => void, undo: () => void) => {
    apply();
    if (!lim) return true;
    const n = lim.lmi(S);
    if (n >= 1 && n > lim.L0 + 1e-6) { undo(); cut = true; return false; }
    return true;
  };

  // giro
  S.v.slew = ramp(S.v.slew, inp.slew, T.spd.slew * k, dt);
  if (lim?.tilted) S.v.slew *= 0.9;
  if (S.v.slew) {
    const o = S.slew;
    if (!guard(() => { S.slew += S.v.slew * dt; }, () => { S.slew = o; })) S.v.slew = 0;
    else if (lim?.slewBlocked?.(S)) { S.slew = o; S.v.slew = 0; }
  }
  // pluma (inclinada: solo subir)
  S.v.ang = ramp(S.v.ang, inp.luff, T.spd.luff * k, dt);
  if (lim?.tilted) S.v.ang = Math.max(0, S.v.ang);
  if (S.v.ang) {
    const o = S.ang;
    if (!guard(() => { S.ang = clamp(S.ang + S.v.ang * dt, T.boom.angMin, T.boom.angMax); }, () => { S.ang = o; })) S.v.ang = 0;
    if (S.ang === T.boom.angMin || S.ang === T.boom.angMax) S.v.ang = 0;
  }
  // telescopio (inclinada: solo recoger)
  S.v.Lb = ramp(S.v.Lb, inp.tele, T.spd.tele * k, dt);
  if (lim?.tilted) S.v.Lb = Math.min(0, S.v.Lb);
  if (S.v.Lb) {
    const o = S.Lb;
    // tope de largo (Y-guy): si ya está más afuera, solo se puede recoger
    const max = Math.max(o, Math.min(T.boom.max, lim?.teleMax ?? Infinity));
    if (!guard(() => { S.Lb = clamp(S.Lb + S.v.Lb * dt, T.boom.min, max); }, () => { S.Lb = o; })) S.v.Lb = 0;
    if (S.Lb === T.boom.min || S.Lb === max) S.v.Lb = 0;
  }
  // plumín abatible (T/G): con el guard del LMI; inclinada, solo subirlo
  const jd = T.jibDef;
  if (jd && jibOn(T, S)) {
    S.v.jib = ramp(S.v.jib, inp.jib ?? 0, jd.spd * k, dt);
    if (lim?.tilted) S.v.jib = Math.min(0, S.v.jib);
    if (S.v.jib) {
      const o = S.jibRel;
      if (!guard(() => { S.jibRel = clamp(S.jibRel + S.v.jib * dt, jd.relMin, jd.relMax); }, () => { S.jibRel = o; })) S.v.jib = 0;
      if (S.jibRel === jd.relMin || S.jibRel === jd.relMax) S.v.jib = 0;
    }
  } else S.v.jib = 0;
  // choque del plumín con el entorno o el suelo: se deshace el paso
  if (lim?.jibHit && hitChecked(T, S)) {
    const h = lim.jibHit(S);
    if (h > 0 && h > hit0 + 1e-9) {
      Object.assign(S, prev);
      S.v.slew = S.v.ang = S.v.Lb = S.v.jib = 0;
      lim.onHit?.();
    }
  }
  // cable: subir la carga (hoist < 0) se corta si la carga supera la capacidad
  let hoist = inp.hoist;
  if (hoist < 0 && lim?.noHoistUp) { hoist = 0; S.v.cable = Math.max(0, S.v.cable); cut = true; }
  S.v.cable = ramp(S.v.cable, hoist, T.spd.hoist * k * (lim?.hoistK ?? 1), dt);
  S.cable += S.v.cable * dt;
  if (S.cable <= CABLE_MIN) { S.cable = CABLE_MIN; if (S.v.cable < 0) S.v.cable = 0; }
  const cmax = cableMax(T, S);
  if (S.cable >= cmax) { S.cable = cmax; if (S.v.cable > 0) S.v.cable = 0; }
  return cut;
}

/** Avance de los estabilizadores hacia su objetivo en T.out.t segundos (como la referencia). */
export function stepOutriggers(T: CraneSpec, S: CraneState, dt: number) {
  const t = T.out?.t ?? 1;
  S.out += clamp(S.outT - S.out, -dt / t, dt / t);
}

/** Altura que se levanta el chasis: empieza cuando los gatos tocan el suelo (outS > 0,5). */
export function carrierLift(S: Pick<CraneState, 'out'>) {
  return S.out > 0.5 ? ((S.out - 0.5) / 0.5) * OUT_LIFT : 0;
}

/** Distancia horizontal del centro de giro a la cabeza (como reach() de la referencia, sin plumín). */
export function headReach(T: CraneSpec, S: Pick<CraneState, 'ang' | 'Lb'>) {
  return T.foot + S.Lb * Math.cos(S.ang);
}

/**
 * Posición de la cabeza de pluma en el marco del chasis apoyado en el suelo (y arriba; chasis a lo largo de +x).
 * La elevación por estabilizadores y la inclinación se aplican después con carrierPose().
 */
export function headPos(T: CraneSpec, S: Pick<CraneState, 'slew' | 'ang' | 'Lb'> & { er?: number }) {
  if (T.tower) return towerHead(T, { ...S, er: S.er ?? 0 });
  const r = headReach(T, S);
  return {
    x: T.piv + r * Math.cos(S.slew),
    y: T.pivH + S.Lb * Math.sin(S.ang),
    z: -r * Math.sin(S.slew),
  };
}

/** Se miran los choques de la pluma con el entorno: plumín montado o grúa torre montada (boomHit de la referencia). */
export const hitChecked = (T: CraneSpec, S: Pick<CraneState, 'jg' | 'er'>) => jibOn(T, S) || (!!T.tower && S.er >= 1);

/** Lo que hace falta del estado para la punta del cable (er solo en la grúa torre) */
export type TipState = Pick<CraneState, 'slew' | 'ang' | 'Lb' | 'jg' | 'jibRel'> & { er?: number };

/** Plumín montado y tensado (la referencia pone T.jib al llegar jg a 1). */
export const jibOn = (T: CraneSpec, S: Pick<CraneState, 'jg'>) => !!T.jibDef && S.jg >= 1;

/**
 * Punta donde cuelga el cable (tipPos de la referencia), en el mismo marco que headPos: la cabeza o, con el plumín
 * montado, el extremo del plumín (largo jibDef.len desde la cabeza, ángulo absoluto ang − jibRel).
 */
export function tipPos(T: CraneSpec, S: TipState) {
  if (T.tower) return towerTip(T, { ...S, er: S.er ?? 0 });
  const hd = headPos(T, S);
  if (!jibOn(T, S)) return hd;
  const J = T.jibDef!.len, ja = S.ang - S.jibRel, r = J * Math.cos(ja);
  return { x: hd.x + r * Math.cos(S.slew), y: hd.y + J * Math.sin(ja), z: hd.z - r * Math.sin(S.slew) };
}

/**
 * Pie de la pluma (pivotPos de la referencia) en el marco del chasis apoyado: el bulón a `foot` del centro de giro y a
 * `pivH`; en la grúa torre, la punta de la torre. Lo usan las líneas eléctricas (pie → cabeza → punta → gancho).
 */
export function boomFoot(T: CraneSpec, S: Pick<CraneState, 'slew' | 'ang'> & { er?: number }) {
  if (T.tower) return towerPivot(T, { ...S, er: S.er ?? 0 });
  return { x: T.piv + T.foot * Math.cos(S.slew), y: T.pivH, z: -T.foot * Math.sin(S.slew) };
}
