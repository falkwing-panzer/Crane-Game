import RAPIER from '@dimforge/rapier3d-compat';
import type { V3 } from '../crane/pose';
import type { Load } from './world';
import { CLIMB_V, SLIDE_T, bargePose, linkPipe, sloshStep, submerged, waterStep, type BargeDef, type SloshDef, type SloshState } from './hard';
import type { SoftZone } from '../crane/terrain';

// Fase 33: accesorios del gancho. Un accesorio es una carga más (kind = su tipo, `tool`): se engancha y se suelta con
// el gancho como cualquier carga (cambiarlos es dejar uno apoyado en el suelo y enganchar otro), cuelga con una
// eslinga corta y su masa cuenta en la tensión y en el LMI. La tecla de accesorio (I) lo maneja: abrir / cerrar la
// almeja o la pinza, encender / apagar el imán o el vibrohincador. La bola no tiene mando.
// Datos (masas y medidas) del juego, no de la referencia: ver Decisiones en CLAUDE.md.

export type ToolKind = 'ball' | 'clam' | 'magnet' | 'grapple' | 'vibro' | 'spreader';
export const TOOL_KINDS: ToolKind[] = ['ball', 'clam', 'magnet', 'grapple', 'vibro', 'spreader'];
export const isTool = (kind: string | undefined): kind is ToolKind => TOOL_KINDS.includes(kind as ToolKind);

/** Masa (t), medias medidas (m) y lo que levanta (t) de cada accesorio */
export const TOOLS: Record<ToolKind, { m: number; half: V3; lift: number }> = {
  ball: { m: 3, half: { x: 0.6, y: 0.6, z: 0.6 }, lift: 0 },
  clam: { m: 2.4, half: { x: 1.0, y: 0.8, z: 0.7 }, lift: 4 },
  magnet: { m: 1.8, half: { x: 0.8, y: 0.25, z: 0.8 }, lift: 5 },
  grapple: { m: 1.2, half: { x: 0.9, y: 0.45, z: 0.5 }, lift: 8 },
  vibro: { m: 3.5, half: { x: 0.6, y: 0.9, z: 0.6 }, lift: 12 },
  // fase 34: balancín de 15 m con tres puntos de cuelgue (tubería por tramos)
  spreader: { m: 1.5, half: { x: 7.4, y: 0.25, z: 0.25 }, lift: 20 },
};
/** Largo de la eslinga corta del accesorio (fondo del gancho a lo alto del accesorio) */
export const TOOL_SLING = 0.3;
/** Qué recoge cada accesorio */
const GRABS: Partial<Record<ToolKind, string[]>> = { magnet: ['scrap'], grapple: ['log', 'pipe'], vibro: ['pile'] };
/** Velocidad de la bola para romper las juntas de un bloque (m/s) y radio de lo que rompe un golpe (m) */
export const BREAK_V = 1.2, BREAK_R = 1.3;
/** Hincado: velocidad máxima de bajada del pilote vibrando (m/s) */
export const DRIVE_V = 0.35;

/** Lo que la física necesita para los accesorios (Physics la cumple) */
export interface ToolHost {
  world: RAPIER.World;
  loads: Load[];
  attached: Load | null;
  bodyPoint(b: RAPIER.RigidBody, x: number, y: number, z: number): V3;
}

/** Estado del accesorio de una grúa (va en las instantáneas) */
export class ToolState {
  on = false;
  grabbed: { load: Load; joint: RAPIER.ImpulseJoint }[] = [];
  /** Almeja: material dentro (t) */
  fill = 0;

  /** Masa que añade a la carga del gancho (lo recogido y el material) */
  extraMass() { return this.grabbed.reduce((a, g) => a + g.load.mass, 0) + this.fill; }

  /** Suelta todo lo recogido */
  drop(h: ToolHost) {
    for (const g of this.grabbed) h.world.removeImpulseJoint(g.joint, true);
    this.grabbed = [];
  }

  /** Une `load` al accesorio con una junta fija en la posición relativa de ahora */
  grab(h: ToolHost, tool: Load, load: Load) {
    const tp = tool.body.translation(), tq = tool.body.rotation(), lp = load.body.translation(), lq = load.body.rotation();
    // en el marco del accesorio: (q_t⁻¹)·(p_l − p_t) y q_t⁻¹·q_l
    const inv = { x: -tq.x, y: -tq.y, z: -tq.z, w: tq.w };
    const rel = rot(inv, { x: lp.x - tp.x, y: lp.y - tp.y, z: lp.z - tp.z });
    const fr = qmul(inv, lq);
    const j = h.world.createImpulseJoint(RAPIER.JointData.fixed(rel, fr, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }), tool.body, load.body, true);
    this.grabbed.push({ load, joint: j });
    load.body.wakeUp();
  }

  /** Fase 34 (balancín): cuelga `load` del punto `a` del accesorio con un cable al punto `b` de la carga */
  hang(h: ToolHost, tool: Load, load: Load, a: V3, b: V3) {
    const pa = h.bodyPoint(tool.body, a.x, a.y, a.z), pb = h.bodyPoint(load.body, b.x, b.y, b.z);
    const len = Math.max(0.3, Math.hypot(pa.x - pb.x, pa.y - pb.y, pa.z - pb.z));
    const j = h.world.createImpulseJoint(RAPIER.JointData.rope(len, a, b), tool.body, load.body, true);
    this.grabbed.push({ load, joint: j });
    load.body.wakeUp();
  }

  export(loads: Load[]) {
    return { on: this.on, fill: this.fill, grabbed: this.grabbed.map((g) => ({ load: loads.indexOf(g.load), joint: g.joint.handle })) };
  }
  import(s: ToolSnap | undefined, w: RAPIER.World, loads: Load[]) {
    this.on = s?.on ?? false;
    this.fill = s?.fill ?? 0;
    this.grabbed = (s?.grabbed ?? []).map((g) => ({ load: loads[g.load], joint: w.getImpulseJoint(g.joint) }));
  }
}
export interface ToolSnap { on: boolean; fill: number; grabbed: { load: number; joint: number }[] }

/** Lo que hay debajo del accesorio y puede recoger: el centro de lo más alto, a menos de `reach` m de su cara de abajo */
export function under(h: ToolHost, tool: Load, kinds: string[], reach: number, taken: Set<Load>) {
  const bot = h.bodyPoint(tool.body, 0, -tool.half.y, 0);
  let best: Load | null = null, bestY = -Infinity;
  for (const l of h.loads) {
    if (l === tool || taken.has(l) || !kinds.includes(l.kind ?? '')) continue;
    const p = l.body.translation();
    const top = p.y + Math.max(l.half.y, Math.min(l.half.x, l.half.z) * 0.5);
    const horiz = Math.hypot(p.x - bot.x, p.z - bot.z);
    if (horiz > Math.max(tool.half.x, tool.half.z) + 0.3 || bot.y - top > reach || top - bot.y > 0.6) continue;
    if (top > bestY) { bestY = top; best = l; }
  }
  return best;
}

/** Cargas que ya lleva alguna grúa (enganchadas o recogidas) */
export function takenBy(crew: { attached: Load | null; tool: ToolState }[]) {
  const s = new Set<Load>();
  for (const c of crew) { if (c.attached) s.add(c.attached); for (const g of c.tool.grabbed) s.add(g.load); }
  return s;
}

/** Cada paso: el imán encendido recoge la chatarra que tiene debajo, hasta lo que levanta */
export function stepMagnet(h: ToolHost, st: ToolState, crew: { attached: Load | null; tool: ToolState }[]) {
  const tool = h.attached;
  if (!tool || tool.kind !== 'magnet' || !st.on) return;
  const taken = takenBy(crew);
  for (let k = 0; k < 4; k++) {
    const l = under(h, tool, GRABS.magnet!, 0.5, taken);
    if (!l || st.extraMass() + l.mass > TOOLS.magnet.lift) return;
    st.grab(h, tool, l);
    taken.add(l);
  }
}

/** Accesorios que recogen al cerrar (pinza, vibrohincador): lo que hay debajo, si cabe */
export function grabOne(h: ToolHost, st: ToolState, crew: { attached: Load | null; tool: ToolState }[]) {
  const tool = h.attached!, kinds = GRABS[tool.kind as ToolKind];
  if (!kinds) return null;
  const l = under(h, tool, kinds, 0.6, takenBy(crew));
  if (!l || l.mass > TOOLS[tool.kind as ToolKind].lift) return null;
  st.grab(h, tool, l);
  return l;
}

// ── Obra: juntas de la estructura a derribar, material de la almeja y pilotes ──────────────────────────────────

export interface WallDef { x: number; z: number; cols: number; rows: number; bw: number; bh: number; bd: number; m: number; axis: 'x' | 'z' }
export interface MaterialDef { x: number; z: number; r: number; t: number }
export interface BoxDef { x: number; z: number; w: number; d: number; y: number }
/** Sitio de un pilote: círculo de radio r donde se hinca hasta `depth` m */
export interface PileSpot { x: number; z: number; r: number; depth: number }

/** Bloques de la estructura (carga, fila, columna) en el orden en que se añaden */
export function wallBlocks(w: WallDef) {
  const out: { x: number; y: number; z: number; row: number; col: number }[] = [];
  for (let r = 0; r < w.rows; r++) {
    for (let c = 0; c < w.cols; c++) {
      const off = (c - (w.cols - 1) / 2) * w.bw;
      out.push({ x: w.axis === 'x' ? w.x + off : w.x, z: w.axis === 'x' ? w.z : w.z + off, y: w.bh * (r + 0.5), row: r, col: c });
    }
  }
  return out;
}

/** Estado de la obra (lo lleva la grúa que creó el mundo; va en las instantáneas) */
export class Works {
  /** Juntas de la estructura: a = índice de carga o −1 (el suelo), b = índice de carga */
  joints: { a: number; b: number; j: RAPIER.ImpulseJoint }[] = [];
  anchor: RAPIER.RigidBody | null = null;
  material: MaterialDef | null = null;
  /** Material que queda en el montón, cargado en el camión y derramado (t) */
  left = 0; dumped = 0; spilled = 0;
  dump: BoxDef | null = null;
  /** Toneladas que caben (objetivo del nivel), para dibujar la carga del camión */
  dumpCap = 1;
  /** Sitios de los pilotes */
  piles: PileSpot[] = [];
  /** Bloques rotos por la bola (para el sonido y el HUD) */
  broken = 0;
  /** Fase 34: líquido de los depósitos, derrames, barcaza (índice de su carga) y juntas de la tubería */
  slosh: SloshState[] = [];
  spills = 0;
  barge: { i: number; def: BargeDef } | null = null;
  links: { a: number; b: number; j: RAPIER.ImpulseJoint }[] = [];
  /** Fase 35: agua dentro de cada carga que se saca del río (t, por índice de carga) */
  water = new Map<number, number>();
  /** Fase 35: trepado (cargas de la parte de arriba, alto de un tramo, subida hecha y pedida, tramos metidos) */
  climb: {
    top: number[]; rail: number; H: number; rise: number; target: number; done: number;
    /** El tramo nuevo entrando en el hueco: carga, segundos y de dónde a dónde */
    slide: { i: number; t: number; from: V3; to: V3 } | null;
  } | null = null;

  /** Fase 34: el líquido de un depósito (carga `i`) */
  addSlosh(i: number, def: SloshDef) { this.slosh.push({ i, def, p: null, v: { x: 0, z: 0 } }); }

  /** Fase 34: une en cadena los tramos de una tubería (cargas `idx`, en orden a lo largo de x) */
  buildPipe(world: RAPIER.World, loads: Load[], idx: number[]) {
    for (let k = 0; k + 1 < idx.length; k++) this.links.push({ a: idx[k], b: idx[k + 1], j: linkPipe(world, loads[idx[k]], loads[idx[k + 1]]) });
  }

  /** Fase 34, antes de cada paso (t = reloj de la física): barcaza y líquido */
  stepHard(loads: Load[], dt: number, t: number, softs: SoftZone[] = []) {
    loads.forEach((l, i) => {
      if (l.kind !== 'wreckcar' || !l.body.isDynamic()) return;
      const w = waterStep(l, this.water.get(i) ?? 0, submerged(l, softs), dt);
      if (w > 0 || this.water.has(i)) this.water.set(i, w);
    });
    const c = this.climb;
    if (c && c.rise < c.target) {
      c.rise = Math.min(c.target, c.rise + CLIMB_V * dt);
      for (const i of c.top) {
        const h = loads[i].home;
        loads[i].body.setNextKinematicTranslation({ x: h.x, y: h.y + c.rise, z: h.z });
      }
    }
    if (c?.slide) {
      // el tramo entra de lado en el hueco y queda fijo; el carril sube al siguiente hueco
      const s = c.slide, b = loads[s.i].body;
      s.t = Math.min(SLIDE_T, s.t + dt);
      const k = s.t / SLIDE_T;
      b.setNextKinematicTranslation({ x: s.from.x + (s.to.x - s.from.x) * k, y: s.from.y + (s.to.y - s.from.y) * k, z: s.from.z + (s.to.z - s.from.z) * k });
      b.setNextKinematicRotation({ x: 0, y: 0, z: 0, w: 1 });
      if (s.t >= SLIDE_T) {
        c.slide = null;
        c.done++;
        if (c.rail >= 0) {
          const h = loads[c.rail].home;
          loads[c.rail].body.setNextKinematicTranslation({ x: h.x, y: h.y + c.done * c.H, z: h.z });
        }
      }
    }
    if (this.barge) {
      const b = loads[this.barge.i].body, p = bargePose(this.barge.def, t + dt);
      b.setNextKinematicTranslation(p.t);
      b.setNextKinematicRotation(p.q);
    }
    for (const s of this.slosh) {
      const l = loads[s.i];
      if (l.body.isEnabled() && sloshStep(s, l.body, dt)) this.spills++;
    }
  }

  /** La estructura: bloques ya añadidos como cargas (`idx`), unidos a sus vecinos y la fila de abajo al suelo */
  buildWall(world: RAPIER.World, loads: Load[], idx: number[], w: WallDef) {
    this.anchor ??= world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const at = (r: number, c: number) => (r >= 0 && r < w.rows && c >= 0 && c < w.cols ? idx[r * w.cols + c] : null);
    const ux = w.axis === 'x' ? 1 : 0, uz = 1 - ux;
    for (let r = 0; r < w.rows; r++) {
      for (let c = 0; c < w.cols; c++) {
        const b = at(r, c)!;
        if (r === 0) {
          const p = loads[b].body.translation();
          this.link(world, null, loads[b], { x: p.x, y: 0, z: p.z }, { x: 0, y: -w.bh / 2, z: 0 }, -1, b);
        }
        const right = at(r, c + 1);
        if (right !== null) this.link(world, loads[b], loads[right], { x: ux * w.bw / 2, y: 0, z: uz * w.bw / 2 }, { x: -ux * w.bw / 2, y: 0, z: -uz * w.bw / 2 }, b, right);
        const up = at(r + 1, c);
        if (up !== null) this.link(world, loads[b], loads[up], { x: 0, y: w.bh / 2, z: 0 }, { x: 0, y: -w.bh / 2, z: 0 }, b, up);
      }
    }
  }

  private link(world: RAPIER.World, a: Load | null, b: Load, pa: V3, pb: V3, ia: number, ib: number) {
    const j = world.createImpulseJoint(RAPIER.JointData.fixed(pa, { x: 0, y: 0, z: 0, w: 1 }, pb, { x: 0, y: 0, z: 0, w: 1 }),
      a ? a.body : this.anchor!, b.body, true);
    this.joints.push({ a: ia, b: ib, j });
  }

  /**
   * Antes de cada paso: la bola que va a más de BREAK_V y va a tocar un bloque en este paso rompe las juntas de los
   * bloques a menos de BREAK_R (antes del paso, para que el golpe empuje los bloques ya sueltos); después, lo que ya
   * no está unido al suelo por ninguna junta se suelta entero (se cae).
   */
  step(world: RAPIER.World, loads: Load[], dt: number, t = 0, softs: SoftZone[] = []) {
    this.stepHard(loads, dt, t, softs);
    if (!this.joints.length) return;
    const hit: V3[] = [];
    let push: V3 | null = null;
    for (const b of loads) {
      if (b.kind !== 'ball') continue;
      const v = b.body.linvel(), sp = Math.hypot(v.x, v.y, v.z);
      if (sp < BREAK_V) continue;
      push = { x: v.x, y: v.y, z: v.z };
      const c = b.body.translation(), reach = b.half.x + sp * dt * 4 + 0.1; // unos pasos antes del golpe
      for (const l of loads) {
        if (l.kind !== 'debris') continue;
        const p = l.body.translation();
        const dx = Math.max(Math.abs(c.x - p.x) - l.half.x, 0), dy = Math.max(Math.abs(c.y - p.y) - l.half.y, 0), dz = Math.max(Math.abs(c.z - p.z) - l.half.z, 0);
        if (Math.hypot(dx, dy, dz) < reach) hit.push({ ...p });
      }
    }
    let changed = false;
    void world;
    if (hit.length) {
      const near = new Set<number>();
      loads.forEach((l, i) => {
        if (l.kind !== 'debris') return;
        const p = l.body.translation();
        if (hit.some((h) => Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z) < BREAK_R)) near.add(i);
      });
      // solo los que todavía tenían juntas: se rompen ahora y salen empujados como la bola (el golpe les pasa
      // parte de su velocidad; con el contacto solo, la bola rebotaba en los bloques recién sueltos)
      const fresh = [...near].filter((i) => this.joints.some((k) => k.a === i || k.b === i));
      changed = this.cut(world, (k) => near.has(k.a) || near.has(k.b));
      this.broken += fresh.length;
      if (push) for (const i of fresh) loads[i].body.setLinvel({ x: push.x * 0.6, y: Math.max(0, push.y * 0.6) + 0.3, z: push.z * 0.6 }, true);
    }
    if (changed) {
      // lo que no llega al suelo por juntas sanas se suelta
      const ground = new Set<number>(), adj = new Map<number, number[]>();
      for (const k of this.joints) {
        if (k.a < 0) { ground.add(k.b); continue; }
        (adj.get(k.a) ?? adj.set(k.a, []).get(k.a)!).push(k.b);
        (adj.get(k.b) ?? adj.set(k.b, []).get(k.b)!).push(k.a);
      }
      const ok = new Set<number>(ground), queue = [...ground];
      while (queue.length) for (const n of adj.get(queue.pop()!) ?? []) if (!ok.has(n)) { ok.add(n); queue.push(n); }
      this.cut(world, (k) => !ok.has(k.b) || (k.a >= 0 && !ok.has(k.a)));
    }
  }

  /** Fase 44 (banco de pruebas): rompe todas las juntas del muro y empuja los bloques hacia +x, como un golpe */
  collapse(world: RAPIER.World, loads: Load[]) {
    this.cut(world, () => true);
    loads.forEach((l, i) => {
      if (l.kind !== 'debris') return;
      l.body.setLinvel({ x: 2 + (i % 3) * 0.6, y: 0.4, z: ((i % 5) - 2) * 0.3 }, true);
    });
  }

  private cut(world: RAPIER.World, f: (k: { a: number; b: number }) => boolean) {
    const keep: Works['joints'] = [];
    let any = false;
    for (const k of this.joints) {
      if (f(k)) { world.removeImpulseJoint(k.j, true); any = true; } else keep.push(k);
    }
    this.joints = keep;
    return any;
  }

  export() {
    return {
      joints: this.joints.map((k) => ({ a: k.a, b: k.b, j: k.j.handle })), anchor: this.anchor?.handle ?? -1,
      left: this.left, dumped: this.dumped, spilled: this.spilled, broken: this.broken,
      slosh: this.slosh.map((x) => ({ p: x.p ? { ...x.p } : null, v: { ...x.v } })), spills: this.spills,
      links: this.links.map((k) => k.j.handle),
      water: [...this.water], climb: this.climb ? { rise: this.climb.rise, target: this.climb.target, done: this.climb.done, slide: this.climb.slide ? structuredClone(this.climb.slide) : null } : null,
    };
  }
  import(s: WorksSnap | undefined, w: RAPIER.World) {
    if (!s) return;
    this.joints = s.joints.map((k) => ({ a: k.a, b: k.b, j: w.getImpulseJoint(k.j) }));
    this.anchor = s.anchor >= 0 ? w.getRigidBody(s.anchor) : null;
    this.left = s.left; this.dumped = s.dumped; this.spilled = s.spilled; this.broken = s.broken;
    // fase 34 (opcional: partidas guardadas antes)
    (s.slosh ?? []).forEach((x, k) => { const o = this.slosh[k]; if (o) { o.p = x.p ? { ...x.p } : null; o.v = { ...x.v }; } });
    this.spills = s.spills ?? 0;
    (s.links ?? []).forEach((h, k) => { if (this.links[k]) this.links[k].j = w.getImpulseJoint(h); });
    this.water = new Map(s.water ?? []);
    if (s.climb && this.climb) Object.assign(this.climb, { rise: s.climb.rise, target: s.climb.target, done: s.climb.done, slide: s.climb.slide ? structuredClone(s.climb.slide) : null });
  }
}
type WorksX = ReturnType<Works['export']>;
export type WorksSnap = Omit<WorksX, 'slosh' | 'spills' | 'links' | 'water' | 'climb'> & Partial<Pick<WorksX, 'slosh' | 'spills' | 'links' | 'water' | 'climb'>>;

/** Alto del montón de material (cono de MOUND_H m con todo; baja con la raíz de lo que queda) */
export const MOUND_H = 3;
export const pileSurface = (w: Works) => (w.material ? MOUND_H * Math.sqrt(Math.max(0, w.left) / w.material.t) : 0);

/** ¿El punto (planta) está sobre la caja? */
export const overBox = (p: V3, b: BoxDef) => Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.z - b.z) <= b.d / 2;

/** Cuaterniones sin three.js */
function qmul(a: { x: number; y: number; z: number; w: number }, b: { x: number; y: number; z: number; w: number }) {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}
function rot(q: { x: number; y: number; z: number; w: number }, v: V3): V3 {
  const r = qmul(qmul(q, { x: v.x, y: v.y, z: v.z, w: 0 }), { x: -q.x, y: -q.y, z: -q.z, w: q.w });
  return { x: r.x, y: r.y, z: r.z };
}
