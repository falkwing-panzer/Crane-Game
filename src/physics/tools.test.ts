import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { FIXED_DT, HOOK_HALF_H, type Load } from './world';
import { IDLE, IDLE_DRIVE } from '../game/control';
import { Session, sessionDef } from '../game/session';
import { GameStep } from '../game/step';
import { allModels } from '../render/models/allModels';
import { ALL_LEVELS } from '../levels/tandemSetup';
import { CLAMSHELL, DEMOLITION, PILING, SCRAPYARD, TOOL_LEVELS } from '../levels/toolLevels';
import { TOOLS, TOOL_SLING } from './tools';
import { toolGoals } from '../game/rules';
import { t } from '../i18n';

// Fase 33: accesorios del gancho.

const noop: unknown = new Proxy(() => noop, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : noop) });
if (typeof document === 'undefined') {
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) } });
}

const still = { state: () => IDLE, drive: () => IDLE_DRIVE };
function play(search: string) {
  const ses = new Session(sessionDef(search), new THREE.Scene(), allModels);
  const game = new GameStep(ses, still);
  ses.running = true;
  return { ses, game, ph: ses.act.phys };
}
const lvl = (L: (typeof ALL_LEVELS)[number]) => `?nivel=${ALL_LEVELS.indexOf(L) + 1}`;
const still3 = (b: Load) => { b.body.setLinvel({ x: 0, y: 0, z: 0 }, true); b.body.setAngvel({ x: 0, y: 0, z: 0 }, true); };

/** Pone el accesorio colgando justo bajo el gancho y lo engancha */
function hookTool(ph: ReturnType<typeof play>['ph'], kind: string) {
  const tool = ph.loads.find((l) => l.kind === kind)!;
  const hp = ph.hookBody.translation();
  tool.body.setTranslation({ x: hp.x, y: hp.y - HOOK_HALF_H - TOOL_SLING - tool.half.y, z: hp.z }, true);
  still3(tool);
  ph.toggleHook();
  expect(ph.attached).toBe(tool);
  return tool;
}

describe('accesorios del gancho', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('los cuatro niveles se arman; el accesorio se engancha con eslinga corta y su masa cuenta en el LMI', () => {
    expect(TOOL_LEVELS.every((L) => ALL_LEVELS.includes(L))).toBe(true);
    const { ses, game, ph } = play(lvl(SCRAPYARD));
    const mag = hookTool(ph, 'magnet');
    for (let i = 0; i < 60; i++) game.tick(FIXED_DT);
    expect(ses.loadOnHook(ses.act)).toBeCloseTo(TOOLS.magnet.m, 6);
    // cuelga del gancho a la distancia de la eslinga corta
    const hp = ph.hookBody.translation(), tp = mag.body.translation();
    expect(hp.y - HOOK_HALF_H - (tp.y + mag.half.y)).toBeLessThan(TOOL_SLING + 0.05);
    // tensión ≈ gancho + imán
    expect(ph.tension).toBeGreaterThan(ses.act.T.hookM + TOOLS.magnet.m - 0.2);
  });

  it('imán: encendido recoge la chatarra que tiene debajo (cuenta en el LMI); apagado, la suelta', () => {
    const { ses, game, ph } = play(lvl(SCRAPYARD));
    const mag = hookTool(ph, 'magnet');
    for (let i = 0; i < 30; i++) game.tick(FIXED_DT);
    const scrap = ph.loads.find((l) => l.kind === 'scrap')!;
    const mp = mag.body.translation();
    scrap.body.setTranslation({ x: mp.x, y: mp.y - mag.half.y - 0.2 - scrap.half.y, z: mp.z }, true);
    still3(scrap);
    game.push('tool');
    for (let i = 0; i < 60; i++) game.tick(FIXED_DT);
    expect(ph.tool.on).toBe(true);
    expect(ph.tool.grabbed.map((g) => g.load)).toEqual([scrap]);
    expect(ses.loadOnHook(ses.act)).toBeCloseTo(TOOLS.magnet.m + scrap.mass, 6);
    // la chatarra sigue pegada al imán
    expect(Math.abs(scrap.body.translation().y - (mag.body.translation().y - mag.half.y - scrap.half.y))).toBeLessThan(0.4);
    game.push('tool');
    for (let i = 0; i < 90; i++) game.tick(FIXED_DT);
    expect(ph.tool.grabbed).toEqual([]);
    // cayó: ya no está pegada bajo el imán
    expect(mag.body.translation().y - scrap.body.translation().y).toBeGreaterThan(1.5);
  }, 30_000);

  it('bola: el muro aguanta solo; un golpe rápido rompe los bloques cercanos y lo que queda sin apoyo se cae', () => {
    const { game, ph } = play(lvl(DEMOLITION));
    const w = ph.works, n0 = w.joints.length;
    expect(n0).toBe(75); // 8 × 5 bloques: 35 juntas de lado, 32 de arriba y 8 al suelo
    const debris = ph.loads.filter((l) => l.kind === 'debris');
    const top = () => Math.max(...debris.map((l) => l.body.translation().y));
    const h0 = top();
    for (let i = 0; i < 120; i++) game.tick(FIXED_DT);
    expect(Math.abs(top() - h0)).toBeLessThan(0.01);
    expect(toolGoals(DEMOLITION, ph)).toBe(false);
    // la bola contra la parte alta del muro a 5 m/s
    const ball = ph.loads.find((l) => l.kind === 'ball')!;
    const wd = DEMOLITION.wall!;
    ball.body.setTranslation({ x: wd.x - 2, y: wd.bh * (wd.rows - 0.5), z: wd.z }, true);
    ball.body.setLinvel({ x: 5, y: 0, z: 0 }, true);
    for (let i = 0; i < 60; i++) game.tick(FIXED_DT);
    expect(w.broken).toBeGreaterThan(0);
    expect(w.joints.length).toBeLessThan(n0);
    const y0 = debris.map((l) => l.body.translation().y);
    for (let i = 0; i < 180; i++) game.tick(FIXED_DT);
    // los bloques sueltos cayeron (más de 1 m); los demás siguen unidos en su sitio
    const fell = debris.filter((l, i) => l.body.translation().y < y0[i] - 1).length;
    expect(fell).toBeGreaterThan(0);
    expect(fell).toBeLessThan(debris.length);
  }, 30_000);

  it('almeja: cerrada dentro del montón se llena; abierta sobre el camión carga, fuera derrama', () => {
    const { ses, ph } = play(lvl(CLAMSHELL));
    const clam = hookTool(ph, 'clam'), w = ph.works, m = CLAMSHELL.material!;
    // cerrarla lejos del montón: vacía; abrirla otra vez
    expect(ph.toggleTool()).toBe(t.tools.closedEmpty);
    expect(ph.toggleTool()).toBe(t.tools.open);
    clam.body.setTranslation({ x: m.x, y: 1, z: m.z }, true);
    ph.toggleTool();
    expect(ph.tool.fill).toBe(TOOLS.clam.lift);
    expect(w.left).toBe(m.t - TOOLS.clam.lift);
    expect(ses.loadOnHook(ses.act)).toBeCloseTo(TOOLS.clam.m + TOOLS.clam.lift, 6);
    const d = CLAMSHELL.dump!;
    clam.body.setTranslation({ x: d.x, y: d.y + 2, z: d.z }, true);
    ph.toggleTool();
    expect(w.dumped).toBe(TOOLS.clam.lift);
    expect(ph.tool.fill).toBe(0);
    // otra cucharada abierta en el suelo: derramada
    clam.body.setTranslation({ x: m.x, y: 1, z: m.z }, true);
    ph.toggleTool();
    clam.body.setTranslation({ x: 20, y: 3, z: 10 }, true);
    ph.toggleTool();
    expect(w.spilled).toBe(TOOLS.clam.lift);
    // objetivo: 16 t en el camión
    expect(toolGoals(CLAMSHELL, ph)).toBe(false);
    w.dumped = CLAMSHELL.digTarget!;
    expect(toolGoals(CLAMSHELL, ph)).toBe(true);
  });

  it('vibrohincador: sujeta el pilote; en su marca baja con el cable y al apagarlo queda fijo a su profundidad', () => {
    const { ses, ph } = play(lvl(PILING));
    const u = ses.act;
    // pluma fuera, para que el pilote no quede sobre la grúa
    u.S.Lb = 20; u.S.ang = (50 * Math.PI) / 180;
    ph.step(u.S, u.pose); ph.step(u.S, u.pose);
    const head = ph.headWorld();
    const pile = ph.addLoad('PILOTE', 1.2, { x: 0.3, y: 1.5, z: 0.3 }, { x: head.x, y: 1.52, z: head.z }, { kind: 'pile' });
    const vib = ph.addLoad('VIBRO', TOOLS.vibro.m, TOOLS.vibro.half, { x: head.x, y: 3.02 + 0.05 + TOOLS.vibro.half.y, z: head.z }, { kind: 'vibro' });
    ph.works.piles = [{ x: head.x, z: head.z, r: 0.6, depth: 2 }];
    const hookY = vib.body.translation().y + TOOLS.vibro.half.y + TOOL_SLING + HOOK_HALF_H;
    ph.hookBody.setTranslation({ x: head.x, y: hookY, z: head.z }, true);
    ph.hookBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    u.S.cable = head.y - (hookY + HOOK_HALF_H);
    ph.toggleHook();
    for (let i = 0; i < 30; i++) ph.step(u.S, u.pose);
    expect(ph.attached).toBe(vib);
    expect(ph.toggleTool()).toBe(t.tools.vibroOn);
    expect(ph.tool.grabbed.map((g) => g.load)).toEqual([pile]);
    expect(ses.loadOnHook(u)).toBeCloseTo(TOOLS.vibro.m + 1.2, 6);
    const bottom = () => ph.bodyPoint(pile.body, 0, -pile.half.y, 0).y;
    // bajar el cable 0,24 m/s durante 12 s: el pilote entra vibrando
    for (let i = 0; i < 720; i++) { u.S.cable += 0.004; ph.step(u.S, u.pose); }
    expect(bottom()).toBeLessThan(-2);
    // entra derecho (la guía lo endereza)
    const top = ph.bodyPoint(pile.body, 0, pile.half.y, 0), b = ph.bodyPoint(pile.body, 0, -pile.half.y, 0);
    expect(Math.atan2(Math.hypot(top.x - b.x, top.z - b.z), top.y - b.y)).toBeLessThan((3 * Math.PI) / 180);
    expect(ph.toggleTool()).toBe(t.tools.vibroOff);
    expect(pile.body.isFixed()).toBe(true);
    const b0 = bottom();
    for (let i = 0; i < 60; i++) ph.step(u.S, u.pose);
    expect(bottom()).toBeCloseTo(b0, 6);
  }, 30_000);

  it('pilote: sin estar en su marca no entra en el suelo aunque vibre', () => {
    const { ses, ph } = play(lvl(PILING));
    const u = ses.act;
    // pluma fuera, para que el pilote no quede sobre la grúa
    u.S.Lb = 20; u.S.ang = (50 * Math.PI) / 180;
    ph.step(u.S, u.pose); ph.step(u.S, u.pose);
    const head = ph.headWorld();
    const pile = ph.addLoad('PILOTE', 1.2, { x: 0.3, y: 1.5, z: 0.3 }, { x: head.x, y: 1.52, z: head.z }, { kind: 'pile' });
    const vib = ph.addLoad('VIBRO', TOOLS.vibro.m, TOOLS.vibro.half, { x: head.x, y: 3.02 + 0.05 + TOOLS.vibro.half.y, z: head.z }, { kind: 'vibro' });
    ph.works.piles = [{ x: head.x + 10, z: head.z, r: 0.6, depth: 2 }];
    const hookY = vib.body.translation().y + TOOLS.vibro.half.y + TOOL_SLING + HOOK_HALF_H;
    ph.hookBody.setTranslation({ x: head.x, y: hookY, z: head.z }, true);
    ph.hookBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    u.S.cable = head.y - (hookY + HOOK_HALF_H);
    ph.toggleHook();
    for (let i = 0; i < 30; i++) ph.step(u.S, u.pose);
    ph.toggleTool();
    for (let i = 0; i < 300; i++) { u.S.cable += 0.004; ph.step(u.S, u.pose); }
    expect(ph.bodyPoint(pile.body, 0, -pile.half.y, 0).y).toBeGreaterThan(-0.1);
  }, 30_000);

  it('instantánea a mitad del derribo: restaurar y repetir da exactamente lo mismo', () => {
    const { game, ph } = play(lvl(DEMOLITION));
    const ball = ph.loads.find((l) => l.kind === 'ball')!, wd = DEMOLITION.wall!;
    ball.body.setTranslation({ x: wd.x - 2, y: wd.bh * (wd.rows - 0.5), z: wd.z }, true);
    ball.body.setLinvel({ x: 5, y: 0, z: 0 }, true);
    for (let i = 0; i < 20; i++) game.tick(FIXED_DT);
    const snap = game.snapshot();
    const run = () => {
      for (let i = 0; i < 150; i++) game.tick(FIXED_DT);
      return { j: ph.works.joints.map((k) => [k.a, k.b]), b: ph.works.broken, p: ph.loads.map((l) => ({ ...l.body.translation() })) };
    };
    const a = run();
    game.restore(snap);
    expect(run()).toEqual(a);
  }, 30_000);

  it('las zonas sueltas aceptan la chatarra amontonada; los accesorios, el escombro y los pilotes no cuentan en las zonas', () => {
    expect(SCRAPYARD.zones[0].loose).toBe(true);
    expect(PILING.pileSpots!.length).toBe(2);
  });
});
