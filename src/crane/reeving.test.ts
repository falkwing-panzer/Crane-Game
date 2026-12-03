import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CRANES, type CraneId } from './cranes';
import { baseConfig, ratedCap, structCap } from './stability';
import { HOIST_MAX_K, LINE_PULL, REEVE_T, canReeve, fallsOptions, hoistFactor, maxFalls, nextFalls, ropeCap } from './reeving';
import { FIXED_DT } from '../physics/world';
import { IDLE, IDLE_DRIVE } from '../game/control';
import { Session, sessionDef } from '../game/session';
import { GameStep } from '../game/step';
import { allModels } from '../render/models/allModels';
import { t } from '../i18n';

// Fase 34, punto 6: ramales del cable.

const noop: unknown = new Proxy(() => noop, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : noop) });
if (typeof document === 'undefined') {
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) } });
}

describe('ramales del cable (fase 34)', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('con los ramales máximos (lo de siempre) el cable no limita nada; la LR 3000 y la SK 60 no cambian', () => {
    for (const id of Object.keys(CRANES) as CraneId[]) {
      const T = CRANES[id];
      expect(canReeve(T), id).toBe(LINE_PULL[id] !== undefined);
      if (!canReeve(T)) continue;
      const mx = maxFalls(T);
      expect(ropeCap(T, mx)).toBeGreaterThanOrEqual(T.structMax + T.hookM);
      const C = baseConfig(T), Cm = { ...C, falls: mx };
      for (const Lb of [T.boom.min, T.boom.max]) expect(structCap(T, Cm, Lb)).toBe(structCap(T, C, Lb));
      expect(hoistFactor(T, mx)).toBe(1);
      expect(fallsOptions(T)[0]).toBe(1);
      expect(fallsOptions(T).at(-1)).toBe(mx);
    }
    expect(canReeve(CRANES.lr)).toBe(false);
    expect(canReeve(CRANES.sk)).toBe(false);
    expect(maxFalls(CRANES.medium)).toBe(14); // 45 kN por ramal: 14 ramales para sus 60 t más el gancho
  });

  it('menos ramales: menos capacidad (también en ratedCap) y gancho más rápido, hasta HOIST_MAX_K', () => {
    const T = CRANES.medium, C = baseConfig(T);
    const cap0 = ratedCap(T, C, 'out', T.boom.min, 1.2, 0);
    const C2 = { ...C, falls: 2 };
    expect(structCap(T, C2, T.boom.min)).toBeCloseTo(2 * LINE_PULL.medium!, 9);
    expect(ratedCap(T, C2, 'out', T.boom.min, 1.2, 0)).toBeLessThanOrEqual(2 * LINE_PULL.medium! + 1e-6);
    expect(cap0).toBeGreaterThan(2 * LINE_PULL.medium!);
    expect(hoistFactor(T, 2)).toBe(HOIST_MAX_K);
    expect(hoistFactor(T, 12)).toBeCloseTo(14 / 12, 9);
    // la tecla baja de dos en dos y vuelve al máximo
    expect(nextFalls(T, undefined)).toBe(12);
    expect(nextFalls(T, 2)).toBe(1);
    expect(nextFalls(T, 1)).toBe(14);
  });

  it('en el juego: con carga no se cambian; con el gancho apoyado tardan REEVE_T s y la grúa no se mueve mientras', () => {
    const ses = new Session(sessionDef('?grua=medium'), new THREE.Scene(), allModels);
    const ctl = { ...IDLE };
    const game = new GameStep(ses, { state: () => ({ ...ctl }), drive: () => IDLE_DRIVE });
    ses.running = true;
    const u = ses.act, msgs: string[] = [];
    ses.bus.on('say', (e) => msgs.push(e.text));
    // gancho en el aire: no
    game.push('reeve');
    game.tick(FIXED_DT);
    expect(msgs.at(-1)).toBe(t.reeve.ground);
    // bajarlo hasta el suelo
    ctl.hoist = 1;
    for (let i = 0; i < 600 && !u.phys.hookSupported(); i++) game.tick(FIXED_DT);
    ctl.hoist = 0;
    for (let i = 0; i < 30; i++) game.tick(FIXED_DT);
    expect(u.phys.hookSupported()).toBe(true);
    game.push('reeve');
    game.tick(FIXED_DT);
    expect(u.S.rv).toBeGreaterThan(0);
    const slew0 = u.S.slew;
    ctl.slew = 1;
    for (let i = 0; i < Math.round((REEVE_T - 1) / FIXED_DT); i++) game.tick(FIXED_DT);
    expect(u.S.slew).toBe(slew0);
    expect(u.C.falls).toBeUndefined();
    ctl.slew = 0;
    for (let i = 0; i < Math.round(2 / FIXED_DT); i++) game.tick(FIXED_DT);
    expect(u.C.falls).toBe(12);
    expect(msgs.some((m) => m === t.reeve.done(12, ropeCap(u.T, 12)))).toBe(true);
  }, 30_000);
});
