import RAPIER from '@dimforge/rapier3d-compat';
import type { V3 } from '../crane/pose';
import type { Load } from './world';

// Fase 34: cargas difíciles. Sin three.js. Lo que tiene estado va en `Works` (una por mundo) y entra en las
// instantáneas: el líquido de los depósitos, la barcaza y las juntas de la tubería. Datos del juego (la fase no trae
// medidas): ver Decisiones en CLAUDE.md.

const G = 9.81;

/**
 * Líquido de un depósito como péndulo interno (no fluidos): una masa `m` que se mueve en horizontal dentro del
 * depósito, unida a él por un resorte de pulsación `w` (el primer modo del oleaje) con amortiguamiento `zeta`, hasta
 * `umax` m del centro, a `h` m sobre el centro del depósito. El cuerpo de Rapier lleva el resto de la masa (la carga
 * sigue pesando lo mismo en los datos, el LMI y la tensión); el líquido le pasa su peso y la fuerza del resorte en el
 * punto donde está, así que lo empuja y lo ladea.
 */
/** `spill`: desplazamiento (m) desde el que rebosa (el depósito va casi lleno) */
export interface SloshDef { m: number; w: number; zeta: number; umax: number; h: number; spill: number }

/** Desplazamiento del líquido desde el que rebosa (m): con el giro a fondo y parando en seco se llega a ~0,12; en fino, ~0,03 */
export const SPILL_AT = 0.08;

/** Pulsación del primer modo de oleaje de un depósito de largo `len` y líquido de alto `depth` (m) */
export const sloshOmega = (len: number, depth: number) => Math.sqrt(((Math.PI * G) / len) * Math.tanh((Math.PI * depth) / len));

/**
 * Estado del líquido (marco del mundo, en planta): posición y velocidad de la masa que se mueve. `p` null = todavía
 * no se ha colocado (se pone en el centro del depósito, con su velocidad).
 */
export interface SloshState { i: number; def: SloshDef; p: { x: number; z: number } | null; v: { x: number; z: number } }


/** Desplazamiento del líquido respecto del centro del depósito (m, planta) */
export function sloshOffset(s: SloshState, body: RAPIER.RigidBody) {
  const c = body.translation();
  return s.p ? { x: s.p.x - c.x, z: s.p.z - c.z } : { x: 0, z: 0 };
}

/**
 * Un paso del líquido (antes del paso del mundo): el resorte con la posición y la velocidad del depósito de ahora
 * (sin derivar aceleraciones: con la aceleración medida, colgando del cable, se realimentaba y se disparaba), Euler
 * semiimplícito, y las fuerzas sobre el depósito. Devuelve true si el líquido acaba de llegar al borde (rebosa).
 */
export function sloshStep(s: SloshState, body: RAPIER.RigidBody, dt: number): boolean {
  const d = s.def, c = body.translation(), vt = body.linvel();
  // addForceAtPoint también suma un par, y resetForces (cada paso, en Physics) no borra los pares: aquí sí
  body.resetTorques(false);
  // sin colocar, o la carga saltó (reponer con X, instantánea de otra partida): en el centro, con el depósito
  if (!s.p || Math.hypot(s.p.x - c.x, s.p.z - c.z) > 2 * d.umax + 1) { s.p = { x: c.x, z: c.z }; s.v = { x: vt.x, z: vt.z }; }
  const before = Math.hypot(s.p.x - c.x, s.p.z - c.z);
  const ux = s.p.x - c.x, uz = s.p.z - c.z, rx = s.v.x - vt.x, rz = s.v.z - vt.z;
  const w2 = d.w * d.w, cd = 2 * d.zeta * d.w;
  const ax = -w2 * ux - cd * rx, az = -w2 * uz - cd * rz;
  s.v.x += ax * dt; s.v.z += az * dt;
  s.p.x += s.v.x * dt; s.p.z += s.v.z * dt;
  // contra la pared: se queda en el borde (el depósito se mueve en este paso con su velocidad) y pierde la velocidad
  // relativa hacia fuera
  const nx0 = s.p.x - (c.x + vt.x * dt), nz0 = s.p.z - (c.z + vt.z * dt), ul = Math.hypot(nx0, nz0);
  if (ul > d.umax) {
    const nx = nx0 / ul, nz = nz0 / ul;
    s.p.x = c.x + vt.x * dt + nx * d.umax; s.p.z = c.z + vt.z * dt + nz * d.umax;
    const out = (s.v.x - vt.x) * nx + (s.v.z - vt.z) * nz;
    if (out > 0) {
      // el golpe contra la pared se lo lleva el depósito (se conserva el momento)
      s.v.x -= out * nx; s.v.z -= out * nz;
      body.applyImpulseAtPoint({ x: d.m * out * nx, y: 0, z: d.m * out * nz }, { x: c.x + nx * d.umax, y: c.y + d.h, z: c.z + nz * d.umax }, true);
    }
  }
  // el depósito recibe la reacción del resorte y el peso del líquido, en el punto donde está el líquido
  body.addForceAtPoint({ x: -d.m * ax, y: -d.m * G, z: -d.m * az }, { x: c.x + ux, y: c.y + d.h, z: c.z + uz }, true);
  return Math.min(ul, d.umax) >= d.spill && before < d.spill;
}

/**
 * Barcaza con olas: caja cinemática que sube y baja (`heave` m), cabecea (`pitch` rad, alrededor de z: la barcaza va a
 * lo largo de x) y balancea (`roll` rad) con periodo `period` s. Su cubierta media está a `y` m.
 */
export interface BargeDef { x: number; z: number; w: number; d: number; h: number; y: number; heave: number; pitch: number; roll: number; period: number }

/** Pose de la barcaza en el instante t (función del reloj: determinista) */
export function bargePose(b: BargeDef, t: number): { t: V3; q: { x: number; y: number; z: number; w: number } } {
  const w = (2 * Math.PI) / b.period;
  const y = b.y - b.h / 2 + b.heave * Math.sin(w * t);
  // todo empieza en 0 (la barcaza nivelada a la altura media), así el primer paso no da un salto
  const pz = b.pitch * Math.sin(w * t), rx = b.roll * Math.sin(w * 0.73 * t);
  // cabeceo alrededor de z y balanceo alrededor de x (pequeños): q = qz·qx
  const cz = Math.cos(pz / 2), sz = Math.sin(pz / 2), cx = Math.cos(rx / 2), sx = Math.sin(rx / 2);
  return { t: { x: b.x, y, z: b.z }, q: { w: cz * cx, x: cz * sx, y: sz * sx, z: sz * cx } };
}

/**
 * Fase 35: lo que se saca del río. Sumergida (fracción `sub` de su alto bajo la superficie del agua), el agua la frena
 * (WATER_DRAG por segundo de su velocidad) y se le mete agua hasta `WATER_K`·masa; fuera, escurre a WATER_DRAIN t/s.
 * El agua de dentro pesa lo que no compensa el empuje: agua·(1 − sub).
 */
export const WATER_DRAG = 2, WATER_K = 0.8, WATER_FILL = 0.6, WATER_DRAIN = 0.06;

/** Fracción del alto de la carga bajo el agua (0 fuera del agua) */
export function submerged(l: Load, softs: { kind: string; x: number; z: number; w: number; d: number; y?: number }[]) {
  const c = l.body.translation();
  const s = softs.find((q) => q.kind === 'water' && Math.abs(c.x - q.x) < q.w / 2 && Math.abs(c.z - q.z) < q.d / 2);
  if (!s) return 0;
  const bottom = c.y - l.half.y;
  return Math.max(0, Math.min(1, ((s.y ?? 0) - bottom) / (2 * l.half.y)));
}

/** Un paso del agua de una carga: devuelve el agua de dentro (t) después del paso */
export function waterStep(l: Load, water: number, sub: number, dt: number) {
  const b = l.body, v = b.linvel(), m = b.mass();
  if (sub > 0) {
    b.addForce({ x: -WATER_DRAG * m * sub * v.x, y: -WATER_DRAG * m * sub * v.y, z: -WATER_DRAG * m * sub * v.z }, true);
  }
  const max = WATER_K * l.mass;
  water = sub > 0.4 ? Math.min(max, water + WATER_FILL * dt) : Math.max(0, water - WATER_DRAIN * dt);
  if (water > 0) b.addForce({ x: 0, y: -water * G * (1 - sub), z: 0 }, true);
  return water;
}

/** Fase 35, trepado: velocidad de la jaula (m/s) */
export const CLIMB_V = 0.25;
/** Segundos que tarda el tramo nuevo en entrar de lado en el hueco */
export const SLIDE_T = 4;

/** Juntas de la tubería por tramos: revolución alrededor de z (se dobla en vertical) con un resorte que la endereza */
export const PIPE_K = 90, PIPE_D = 60, PIPE_LIM = 0.35, PIPE_GAP = 0.04;

/** Une dos tramos de tubería (a lo largo de x) por sus extremos */
export function linkPipe(world: RAPIER.World, a: Load, b: Load) {
  const j = world.createImpulseJoint(
    RAPIER.JointData.revolute({ x: a.half.x + PIPE_GAP / 2, y: 0, z: 0 }, { x: -b.half.x - PIPE_GAP / 2, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }),
    a.body, b.body, true,
  ) as RAPIER.RevoluteImpulseJoint;
  j.setContactsEnabled(false);
  j.setLimits(-PIPE_LIM, PIPE_LIM);
  j.configureMotorPosition(0, PIPE_K, PIPE_D);
  return j;
}

/** Ángulo entre los ejes x de dos cuerpos (lo que se dobla la junta), rad */
export function bendAngle(a: RAPIER.RigidBody, b: RAPIER.RigidBody) {
  const ax = rotX(a.rotation()), bx = rotX(b.rotation());
  return Math.acos(Math.max(-1, Math.min(1, ax.x * bx.x + ax.y * bx.y + ax.z * bx.z)));
}
/** Eje x del cuerpo en el mundo */
function rotX(q: { x: number; y: number; z: number; w: number }): V3 {
  return { x: 1 - 2 * (q.y * q.y + q.z * q.z), y: 2 * (q.x * q.y + q.w * q.z), z: 2 * (q.x * q.z - q.w * q.y) };
}

/**
 * Centro de masas descentrado: propiedades de masa de una caja con el centro de masas en `cog` (marco de la carga).
 * Inercia de la caja entera alrededor de su centro (aproximación: no se mueve con el centro de masas).
 */
export function boxMass(m: number, half: V3, cog: V3) {
  const sx = 2 * half.x, sy = 2 * half.y, sz = 2 * half.z;
  return {
    m, com: { ...cog },
    I: { x: (m * (sy * sy + sz * sz)) / 12, y: (m * (sx * sx + sz * sz)) / 12, z: (m * (sx * sx + sy * sy)) / 12 },
  };
}

/** Punto de enganche más cercano al gancho en planta (marco de la carga), o −1 si ninguno a menos de `r` m */
export function nearestPick(picks: { x: number; z: number }[], local: { x: number; z: number }, r: number) {
  let best = -1, bd = r;
  picks.forEach((p, i) => {
    const d = Math.hypot(p.x - local.x, p.z - local.z);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

/** Largo de la cadena del punto de enganche (del fondo del gancho a la argolla), m */
export const PICK_LEN = 1.2;

/** Balancín de varios puntos (fase 34, accesorio): puntos de cuelgue a lo largo de su eje x */
export const spreaderDrops = (half: V3) => [-(half.x - 0.2), 0, half.x - 0.2];
