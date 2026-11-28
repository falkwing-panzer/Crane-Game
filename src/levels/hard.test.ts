import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CRANES } from '../crane/cranes';
import { initialState } from '../crane/kinematics';
import { apply, carrierPose } from '../crane/pose';
import { supportMode } from '../crane/ops';
import { FIXED_DT, HOOK_HALF_H, Physics, type Load } from '../physics/world';
import { BEND_FAIL, OVER_FAIL_T, TILT_T, maxBend } from '../game/hardRules';
import { bargePose, sloshOffset, sloshOmega, sloshStep, type SloshState } from '../physics/hard';
import { TOOLS } from '../physics/tools';
import { IDLE, IDLE_DRIVE } from '../game/control';
import { Session, sessionDef } from '../game/session';
import { GameStep } from '../game/step';
import { allModels } from '../render/models/allModels';
import { doable } from './generate';
import { allPlaced, levelBounds, placeCrane, populate } from './setup';
import { ALL_LEVELS } from './tandemSetup';
import { BARGE, FLEX_PIPE, HARD_LEVELS, OFFSET_COG, SLOSH_TANK, WRONG_NOTE } from './hardLevels';
import { t } from '../i18n';

// Fase 34: cargas difíciles (niveles 31–35).

const noop: unknown = new Proxy(() => noop, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : noop) });
if (typeof document === 'undefined') {
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) } });
}

function play(L: (typeof ALL_LEVELS)[number], crane?: string) {
  const ses = new Session(sessionDef(`?nivel=${ALL_LEVELS.indexOf(L) + 1}${crane ? `&grua=${crane}` : ''}`), new THREE.Scene(), allModels);
  const ctl = { ...IDLE };
  const game = new GameStep(ses, { state: () => ({ ...ctl }), drive: () => IDLE_DRIVE });
  ses.running = true;
  const ends: { fail: { title: string } | null }[] = [];
  ses.bus.on('end', (e) => ends.push(e as never));
  return { ses, game, ph: ses.act.phys, ends, ctl };
}
type Play = ReturnType<typeof play>;
const ticks = (p: Play, n: number, f?: () => void) => { for (let i = 0; i < n; i++) { f?.(); p.game.tick(FIXED_DT); } };

/**
 * Gira la pluma hacia la carga (el gancho se recoloca quieto bajo la cabeza), la lleva en la vertical del gancho con
 * el punto `at` (marco de la carga) debajo, baja el gancho hasta `gap` m sobre su cara de arriba y engancha.
 */
function hookAt(p: Play, load: Load, at: { x: number; z: number }, gap = 0.6) {
  const { ph, ses } = p, u = ses.act, S = u.S;
  if (u.T.out) S.out = S.outT = 1; // estabilizadores fuera (sobre neumáticos, de lado, vuelca)
  const c = load.body.translation(), piv = apply(u.pose, { x: u.T.piv, y: 0, z: 0 });
  S.slew = Math.atan2(-(c.z - piv.z), c.x - piv.x) - S.h;
  const pose = carrierPose(u.T, S, supportMode(S, u.T));
  ph.reset(S, pose);
  const h = ph.headWorld();
  S.cable = h.y - (c.y + load.half.y) - gap - 2 * HOOK_HALF_H;
  ph.reset(S, pose);
  u.pose = pose;
  // la tubería, entera (sus tramos van unidos)
  const dx = h.x - at.x - c.x, dz = h.z - at.z - c.z;
  for (const l of load.group !== undefined ? ph.loads.filter((x) => x.group === load.group) : [load]) {
    const lt = l.body.translation();
    l.body.setTranslation({ x: lt.x + dx, y: lt.y, z: lt.z + dz }, true);
    l.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  }
  ticks(p, 60);
  const msg = ph.toggleHook();
  expect(ph.attached, msg).toBe(load);
}
/** Sube el cable `m` metros en `s` segundos */
const hoist = (p: Play, m: number, s = 2) => { const n = Math.round(s / FIXED_DT); ticks(p, n, () => { p.ses.act.S.cable -= m / n; }); };

describe('cargas difíciles (fase 34)', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('son los niveles 31 a 35', () => {
    expect(HARD_LEVELS.map((L) => ALL_LEVELS.indexOf(L) + 1)).toEqual([31, 32, 33, 34, 35]);
  });

  for (const L of HARD_LEVELS) {
    it(`${L.name}: cada grúa permitida tiene sitio y llega con cada carga (plan de izaje)`, () => {
      for (const id of L.cranes) expect(doable(id, L), `${L.name}: ${CRANES[id].name}`).toBe(true);
    });
    for (const id of L.cranes) {
      it(`${L.name} con ${CRANES[id].name}: se arma sin choques y las cargas quedan quietas`, () => {
        const T = CRANES[id], S = initialState(T);
        placeCrane(T, S, L);
        const pose = carrierPose(T, S, supportMode(S, T));
        const P = new Physics(T, S, pose, { testLoad: false, bounds: levelBounds(L) });
        populate(P, L);
        expect(P.carrierBlocked(S.x, S.z, S.h), 'chasis').toBeNull();
        expect(P.tailBlocked(S, S.slew, S.cw), 'contrapeso').toBeNull();
        if (T.out) expect(P.padsBlocked(S), 'zapatas').toBeNull();
        for (let k = 0; k < 120; k++) P.step(S, pose);
        const barge = P.loads.find((l) => l.kind === 'barge');
        for (const l of P.loads) {
          if (l === barge) continue;
          const t = l.body.translation();
          // sobre la barcaza, quietas respecto de ella (sube y baja con las olas)
          const dy = barge ? barge.body.translation().y - barge.home.y : 0;
          expect(Math.hypot(t.x - l.home.x, t.y - l.home.y - (barge && Math.abs(t.z - barge.home.z) < 5 ? dy : 0), t.z - l.home.z), l.label).toBeLessThan(barge ? 0.3 : 0.08);
        }
        expect(allPlaced(P.loads.filter((l) => l.kind !== 'barge' && l.kind !== 'spreader').map((l) => P.placed(l)), L.zones)).toBe(false);
      });
    }
  }

  it('centro de gravedad descentrado: enganchada en el centro sube ladeada; encima del CDG, nivelada', () => {
    for (const [k, tilted] of [[1, true], [2, false]] as const) {
      const p = play(OFFSET_COG);
      const L = p.ph.loads[0];
      expect(L.cog!.x).toBeGreaterThan(1);
      hookAt(p, L, L.picks![k]);
      hoist(p, 2.5);
      ticks(p, 120);
      const tilt = (p.ph.footprint(L).tilt * 180) / Math.PI;
      if (tilted) expect(tilt).toBeGreaterThan(20); else expect(tilt).toBeLessThan(3);
      expect(p.ses.hanging(p.ses.act)).toBe(true);
    }
  }, 30_000);

  it('colgada ladeada más de unos segundos, falla', () => {
    const p = play(OFFSET_COG), L = p.ph.loads[0];
    hookAt(p, L, L.picks![0]);
    hoist(p, 5, 3);
    ticks(p, Math.round((TILT_T + 1) / FIXED_DT));
    expect(p.ends[0]?.fail?.title).toBe(t.hard.tiltTitle);
  }, 30_000);

  it('peso desconocido: el LMI usa el albarán y la tensión el peso de verdad; con el LMI en rojo, falla', () => {
    const p = play(WRONG_NOTE), u = p.ses.act;
    const L = p.ph.loads.find((l) => l.label === 'BULTO 2')!;
    expect(L.declared).toBeLessThan(L.mass);
    hookAt(p, L, { x: 0, z: 0 });
    hoist(p, 5, 3);
    ticks(p, 60);
    expect(p.ses.loadOnHook(u)).toBeCloseTo(L.declared!, 6);
    expect(p.ph.tension).toBeGreaterThan(L.mass + u.T.hookM - 0.3);
    expect(p.ends).toEqual([]);
    // más radio: el LMI (con la tensión) pasa del 100 % aunque con el albarán no cortaría
    const bumps = p.ses.run.bumps;
    ticks(p, 900, () => {
      // saca pluma y la baja sin que la carga toque el suelo, hasta que el LMI pase del 100 %
      if (u.dyn.lmi < 1.05) { u.S.Lb = Math.min(u.T.boom.max, u.S.Lb + 0.02); u.S.ang = Math.max(0.3, u.S.ang - 0.0005); }
      if (L.body.translation().y < 3) u.S.cable -= 0.02;
    });
    expect(p.ses.run.bumps).toBeGreaterThan(bumps);
    ticks(p, Math.round((OVER_FAIL_T + 1) / FIXED_DT));
    expect(p.ends[0]?.fail?.title).toBe(t.hard.overTitle);
  }, 30_000);

  it('líquido: el péndulo interno se queda atrás al acelerar y se conserva el momento', () => {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    world.timestep = FIXED_DT;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic());
    world.createCollider(RAPIER.ColliderDesc.cuboid(2.5, 1.2, 1.2).setMass(6), body);
    const def = { m: 9, w: sloshOmega(5, 1.9), zeta: 0, umax: 10, h: 0, spill: 10 };
    // el líquido quieto y el depósito arrancando a 1 m/s de golpe
    const s: SloshState = { i: 0, def, p: { x: 0, z: 0 }, v: { x: 0, z: 0 } };
    body.setLinvel({ x: 1, y: 0, z: 0 }, true);
    let minU = 0, maxV = 0;
    for (let k = 0; k < 600; k++) {
      body.resetForces(true);
      body.resetTorques(true);
      sloshStep(s, body, FIXED_DT);
      world.step();
      minU = Math.min(minU, s.p!.x - body.translation().x);
      maxV = Math.max(maxV, body.linvel().x);
      // momento del depósito y del líquido (fuerzas iguales y opuestas)
      expect(6 * body.linvel().x + def.m * s.v.x).toBeCloseTo(6, 3);
    }
    expect(minU).toBeLessThan(-0.1);
    // el líquido frena el depósito y después lo empuja: la velocidad oscila
    expect(maxV).toBeGreaterThan(1);
    world.free();
  });

  it('depósito: girar a fondo y parar en seco lo hace rebosar; con movimientos finos, no', () => {
    for (const fine of [false, true]) {
      const p = play(SLOSH_TANK), u = p.ses.act;
      const L = p.ph.loads[0];
            hookAt(p, L, { x: 0, z: 0 });
      hoist(p, 3, 3);
      ticks(p, 120);
      const sl = p.ph.works.slosh[0];
      let umax = 0;
      const track = () => { const o = sloshOffset(sl, L.body); umax = Math.max(umax, Math.hypot(o.x, o.z)); };
      const spills0 = p.ph.works.spills;
      // gira y para
      Object.assign(p.ctl, { slew: 1, fine });
      ticks(p, Math.round((fine ? 12 : 4) / FIXED_DT), track);
      p.ctl.slew = 0;
      ticks(p, 300, track);
      if (fine) expect(p.ph.works.spills - spills0).toBe(0);
      else expect(p.ph.works.spills - spills0).toBeGreaterThan(0);
      void u;
    }
  }, 60_000);

  it('tubería: izada de un tramo se dobla por las juntas (falla); con el balancín, recta', () => {
    const p = play(FLEX_PIPE);
    const segs = p.ph.loads.filter((l) => l.kind === 'pipeseg');
    expect(segs).toHaveLength(3);
    expect(p.ph.works.links).toHaveLength(2);
    hookAt(p, segs[1], { x: 0, z: 0 }, 0.9);
    hoist(p, 6, 4);
    ticks(p, 60);
    expect(maxBend(p.ph)).toBeGreaterThan(BEND_FAIL);
    expect(p.ses.loadOnHook(p.ses.act)).toBeCloseTo(6, 6);
    ticks(p, 120);
    expect(p.ends[0]?.fail?.title).toBe(t.hard.bendTitle);

    const q = play(FLEX_PIPE);
    const sp = q.ph.loads.find((l) => l.kind === 'spreader')!, mid = q.ph.loads.filter((l) => l.kind === 'pipeseg')[1];
    hookAt(q, sp, { x: 0, z: 0 }, 0.3);
    hoist(q, 1, 1);
    // el balancín colgado justo encima de la tubería, a lo largo de ella
    const h = q.ph.headWorld(), c = mid.body.translation();
    for (const l of q.ph.loads.filter((x) => x.kind === 'pipeseg')) {
      const lt = l.body.translation();
      l.body.setTranslation({ x: lt.x - c.x + h.x, y: lt.y, z: lt.z - c.z + h.z }, true);
    }
    q.ses.act.S.cable = h.y - (c.y + mid.half.y + 0.8) - sp.half.y * 2 - 0.3 - 2 * HOOK_HALF_H;
    ticks(q, 200);
    expect(q.ph.toggleTool()).toBe(t.tools.spreaderOn(3));
    hoist(q, 3, 3);
    ticks(q, 120);
    expect(maxBend(q.ph)).toBeLessThan(2 * Math.PI / 180);
    expect(q.ses.loadOnHook(q.ses.act)).toBeCloseTo(TOOLS.spreader.m + 6, 6);
    expect(q.ph.tension).toBeGreaterThan(TOOLS.spreader.m + 6);
    expect(q.ends).toEqual([]);
  }, 60_000);

  it('barcaza: sube, baja y cabecea con el reloj; los contenedores van encima', () => {
    const g = BARGE.barge!;
    const ys = Array.from({ length: 100 }, (_, i) => bargePose(g, i * 0.1).t.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(2 * g.heave, 1);
    expect(bargePose(g, 3.3)).toEqual(bargePose(g, 3.3));
    const p = play(BARGE);
    const barge = p.ph.loads.find((l) => l.kind === 'barge')!, box = p.ph.loads[0];
    const rel = () => box.body.translation().y - barge.body.translation().y;
    ticks(p, 30);
    const r0 = rel(), seen: number[] = [];
    ticks(p, 600, () => seen.push(barge.body.translation().y));
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(g.heave);
    expect(Math.abs(rel() - r0)).toBeLessThan(0.15);
  }, 30_000);

  it('las instantáneas llevan el líquido, la barcaza y la tubería', () => {
    for (const L of [SLOSH_TANK, BARGE, FLEX_PIPE]) {
      const p = play(L);
      if (L === SLOSH_TANK) { hookAt(p, p.ph.loads[0], { x: 0, z: 0 }); hoist(p, 2); p.ph.loads[0].body.applyImpulse({ x: 20, y: 0, z: 0 }, true); }
      ticks(p, 30);
      const snap = p.game.snapshot();
      ticks(p, 120);
      const a = p.ph.loads.map((l) => ({ ...l.body.translation() })), w1 = JSON.stringify(p.ph.works.export());
      p.game.restore(snap);
      ticks(p, 120);
      expect(p.ph.loads.map((l) => ({ ...l.body.translation() }))).toEqual(a);
      expect(JSON.stringify(p.ph.works.export())).toBe(w1);
    }
  }, 60_000);
});
