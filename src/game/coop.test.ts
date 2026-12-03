import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { FIXED_DT } from '../physics/world';
import { IDLE, IDLE_DRIVE } from './control';
import { Session, sessionDef } from './session';
import { GameStep, type Controls } from './step';
import { Recording, type StepInput } from './record';
import { allModels } from '../render/models/allModels';
import { tandemSignal } from './signals';

// Fase 30: tándem cooperativo local (dos jugadores, uno por grúa).

const noop: unknown = new Proxy(() => noop, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : noop) });
if (typeof document === 'undefined') {
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) } });
}

/** Jugador 1 quieto y jugador 2 girando a la izquierda (como el mando 2 con el stick derecho) */
const controls = (p2slew: () => number): Controls => ({
  state: () => IDLE, drive: () => IDLE_DRIVE,
  p2: () => ({ crane: { ...IDLE, slew: p2slew() }, drive: IDLE_DRIVE }),
});

function play(search: string, c: Controls) {
  const ses = new Session(sessionDef(search), new THREE.Scene(), allModels);
  const game = new GameStep(ses, c);
  ses.running = true;
  return { ses, game };
}
const state = (ses: Session) => ses.units.map((u) => ({ S: structuredClone(u.S), hook: { ...u.phys.hookBody.translation() } }));

describe('tándem cooperativo', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('?coop=1 solo con dos grúas; sin Tab: cada jugador se queda con la suya', () => {
    expect(sessionDef('?tandem=1&coop=1').coop).toBe(true);
    expect(sessionDef('?nivel=14&coop=1').coop).toBe(true);
    expect(sessionDef('?nivel=1&coop=1').coop).toBe(false);
    const { ses, game } = play('?tandem=1&coop=1', controls(() => 0));
    expect(ses.coop).toBe(true);
    const act = ses.act;
    game.push('switch');
    game.tick(FIXED_DT);
    expect(ses.act).toBe(act);
  });

  it('el mando del jugador 2 mueve solo la otra grúa, y sus acciones van a ella', () => {
    const { ses, game } = play('?tandem=1&coop=1', controls(() => 1));
    const [u1, u2] = ses.units, s1 = u1.S.slew, s2 = u2.S.slew;
    for (let i = 0; i < 60; i++) game.tick(FIXED_DT);
    expect(u1.S.slew).toBe(s1);
    expect(u2.S.slew).toBeGreaterThan(s2 + 0.01);
    // Espacio del jugador 2 (botón A): engancha con su gancho, no con el de la grúa 1
    game.push2('hook');
    game.tick(FIXED_DT);
    expect(u1.phys.attached).toBeNull();
    expect(u2.phys.attached).not.toBeNull();
  });

  it('la grabación lleva al jugador 2: la repetición da la misma partida', () => {
    let n = 0;
    const a = play('?tandem=1&coop=1', controls(() => (Math.floor(n++ / 90) % 3) - 1));
    for (let i = 0; i < 400; i++) {
      if (i === 30) a.game.push2('hook');
      if (i === 40) a.game.push('hook');
      a.game.tick(FIXED_DT);
    }
    const rec = Recording.fromJSON(JSON.parse(JSON.stringify(a.game.rec.toJSON())));
    expect(a.game.rec.toJSON().some((r) => (r as { p2?: StepInput['p2'] }).p2?.crane.slew === -1)).toBe(true);
    const b = play('?tandem=1&coop=1', controls(() => 0));
    b.game.source = rec.player();
    for (let i = 0; i < 400; i++) b.game.tick(FIXED_DT);
    expect(state(b.ses)).toEqual(state(a.ses));
  });

  it('señalero: con el cable torcido pide girar o mover la pluma hacia el gancho; recto, nada', () => {
    const base = { pivot: { x: 0, z: 0 }, tip: { x: 20, y: 30, z: 0 }, hooked: true, lmi: 0.5, tele: true };
    expect(tandemSignal({ ...base, hook: { x: 20.3, y: 10, z: 0 } })).toBeNull(); // < 2°
    expect(tandemSignal({ ...base, hooked: false, hook: { x: 25, y: 10, z: 0 } })).toBeNull();
    expect(tandemSignal({ ...base, hook: { x: 23, y: 10, z: 0 } })).toBe('sacaPluma');
    expect(tandemSignal({ ...base, tele: false, hook: { x: 23, y: 10, z: 0 } })).toBe('bajaPluma');
    expect(tandemSignal({ ...base, hook: { x: 17, y: 10, z: 0 } })).toBe('subePluma');
    // girar a la izquierda (A, giro +) lleva la punta de +x hacia −z
    expect(tandemSignal({ ...base, hook: { x: 20, y: 10, z: -3 } })).toBe('giraIzq');
    expect(tandemSignal({ ...base, hook: { x: 20, y: 10, z: 3 } })).toBe('giraDer');
    expect(tandemSignal({ ...base, lmi: 0.97, hook: { x: 20, y: 10, z: 0 } })).toBe('para');
  });
});
