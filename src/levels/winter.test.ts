import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { CRANES } from '../crane/cranes';
import { initialState } from '../crane/kinematics';
import { carrierPose } from '../crane/pose';
import { supportMode } from '../crane/ops';
import { gripK, stepDrive, type DriveCtx } from '../crane/drive';
import { Physics } from '../physics/world';
import { liftPlan, planConfigs } from './liftPlan';
import { levelBounds, placeCrane, populate } from './setup';
import { ALL_LEVELS } from './tandemSetup';
import { SNOW_SITE, WINTER_LEVELS } from './winterLevels';
import { radioSong } from '../ui/radio';
import { photoName } from '../ui/photo';

// Fase 37: nieve y hielo, radio de la cabina y modo foto.

/** Metros que recorre la AT 60 frenando desde su velocidad máxima, con ese agarre */
function brakingDistance(grip: number | undefined) {
  const T = CRANES.medium, S = initialState(T), ctx: DriveCtx = { loadHanging: false, lmiMove: 0, tilted: false, grip };
  for (let i = 0; i < 600; i++) stepDrive(T, S, { throttle: 1, steer: 0, fine: false }, 1 / 60, ctx);
  const x0 = S.x;
  for (let i = 0; i < 3000 && S.vd > 0.01; i++) stepDrive(T, S, { throttle: 0, steer: 0, fine: false }, 1 / 60, ctx);
  return S.x - x0;
}

describe('fase 37: nieve, radio y modo foto', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('el nivel 40 está detrás de los demás', () => {
    expect(WINTER_LEVELS.map((L) => ALL_LEVELS.indexOf(L) + 1)).toEqual([40]);
  });

  it('sobre hielo la grúa frena mucho peor (y sin hielo nada cambia)', () => {
    const dry = brakingDistance(undefined), ice = brakingDistance(SNOW_SITE.ice);
    expect(brakingDistance(1)).toBeCloseTo(dry, 9);
    expect(ice).toBeGreaterThan(5 * dry);
    expect(gripK({ loadHanging: false, lmiMove: 0, tilted: false, grip: 0.3 }, 1, 2)).toBeCloseTo(0.3, 9);
    expect(gripK({ loadHanging: false, lmiMove: 0, tilted: false, grip: 0.3 }, 0, 2)).toBeCloseTo(0.15, 9);
  });

  it('obra nevada: se arma sin choques; los palés pesan más que su etiqueta; el plan llega a recoger y a dejar', () => {
    const L = SNOW_SITE, T = CRANES.medium, S = initialState(T);
    placeCrane(T, S, L);
    const pose = carrierPose(T, S, supportMode(S, T));
    const P = new Physics(T, S, pose, { testLoad: false, bounds: levelBounds(L) });
    populate(P, L);
    expect(P.carrierBlocked(S.x, S.z, S.h)).toBeNull();
    for (let k = 0; k < 120; k++) P.step(S, pose);
    for (const l of P.loads) {
      expect(l.declared).toBeLessThan(l.mass);
      const t = l.body.translation();
      expect(Math.hypot(t.x - l.home.x, t.y - l.home.y, t.z - l.home.z)).toBeLessThan(0.05);
    }
    // pick & carry: recoge desde donde empieza y deja desde el otro lado de la obra
    const cf = planConfigs(T, L);
    expect(liftPlan(T, L, { x: S.x, z: S.z, h: S.h }, cf).crates.every((c) => c.pick.grade !== 'no')).toBe(true);
    expect(liftPlan(T, L, { x: 56, z: 28, h: 0 }, cf).crates.every((c) => c.place?.grade !== 'no')).toBe(true);
  });

  it('la radio compone siempre lo mismo con la misma semilla, y otra canción con otra', () => {
    const a = radioSong(7), b = radioSong(7), c = radioSong(8);
    expect(a).toEqual(b);
    expect(JSON.stringify(a.notes)).not.toBe(JSON.stringify(c.notes));
    expect(a.beats).toBe(32);
    for (const n of a.notes) {
      expect(n.t).toBeGreaterThanOrEqual(0);
      expect(n.t).toBeLessThan(a.beats);
      expect(n.midi).toBeGreaterThan(20);
      expect(n.midi).toBeLessThan(100);
    }
    expect(new Set(a.notes.map((n) => n.voice))).toEqual(new Set(['bass', 'pad', 'lead']));
  });

  it('las fotos se guardan con la fecha en el nombre', () => {
    expect(photoName(new Date(2026, 11, 2, 9, 5, 7))).toBe('grua-20261202-090507.png');
  });
});
