import * as THREE from 'three';
import { apply, rotate, type V3 } from '../../crane/pose';
import { teleLimit } from '../../crane/assembly';
import type { CraneInput } from '../../crane/kinematics';
import { FIXED_DT, HOOK_HALF_H, type Load } from '../../physics/world';
import { IDLE, IDLE_DRIVE } from '../../game/control';
import { Session, sessionDef } from '../../game/session';
import { GameStep } from '../../game/step';
import type { Cmd, StepInput } from '../../game/record';
import type { DriveInput } from '../../crane/drive';
import { allModels } from '../../render/models/allModels';
import { ALL_LEVELS } from '../tandemSetup';
import type { Level } from '../levels';

// Fase 44: "operador de guion". Juega un nivel entero en la simulación de verdad (reglas, cortes del LMI, física),
// solo con los mandos de un jugador: nada se teletransporta. Un guion es un generador que da, paso a paso, lo que
// se pulsa; las piezas de abajo (llevar la punta, subir o bajar, enganchar, esperar a que se calme) son generadores
// que se encadenan con `yield*`.

const noop: unknown = new Proxy(() => noop, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : noop) });
if (typeof document === 'undefined') {
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) } });
}

/** Lo que se pulsa en un paso: mandos de la grúa, conducción y acciones */
export type Press = Partial<CraneInput> & { drive?: Partial<DriveInput>; cmds?: Cmd[] };
export type Script = Generator<Press | null, void, void>;
export interface End { fail: { title: string; text?: string } | null; stars?: number; time?: number }

export const clamp = (v: number, m = 1) => Math.max(-m, Math.min(m, v));
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const levelN = (L: Level) => ALL_LEVELS.indexOf(L) + 1;

export interface GoOpts {
  /** Tolerancia en planta de la punta y de la carga (m) */
  tol?: number;
  /** Tolerancia en altura (m) */
  tolY?: number;
  /** Radio con la pluma (luff) o con el telescopio (tele, por defecto en las de ruedas) */
  mode?: 'luff' | 'tele';
  /** Esperar a que la carga deje de balancearse */
  calm?: boolean;
  /** Movimientos finos (Shift) */
  fine?: boolean;
  /** Ganancia del giro y del radio (1 = normal) */
  k?: number;
  /** Mando máximo de giro y radio (0–1: como mucho esa fracción de la velocidad) */
  vmax?: number;
  maxS?: number;
  /** Mientras tanto, además */
  extra?: () => Press;
  /** Dónde queda la carga respecto de la punta cuando cuelga quieta (carga descentrada): (x, z) es la carga */
  off?: { x: number; z: number };
  /** Giro de la carga que se pide con las cuerdas guía (rad, como `yaw`); `half`: la carga es simétrica (vale ±180°) */
  yawAt?: () => number;
  half?: boolean;
  /** Al dejar: soltar el gancho (por defecto) o abrir el accesorio (lo agarrado se suelta y el accesorio sigue) */
  release?: 'hook' | 'tool';
}

export class Operator {
  readonly ses: Session;
  readonly game: GameStep;
  end: End | null = null;
  readonly says: string[] = [];
  readonly log: string[] = [];
  private gen: Script | null = null;
  /** El guion ya no da nada */
  finished = false;
  /** Pasos dados (para repetir una acción cada tanto) */
  k = 0;
  /** Apuntar también los avisos del juego en el registro */
  verbose = false;
  /** Lo último que se pulsó (para depurar) */
  last: Press | null = null;
  /** Cómo se cambia el radio si no se dice: con la pluma (luff) o con el telescopio */
  mode: 'luff' | 'tele' | null = null;

  constructor(q: string) {
    this.ses = new Session(sessionDef(q), new THREE.Scene(), allModels);
    this.game = new GameStep(this.ses, { state: () => IDLE, drive: () => IDLE_DRIVE });
    this.ses.bus.on('end', (e) => { this.end = e as End; });
    this.ses.bus.on('say', (e) => { this.says.push(e.text); if (this.verbose) {
      const a = this.phys.attached, p = a ? this.pos(a) : null, tip = this.tip();
      this.note(`«${e.text}»${p ? ` carga en (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})` : ''} punta (${tip.x.toFixed(1)}, ${tip.y.toFixed(1)}, ${tip.z.toFixed(1)}) cable ${this.u.S.cable.toFixed(1)}`);
    } });
    this.game.source = { next: () => this.next() };
  }

  private next(): StepInput {
    this.k++;
    const r = this.gen?.next();
    if (r?.done) this.finished = true;
    const p = !r || r.done ? null : r.value;
    this.last = p;
    if (!p) return { crane: IDLE, drive: IDLE_DRIVE, cmds: [] };
    const { drive, cmds, ...crane } = p;
    return { crane: { ...IDLE, ...crane }, drive: { ...IDLE_DRIVE, ...drive }, cmds: cmds ?? [] };
  }

  /** Juega el guion hasta que el nivel termina (o maxS de reloj); después del guion, 10 s más para la victoria */
  play(script: (op: Operator) => Script, maxS = 1800): { end: End | null; t: number } {
    this.gen = script(this);
    this.ses.running = true;
    let done = false, after = 0;
    for (let i = 0; i < maxS / FIXED_DT && !this.end; i++) {
      this.game.tick(FIXED_DT);
      if (!done) done = this.finished;
      else if ((after += FIXED_DT) > 20) break;
    }
    return { end: this.end, t: this.ses.run.t };
  }

  get u() { return this.ses.act; }
  get t() { return this.ses.run.t; }
  get phys() { return this.u.phys; }
  get attached() { return this.u.phys.attached; }
  note(s: string) { this.log.push(`${this.t.toFixed(1)} ${s}`); }

  /** Punta (de donde cuelga el cable) y eje de giro en el mundo */
  tip(): V3 { return this.phys.headWorld(); }
  pivot(): V3 { const u = this.u; return apply(u.pose, { x: u.T.piv, y: 0, z: 0 }); }
  hookBottom() { return this.phys.hookBody.translation().y - HOOK_HALF_H; }
  /** Lo que cuelga del gancho: la carga (o el accesorio) y lo que el accesorio lleva agarrado */
  hanging(): Load[] {
    const a = this.attached;
    return a ? [a, ...this.phys.tool.grabbed.map((g) => g.load)] : [];
  }
  /** Lo más bajo de lo que cuelga: la carga enganchada (y lo que lleva el accesorio) o el gancho */
  low() {
    const h = this.hanging();
    return h.length ? Math.min(...h.map((l) => this.phys.footprint(l).bottom)) : this.hookBottom();
  }
  /** Lo que se balancea: la carga enganchada o el gancho */
  swing(): { p: V3; v: V3 } {
    const b = this.attached?.body ?? this.phys.hookBody;
    return { p: b.translation(), v: b.linvel() };
  }
  pos(l: Load): V3 { return l.body.translation(); }
  /** Lo que falta girar la carga para el giro pedido en `o.yawAt` (rad) */
  yawErr(o: GoOpts) {
    if (!o.yawAt || !this.attached) return 0;
    const e = wrap(o.yawAt() - this.yaw());
    return o.half ? wrap(2 * e) / 2 : e;
  }

  /** Dirección de lo que cuelga vista desde el eje de giro (rad, como `yaw`); + π/2 = de lado */
  bearing() {
    const p = this.swing().p, piv = this.pivot();
    return Math.atan2(-(p.z - piv.z), p.x - piv.x);
  }
  /** Giro de lo enganchado alrededor de la vertical (rad, antihorario visto desde arriba); con un accesorio que lleva
   * algo agarrado, lo agarrado (es lo que hay que orientar) */
  yaw(l = this.phys.tool.grabbed[0]?.load ?? this.attached) {
    if (!l) return 0;
    const ax = rotate(l.body.rotation(), { x: 1, y: 0, z: 0 });
    return Math.atan2(-ax.z, ax.x);
  }
  top(l: Load) { return this.phys.footprint(l).bottom + 2 * l.half.y; }
  load(label: string): Load {
    const l = this.phys.loads.find((x) => x.label === label);
    if (!l) throw new Error(`no hay carga ${label}`);
    return l;
  }

  /** Lo más alto a lo que puede subir lo que cuelga (doble bloqueo: el gancho 1 m bajo la punta) */
  maxLow() {
    const gap = this.hookBottom() - this.low();
    return this.tip().y - 1.15 - 2 * HOOK_HALF_H - gap;
  }

  /** Mandos de giro y radio para llevar la punta sobre (x, z) */
  aim(x: number, z: number, mode: 'luff' | 'tele' = this.mode ?? (this.u.T.crawler || this.u.T.tower ? 'luff' : 'tele'), k = 1): Partial<CraneInput> {
    const piv = this.pivot(), tip = this.tip();
    const aT = Math.atan2(-(tip.z - piv.z), tip.x - piv.x), aG = Math.atan2(-(z - piv.z), x - piv.x);
    const rT = Math.hypot(tip.x - piv.x, tip.z - piv.z), rG = Math.hypot(x - piv.x, z - piv.z);
    const dA = wrap(aG - aT) * rG, dR = rG - rT;
    // con el telescopio en su tope, el radio se cambia con la pluma
    const { T, S } = this.u;
    if (mode === 'tele' && !T.tower && ((dR < 0 && S.Lb <= T.boom.min + 0.05) || (dR > 0 && S.Lb >= teleLimit(T, S) - 0.05))) mode = 'luff';
    // y con la pluma ya baja (o muy alta), con el telescopio
    else if (mode === 'luff' && !T.crawler && !T.tower && ((dR > 0 && S.ang < 0.52 && S.Lb < teleLimit(T, S) - 0.05) || (dR < 0 && S.ang > 1.3 && S.Lb > T.boom.min + 0.05))) mode = 'tele';
    const out: Partial<CraneInput> = { slew: Math.abs(dA) > 0.02 ? clamp(dA * 0.6 * k) : 0 };
    if (this.u.T.tower) out.tele = Math.abs(dR) > 0.02 ? clamp(dR * 0.8 * k) : 0; // el carro
    else if (mode === 'luff') out.luff = Math.abs(dR) > 0.02 ? clamp(-dR * 0.5 * k) : 0;
    else out.tele = Math.abs(dR) > 0.02 ? clamp(dR * 0.8 * k) : 0;
    return out;
  }

  /**
   * Mandos de giro y radio para llevar la punta a (x, z) con una velocidad pedida: kp·error + c·(carga − punta − off).
   * El segundo término amortigua el péndulo (la punta sigue a la carga): con c = 1,4·ω queda casi crítico.
   */
  steer(x: number, z: number, u: { x: number; z: number }, c: number, mode?: 'luff' | 'tele', fine = false, kp = 0.4): Partial<CraneInput> {
    const { T, S } = this.u, piv = this.pivot(), tip = this.tip();
    const a = Math.atan2(-(tip.z - piv.z), tip.x - piv.x), r = Math.max(1, Math.hypot(tip.x - piv.x, tip.z - piv.z));
    const tx = -Math.sin(a), tz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
    const aG = Math.atan2(-(z - piv.z), x - piv.x), rG = Math.hypot(x - piv.x, z - piv.z);
    const eT = wrap(aG - a) * rG, eR = rG - r;
    const vT = kp * eT + c * (u.x * tx + u.z * tz), vR = kp * eR + c * (u.x * rx + u.z * rz);
    const k = fine ? 0.3 : 1;
    const out: Partial<CraneInput> = { slew: clamp(vT / (T.spd.slew * k * r)), fine };
    // radio: carro (torre), telescopio o pluma (con los topes, como `aim`)
    let m = mode ?? this.mode ?? (T.crawler || T.tower ? 'luff' : 'tele');
    if (!T.tower) {
      if (m === 'tele' && ((eR < 0 && S.Lb <= T.boom.min + 0.05) || (eR > 0 && S.Lb >= teleLimit(T, S) - 0.05))) m = 'luff';
      else if (m === 'luff' && !T.crawler && ((eR > 0 && S.ang < 0.52 && S.Lb < teleLimit(T, S) - 0.05) || (eR < 0 && S.ang > 1.3 && S.Lb > T.boom.min + 0.05))) m = 'tele';
    }
    if (T.tower) out.tele = clamp(vR / (T.spd.tele * k));
    else if (m === 'tele') out.tele = clamp(vR / (T.spd.tele * k * Math.max(0.2, Math.cos(S.ang))));
    else out.luff = clamp(-vR / (T.spd.luff * k * S.Lb * Math.max(0.15, Math.sin(S.ang))));
    return out;
  }

  /** Cable para llevar lo más bajo de lo que cuelga a la altura y */
  hoistTo(y: number, k = 1) {
    const d = this.low() - Math.min(y, this.maxLow());
    return Math.abs(d) > 0.02 ? clamp(d * 1.2 * k) : 0;
  }

  /** Un paso con estas acciones */
  *cmd(...cmds: Cmd[]): Script { yield { cmds }; }

  /** Espera s segundos (con lo que se pulse) */
  *wait(s: number, p: () => Press = () => ({})): Script {
    const t0 = this.t;
    while (this.t - t0 < s) yield p();
  }

  /** Pulsa p hasta que se cumpla cond (o maxS) */
  *until(cond: () => boolean, p: () => Press, maxS = 120, what = ''): Script {
    const t0 = this.t;
    while (!cond()) {
      if (this.t - t0 > maxS) { this.note(`tiempo agotado: ${what}`); return; }
      yield p();
    }
  }

  /** Estabilizadores, lastre y Y-guy montados (lo que pida la grúa) */
  *setup(opts: { out?: boolean; ballast?: boolean; yguy?: boolean } = {}): Script {
    const { T, S } = this.u;
    if (!T.crawler && (opts.out ?? true) && !S.outT) {
      yield* this.until(() => this.u.S.outT === 1, () => (this.k % 30 === 0 ? { cmds: ['outriggers'] } : {}), 10, 'estabilizadores');
      yield* this.until(() => this.u.S.out >= 1, () => ({}), 30);
    }
    if (T.ballast && (opts.ballast ?? true) && !S.cwT) {
      yield* this.until(() => this.u.S.cwT === 1, () => (this.k % 30 === 0 ? { cmds: ['ballast'] } : {}), 10, 'lastre');
      yield* this.until(() => this.u.S.cw >= 1, () => ({}), 120);
    }
    if (T.yguy && (opts.yguy ?? true) && !S.ygT) {
      yield* this.until(() => this.u.S.ygT === 1, () => (this.k % 30 === 0 ? { cmds: ['yguy'] } : {}), 10, 'Y-guy');
      yield* this.until(() => this.u.S.yg >= 1, () => ({}), 120);
    }
  }

  /**
   * Lleva la punta sobre (x, z) y lo que cuelga a la altura y; termina con la carga quieta debajo (si calm).
   * Mientras la carga se balancea, la punta la sigue un poco (como hace un operador para calmarla).
   */
  *go(x: number, z: number, y: number, o: GoOpts = {}): Script {
    const tol = o.tol ?? 0.3, tolY = o.tolY ?? 0.15, t0 = this.t;
    // (x, z) es donde tiene que quedar lo que cuelga; la punta va desplazada lo que cuelgue descentrado (estimado
    // con un filtro lento de la diferencia carga − punta, que con la carga quieta es ese desplazamiento)
    const lx = x, lz = z;
    const off = { x: o.off?.x ?? 0, z: o.off?.z ?? 0 };
    const yawErr = () => this.yawErr(o);
    const hist: number[] = [];
    while (true) {
      const tip = this.tip(), sw = this.swing();
      const rx = sw.p.x - tip.x, rz = sw.p.z - tip.z;
      // (solo con la carga casi quieta: en marcha, lo que se retrasa no es desplazamiento)
      const sp = Math.hypot(sw.v.x, sw.v.z);
      if (o.off && sp < 0.1) { const f = FIXED_DT / 1.5; off.x += (rx - off.x) * f; off.z += (rz - off.z) * f; }
      x = lx - off.x; z = lz - off.z;
      const dTip = Math.hypot(tip.x - x, tip.z - z), dLoad = Math.hypot(sw.p.x - lx, sw.p.z - lz);
      const speed = Math.hypot(sw.v.x, sw.v.z);
      // si la punta no da para esa altura, se saca telescopio (y el radio se sostiene con la pluma)
      const { T: TT, S: SS } = this.u;
      const tooLow = y > this.maxLow() + 0.05 && !TT.crawler && !TT.tower && SS.Lb < teleLimit(TT, SS) - 0.05;
      const atY = !tooLow && Math.abs(this.low() - Math.min(y, this.maxLow())) < tolY;
      const yawOk = Math.abs(yawErr()) < 0.03;
      // amplitud del balanceo: lo apartada que está más lo que le da la velocidad (péndulo del largo que cuelga)
      const w = Math.sqrt(9.81 / Math.max(0.5, tip.y - sw.p.y));
      // (lo más apartada de su sitio bajo la punta en los últimos 3 s: vale para el péndulo largo y para el rápido
      // del gancho contra la carga)
      hist.push(Math.hypot(rx - off.x, rz - off.z));
      if (hist.length > 180) hist.shift();
      const amp = hist.length < 60 ? Infinity : Math.max(...hist);
      if (dTip < tol && atY && yawOk && (!(o.calm ?? true) || (dLoad < tol * 1.5 && amp < Math.max(0.15, tol)))) return;
      if (this.t - t0 > (o.maxS ?? 150)) {
        this.note(`go(${x.toFixed(1)}, ${z.toFixed(1)}, ${y.toFixed(1)}) sin llegar: punta a ${dTip.toFixed(2)}, carga a ${dLoad.toFixed(2)} v ${speed.toFixed(2)} bajo ${this.low().toFixed(2)} corte ${this.u.cut} Lb ${this.u.S.Lb.toFixed(2)} ang ${(this.u.S.ang * 57.3).toFixed(1)} giro ${(this.u.S.slew * 57.3).toFixed(1)} phi ${this.u.S.phi.toFixed(4)} vang ${this.u.S.v.ang.toFixed(4)} cable ${this.u.S.cable.toFixed(1)} pulsado ${JSON.stringify(this.last)}`);
        return;
      }
      // primero subir lo que haga falta, después mover (no arrastrar la carga por el suelo)
      const lowNow = this.low();
      const climbing = Math.min(y, this.maxLow()) > lowNow + 0.3;
      // (apoyado en algo no se balancea: seguirlo solo dejaría la punta quieta)
      const a = this.attached, rests = a ? this.phys.isResting(a) : this.phys.hookSupported();
      const ux = clamp(rx - off.x, 1.5), uz = clamp(rz - off.z, 1.5);
      const st = (fine: boolean) => this.steer(x, z, { x: ux, z: uz }, rests ? 0 : 1.4 * w * (o.k ?? 1), tooLow ? 'luff' : o.mode, fine, 0.4 * (o.k ?? 1));
      let mv: Partial<CraneInput> = climbing && lowNow < Math.min(y, this.maxLow()) - 0.5 && dTip > 1 && !tooLow ? {} : st(o.fine ?? false);
      // en fino, si no da la velocidad que pide (se satura), a velocidad normal: si no, no amortigua
      if (o.fine && ['slew', 'luff', 'tele'].some((k) => Math.abs(mv[k as 'slew'] ?? 0) > 0.99)) mv = st(false);
      if (tooLow) mv.tele = 1;
      if (o.vmax !== undefined) for (const key of ['slew', 'luff', 'tele'] as const) if (mv[key] !== undefined) mv[key] = clamp(mv[key]!, o.vmax);
      const guide = clamp(yawErr() * 4);
      // apoyada en algo lejos del sitio: no soltar más cable (quedaría flojo), subirla para que vuelva a colgar
      let hoist = this.hoistTo(y);
      if (this.attached && rests && dTip > 0.6 && hoist > 0) hoist = -0.5;
      yield { ...mv, hoist, fine: mv.fine ?? o.fine ?? false, guide, ...o.extra?.() };
    }
  }

  /** Pluma a un largo y un ángulo (rad) */
  *boomTo(Lb: number, ang: number, maxS = 90): Script {
    const D = Math.PI / 180;
    yield* this.until(() => Math.abs(this.u.S.Lb - Lb) < 0.1 && Math.abs(this.u.S.ang - ang) < 0.3 * D,
      () => ({ tele: clamp((Lb - this.u.S.Lb) * 0.8), luff: clamp((ang - this.u.S.ang) * 8) }), maxS, `pluma a ${Lb} m y ${(ang / D).toFixed(0)}°`);
  }

  /**
   * Conduce por los puntos (x, z) y para en el último (con los estabilizadores recogidos; si estaban fuera, los
   * recoge antes). Termina con el rumbo h si se da (gira en el sitio solo las orugas).
   */
  *driveTo(pts: [number, number][], o: { reverse?: boolean; v?: number; tol?: number } = {}): Script {
    const { T } = this.u;
    if (!T.crawler && this.u.S.outT) {
      yield* this.until(() => this.u.S.outT === 0, () => (this.k % 30 === 0 ? { cmds: ['outriggers'] } : {}), 10, 'recoger estabilizadores');
      yield* this.until(() => this.u.S.out <= 0, () => ({}), 30);
    }
    const t0 = this.t;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i], last = i === pts.length - 1;
      while (true) {
        const S = this.u.S, dx = x - S.x, dz = z - S.z, d = Math.hypot(dx, dz);
        if (d < (last ? o.tol ?? 0.4 : 2.5)) break;
        if (this.t - t0 > 400) { this.note(`conducir: sin llegar a (${x}, ${z}); en (${S.x.toFixed(1)}, ${S.z.toFixed(1)})`); return; }
        // rumbo hacia el punto (marcha atrás: la trasera hacia él)
        const want = Math.atan2(-dz, dx) + (o.reverse ? Math.PI : 0);
        const err = wrap(want - S.h);
        const v = (o.reverse ? -1 : 1) * Math.min(o.v ?? 3, last ? Math.max(0.3, 0.5 * d) : o.v ?? 3) * Math.max(0.2, Math.cos(err));
        const steer = clamp((o.reverse ? -1 : 1) * err * 3);
        yield { drive: { throttle: clamp((v - S.vd) * 1.5), steer, fine: false } };
      }
    }
    yield* this.until(() => Math.abs(this.u.S.vd) < 0.02, () => ({ drive: { throttle: clamp(-this.u.S.vd * 2), steer: 0, fine: false } }), 30, 'frenar');
    yield* this.wait(0.5);
  }

  /** Espera a que lo que cuelga se calme bajo la punta */
  *calm(maxS = 30): Script {
    const tip = this.tip();
    yield* this.go(tip.x, tip.z, this.low(), { maxS });
  }

  /**
   * Engancha la carga: la punta sobre (x, z) (su centro o un punto marcado), gancho a `travel`, baja hasta tocar y
   * pulsa Espacio hasta que quede enganchada.
   */
  *hookOn(l: Load, travel: number, at?: { x: number; z: number }, o: GoOpts = {}): Script {
    const p = at ?? this.pos(l);
    yield* this.go(p.x, p.z, Math.max(travel, this.top(l) + 1), { ...o, tol: 0.6, calm: false });
    yield* this.go(p.x, p.z, Math.max(travel, this.top(l) + 1), { ...o, tol: 0.25 });
    // baja despacio hasta quedar justo sobre la carga y engancha
    const top = this.top(l);
    yield* this.go(p.x, p.z, top + 0.3, { ...o, tol: 0.2, fine: true, maxS: 60 });
    // Espacio solo con el gancho encima del punto (si no, se engancharía en otro)
    const over = () => { const h = this.phys.hookBody.translation(); return Math.hypot(h.x - p.x, h.z - p.z) < (at ? 0.35 : 0.8); };
    yield* this.until(() => this.attached === l, () => ({ ...this.aim(p.x, p.z, o.mode, 0.5), hoist: this.hookBottom() > top + 0.05 ? 0.3 : 0, fine: true, cmds: this.k % 15 === 0 && over() ? ['hook'] : [] }), 30, `enganchar ${l.label}`);
  }

  /** Sube lo enganchado hasta y despacio al principio (despegue) */
  *lift(y: number): Script {
    const y0 = this.low();
    yield* this.until(() => this.low() > Math.min(y, this.maxLow()) - 0.15,
      () => ({ hoist: this.hoistTo(y) * (this.low() < y0 + 0.5 ? 0.4 : 1), fine: this.low() < y0 + 0.5 }), 120, 'subir');
  }

  /** Deja lo enganchado en (x, z) con su fondo en y y suelta */
  *place(x: number, z: number, y: number, travel: number, o: GoOpts = {}): Script {
    const a = this.attached;
    if (!a) return;
    // dónde cuelga la carga respecto de la punta (descentrada: no queda debajo; `go` lo va corrigiendo)
    // (solo si cuelga quieta y cerca de la punta: si no, empieza en 0 y `go` lo corrige)
    const tip = this.tip(), c = this.pos(a), v = a.body.linvel();
    const calm = Math.hypot(v.x, v.z) < 0.1 && Math.hypot(c.x - tip.x, c.z - tip.z) < 3;
    const off = calm ? { x: c.x - tip.x, z: c.z - tip.z } : { x: 0, z: 0 };
    yield* this.go(x, z, Math.max(travel, y + 1), { ...o, off, tol: 0.6, calm: false });
    yield* this.go(x, z, Math.max(travel, y + 1), { ...o, off, tol: o.tol ?? 0.2 });
    yield* this.go(x, z, y + 0.4, { ...o, off, tol: o.tol ?? 0.15, fine: true, maxS: 90 });
    this.note(`sobre el destino: giro ${(this.yaw() * 57.3).toFixed(0)}° (accesorio ${(this.yaw(this.attached) * 57.3).toFixed(0)}°)`);
    // bajar despacio hasta que apoye, y un poco más de cable para que no cuelgue nada
    const rest = () => { const h = this.hanging(); return (h.length > 1 ? h.slice(1) : h).some((l) => this.phys.isResting(l)); };
    yield* this.until(() => rest() && this.low() < y + 0.05, () => ({ ...this.aim(x - off.x, z - off.z, o.mode, 0.5), hoist: 0.25, fine: true, guide: clamp(this.yawErr(o) * 4) }), 60, 'apoyar');
    yield* this.wait(1.2, () => ({ hoist: 0.25, fine: true }));
    if (o.release === 'tool') {
      this.note(`al soltar: ${this.hanging().map((l) => { const f = this.phys.footprint(l); return `${l.label} fondo ${f.bottom.toFixed(2)} en (${f.x.toFixed(1)}, ${f.z.toFixed(1)}) ${this.phys.isResting(l) ? 'apoyada' : 'colgando'}`; }).join(', ')}`);
      yield* this.until(() => !this.phys.tool.grabbed.length && !this.phys.tool.fill, () => (this.k % 15 === 0 ? { cmds: ['tool'] } : {}), 10, 'abrir el accesorio');
      yield* this.lift(Math.max(travel, y + 1));
      return;
    }
    yield* this.until(() => !this.attached, () => (this.k % 15 === 0 ? { cmds: ['hook'] } : {}), 10, `soltar ${a.label}`);
    yield* this.wait(0.5);
  }

  /** Lleva una carga de donde está a (x, z, y) */
  *carry(l: Load, x: number, z: number, y: number, travel: number, o: GoOpts = {}): Script {
    yield* this.hookOn(l, travel, undefined, o);
    yield* this.lift(travel);
    yield* this.place(x, z, y, travel, o);
  }
}
