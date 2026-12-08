import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { Operator, levelN, type Script } from './operator';
import { BARGE, FLEX_PIPE, OFFSET_COG, SLOSH_TANK, WRONG_NOTE } from '../hardLevels';
import type { Level } from '../levels';

// Fase 44: los niveles de cargas difíciles (31–35) jugados enteros por un guion.

export function report(op: Operator, r: { end: unknown; t: number }) {
  return `t=${r.t.toFixed(0)} fin=${JSON.stringify(r.end)} | ${op.log.slice(-8).join(' | ')} | ${op.says.slice(-8).join(' | ')}`;
}

export function playLevel(L: Level, script: (o: Operator) => Script, q = '', maxS = 1800) {
  const op = new Operator(`?nivel=${levelN(L)}${q}`);
  const r = op.play(script, maxS);
  const run = op.ses.run;
  console.log(`${levelN(L)} ${L.name}: ${r.t.toFixed(0)} s (par ${L.par}) estrellas ${r.end?.stars} dice [${[...new Set(op.says)].slice(-12).join(" / ")}] fallo ${JSON.stringify(r.end?.fail)} golpes ${run.bumps} duros ${run.hard} | ${op.log.join(' | ')}`);
  return { op, r };
}

describe('fase 44: cargas difíciles por guion', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('31 · carga descentrada: cada una del punto que la sube nivelada', () => {
    const { op, r } = playLevel(OFFSET_COG, function* (o): Script {
      yield* o.setup();
      for (const [label, dx, zx, zz] of [['MÁQUINA', 1.6, 15, 16], ['GRUPO', -1.1, 15, 40]] as const) {
        const l = o.load(label), p = o.pos(l);
        yield* o.hookOn(l, 3.5, { x: p.x + dx, z: p.z });
        yield* o.lift(3.5);
        yield* o.place(zx, zz, 0, 3.5);
      }
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 300_000);

  it('32 · albarán equivocado: el bulto pesado a devolución, los otros al almacén', () => {
    const { op, r } = playLevel(WRONG_NOTE, function* (o): Script {
      yield* o.setup();
      yield* o.carry(o.load('BULTO 1'), 34.4, 37, 0, 3);
      yield* o.carry(o.load('BULTO 3'), 37.8, 37, 0, 3);
      yield* o.carry(o.load('BULTO 2'), 24, 16, 0, 3);
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 300_000);

  it('33 · depósito con agua: girar suave hasta la bancada', () => {
    const { op, r } = playLevel(SLOSH_TANK, function* (o): Script {
      yield* o.setup();
      const z = SLOSH_TANK.zones[0];
      yield* o.carry(o.load('AGUA'), z.x, z.z, z.y, z.y + 2, { fine: true });
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 300_000);

  it('34 · tubería por tramos: con el balancín', () => {
    const { op, r } = playLevel(FLEX_PIPE, function* (o): Script {
      yield* o.setup();
      const sp = o.load('BALANCÍN');
      yield* o.hookOn(sp, 3);
      yield* o.lift(3);
      const seg = o.load('TRAMO 2');
      yield* o.go(o.pos(seg).x, o.pos(seg).z, o.top(seg) + 0.6, { tol: 0.2 });
      yield* o.until(() => o.phys.tool.grabbed.length > 0, () => (o.k % 15 === 0 ? { cmds: ['tool'] } : {}), 5, 'colgar los tramos');
      yield* o.lift(3);
      // de lado mientras gira la grúa (21 m: a lo largo del radio chocaría con ella) y alineada con los soportes al final
      const side = () => o.bearing() + Math.PI / 2;
      const tip = o.tip();
      yield* o.go(tip.x, tip.z, 3, { yawAt: side, half: true, calm: false, tol: 1 });
      const z = FLEX_PIPE.zones[0];
      yield* o.go(z.x, z.z, 3, { yawAt: side, half: true, calm: false, tol: 1, fine: true });
      yield* o.place(z.x, z.z, z.y, 3, { release: 'tool', yawAt: () => 0, half: true, fine: true });
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 300_000);

  it('35 · barcaza con oleaje: los dos contenedores al muelle', () => {
    const { op, r } = playLevel(BARGE, function* (o): Script {
      yield* o.setup();
      const zs = BARGE.zones;
      yield* o.carry(o.load('CONTENEDOR 1'), zs[1].x, zs[1].z, zs[1].y, 5);
      yield* o.carry(o.load('CONTENEDOR 2'), zs[0].x, zs[0].z, zs[0].y, 5);
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 300_000);
});
