import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CRANES } from '../crane/cranes';
import { initialState } from '../crane/kinematics';
import { apply, carrierPose } from '../crane/pose';
import { supportMode } from '../crane/ops';
import { FIXED_DT, HOOK_HALF_H, Physics, type Load } from '../physics/world';
import { WATER_K } from '../physics/hard';
import { IDLE, IDLE_DRIVE } from '../game/control';
import { Session, sessionDef } from '../game/session';
import { GameStep } from '../game/step';
import { isBolted } from '../game/climb';
import { allModels } from '../render/models/allModels';
import { doable } from './generate';
import { allPlaced, levelBounds, placeCrane, populate, zoneLoad } from './setup';
import { ALL_LEVELS } from './tandemSetup';
import { OVERTURNED, RIVER_CAR, SPECIAL_LEVELS, TOWER_BUILD, TOWER_CLIMB } from './specialLevels';
import { t } from '../i18n';

// Fase 35: rescates y grúa torre por piezas (niveles 36–39).

const noop: unknown = new Proxy(() => noop, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : noop) });
if (typeof document === 'undefined') {
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) } });
}

function play(L: (typeof ALL_LEVELS)[number]) {
  const ses = new Session(sessionDef(`?nivel=${ALL_LEVELS.indexOf(L) + 1}`), new THREE.Scene(), allModels);
  const ctl = { ...IDLE };
  const game = new GameStep(ses, { state: () => ({ ...ctl }), drive: () => IDLE_DRIVE });
  ses.running = true;
  const ends: { fail: { title: string } | null }[] = [], msgs: string[] = [];
  ses.bus.on('end', (e) => ends.push(e as never));
  ses.bus.on('say', (e) => msgs.push(e.text));
  return { ses, game, ph: ses.act.phys, ends, ctl, msgs };
}
type Play = ReturnType<typeof play>;
const ticks = (p: Play, n: number, f?: () => void) => { for (let i = 0; i < n; i++) { f?.(); p.game.tick(FIXED_DT); } };

/** Gira la pluma hacia (x, z), con estabilizadores, y deja el gancho quieto bajo la cabeza a `y` m del suelo */
function aim(p: Play, x: number, z: number, y: number) {
  const u = p.ses.act, S = u.S;
  if (u.T.out) S.out = S.outT = 1;
  const piv = apply(u.pose, { x: u.T.piv, y: 0, z: 0 });
  S.slew = Math.atan2(-(z - piv.z), x - piv.x) - S.h;
  const pose = carrierPose(u.T, S, supportMode(S, u.T));
  p.ph.reset(S, pose);
  S.cable = p.ph.headWorld().y - y - 2 * HOOK_HALF_H;
  p.ph.reset(S, pose);
  u.pose = pose;
}
/** Pone la carga con su punto `at` (marco de la carga, cara de arriba) bajo el gancho, `gap` m por debajo, y engancha */
function hookAt(p: Play, l: Load, at: { x: number; z: number }, gap = 0.6) {
  // la pluma apunta al punto (la carga no se mueve): sale un radio un poco distinto, así que se ajusta el ángulo
  const c = l.body.translation(), want = { x: c.x + at.x, z: c.z + at.z };
  const u = p.ses.act;
  for (let k = 0; k < 40; k++) {
    aim(p, want.x, want.z, c.y + l.half.y + gap);
    const h = p.ph.headWorld(), piv = apply(u.pose, { x: u.T.piv, y: 0, z: 0 });
    const err = Math.hypot(want.x - piv.x, want.z - piv.z) - Math.hypot(h.x - piv.x, h.z - piv.z);
    if (Math.abs(err) < 0.05) break;
    u.S.Lb = Math.max(u.T.boom.min, Math.min(u.T.boom.max, u.S.Lb + err * 0.9));
  }
  ticks(p, 60);
  const msg = p.ph.toggleHook();
  expect(p.ph.attached, msg).toBe(l);
}

describe('trabajos especiales (fase 35)', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('son los niveles 36 a 39', () => {
    expect(SPECIAL_LEVELS.map((L) => ALL_LEVELS.indexOf(L) + 1)).toEqual([36, 37, 38, 39]);
  });

  for (const L of SPECIAL_LEVELS) {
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
        for (const l of P.loads) {
          const tr = l.body.translation();
          expect(Math.hypot(tr.x - l.home.x, tr.y - l.home.y, tr.z - l.home.z), l.label).toBeLessThan(0.05);
        }
        const zl = P.loads.filter((l) => zoneLoad(l.kind));
        if (zl.length) expect(allPlaced(zl.map((l) => P.placed(l)), L.zones)).toBe(false);
      });
    }
  }
});

describe('rescate del camión (fase 35)', () => {
  beforeAll(async () => { await RAPIER.init(); });
  /** Sube el cable hasta despegarlo, lo baja despacio hasta apoyarlo y suelta. Devuelve la inclinación final (°). */
  function rightIt(p: Play, pick: number) {
    const truck = p.ph.loads[0], S = p.ses.act.S;
    hookAt(p, truck, truck.picks![pick], 0.4);
    const bottom = () => p.ph.footprint(truck).bottom;
    for (let k = 0; k < 1500 && bottom() < 0.1; k++) ticks(p, 1, () => { S.cable -= 0.005; });
    ticks(p, 120, () => { S.cable -= 0.005; }); // un poco más arriba, ya colgando
    ticks(p, 120);
    for (let k = 0; k < 2400 && bottom() > 0.02; k++) ticks(p, 1, () => { S.cable += 0.004; });
    ticks(p, 300, () => { S.cable += 0.004; });
    p.ph.toggleHook();
    ticks(p, 120);
    return (p.ph.footprint(truck).tilt * 180) / Math.PI;
  }

  it('tirando del canto de los bajos queda de pie sobre las ruedas; del otro, no', () => {
    const p = play(OVERTURNED);
    expect(rightIt(p, 0)).toBeLessThan(5);
    expect(p.ends.map((e) => e.fail?.title ?? 'ok')).toEqual(['ok']);
    const q = play(OVERTURNED);
    expect(rightIt(q, 1)).toBeGreaterThan(45); // del canto del techo vuelve a quedar tumbado (o sobre el techo)
    expect(q.ends.filter((e) => !e.fail)).toEqual([]);
  }, 60_000);

  it('soltarlo de golpe lo daña', () => {
    const p = play(OVERTURNED), truck = p.ph.loads[0], S = p.ses.act.S;
    hookAt(p, truck, truck.picks![0], 0.4);
    for (let k = 0; k < 1500 && p.ph.footprint(truck).bottom < 1.5; k++) ticks(p, 1, () => { S.cable -= 0.01; });
    ticks(p, 120);
    ticks(p, 120, () => { S.cable += 0.05; }); // a 3 m/s
    expect(p.ends[0]?.fail?.title).toBe(t.climb.damageTitle);
  });
});

describe('coche en el río y grúa torre (fase 35)', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('el coche sale del agua con agua dentro (cuenta en el LMI) y escurre; dentro del agua, frena', () => {
    const p = play(RIVER_CAR), car = p.ph.loads[0], S = p.ses.act.S;
    const w = () => p.ph.works.water.get(0) ?? 0;
    ticks(p, 120);
    expect(w()).toBeCloseTo(WATER_K * car.mass, 2);
    hookAt(p, car, { x: 0, z: 0 });
    const bottom = () => p.ph.footprint(car).bottom;
    for (let k = 0; k < 2400 && bottom() < 2; k++) ticks(p, 1, () => { S.cable -= 0.01; });
    expect(bottom()).toBeGreaterThan(2);
    expect(p.ses.loadOnHook(p.ses.act)).toBeGreaterThan(car.mass + 0.6 * WATER_K * car.mass);
    expect(p.ph.tension).toBeGreaterThan(car.mass + WATER_K * car.mass * 0.6);
    const w0 = w();
    ticks(p, 600);
    expect(w()).toBeLessThan(w0 - 0.5);
    // dentro del agua, un empujón se frena mucho antes que fuera
    const q = play(RIVER_CAR), c2 = q.ph.loads[0];
    c2.body.setTranslation({ x: c2.home.x, y: c2.home.y + 0.3, z: c2.home.z }, true);
    c2.body.setLinvel({ x: 0, y: 2, z: 0 }, true);
    ticks(q, 6);
    expect(c2.body.linvel().y).toBeLessThan(2 - 6 * FIXED_DT * 9.81 - 0.1);
  }, 60_000);

  it('montaje: cada pieza se atornilla en su sitio, y solo en orden', () => {
    const p = play(TOWER_BUILD), ph = p.ph;
    const piece = (l: string) => ph.loads.find((x) => x.label === l)!;
    const put = (l: string) => {
      const L = piece(l), z = TOWER_BUILD.zones.find((q) => q.label === l)!;
      L.body.setTranslation({ x: z.x, y: z.y + L.half.y + 0.01, z: z.z }, true);
      L.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      L.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      L.body.setGravityScale(0, true); // como si colgara quieta del gancho
      ticks(p, 30);
      L.body.setGravityScale(1, true);
    };
    put('TRAMO 1');
    expect(isBolted(piece('TRAMO 1'))).toBe(false);
    expect(p.msgs).toContain(t.climb.order('BASE'));
    const t1 = piece('TRAMO 1');
    t1.body.setTranslation(t1.home, true);
    t1.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    put('BASE');
    expect(isBolted(piece('BASE'))).toBe(true);
    put('TRAMO 1');
    expect(isBolted(piece('TRAMO 1'))).toBe(true);
    for (const l of ['TRAMO 2', 'TRAMO 3', 'CABEZA', 'PLUMA', 'CONTRAPLUMA', 'CONTRAPESO']) put(l);
    expect(ph.loads.every(isBolted)).toBe(true);
    ticks(p, 30);
    expect(p.ends.map((e) => e.fail?.title ?? 'ok')).toEqual(['ok']);
  }, 30_000);

  it('trepado: con el tramo en el carril la jaula sube la parte de arriba y después mete el tramo; dos tramos ganan', () => {
    const p = play(TOWER_CLIMB), ph = p.ph, cl = TOWER_CLIMB.climb!, c = ph.works.climb!;
    const head = ph.loads.find((l) => l.label === 'CABEZA')!, y0 = head.body.translation().y;
    p.game.push('tool');
    ticks(p, 2);
    expect(p.msgs.at(-1)).toBe(t.climb.needRail);
    for (let k = 0; k < 2; k++) {
      const nu = ph.loads.find((l) => l.label === `NUEVO ${k + 1}`)!;
      nu.body.setTranslation({ x: cl.rail.x, y: cl.top + k * cl.H + nu.half.y + 0.01, z: cl.rail.z }, true);
      nu.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      ticks(p, 60);
      p.game.push('tool');
      ticks(p, Math.round((cl.H / 0.25 + 1) / FIXED_DT));
      expect(head.body.translation().y).toBeCloseTo(y0 + (k + 1) * cl.H, 2);
      p.game.push('tool');
      ticks(p, Math.round(5 / FIXED_DT));
      expect(c.done).toBe(k + 1);
      const tp = nu.body.translation();
      expect(Math.hypot(tp.x - cl.gap.x, tp.z - cl.gap.z)).toBeLessThan(0.01);
      expect(tp.y - nu.half.y).toBeCloseTo(cl.top + k * cl.H, 2);
    }
    ticks(p, 30);
    expect(p.ends.map((e) => e.fail?.title ?? 'ok')).toEqual(['ok']);
  }, 60_000);

  it('las instantáneas llevan el agua y el trepado', () => {
    for (const L of [RIVER_CAR, TOWER_CLIMB]) {
      const p = play(L);
      if (L === TOWER_CLIMB) {
        const cl = L.climb!, nu = p.ph.loads.find((l) => l.label === 'NUEVO 1')!;
        nu.body.setTranslation({ x: cl.rail.x, y: cl.top + nu.half.y + 0.01, z: cl.rail.z }, true);
        ticks(p, 60);
        p.game.push('tool');
      }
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
