import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Script } from './operator';
import { playLevel, report } from './report';
import { BARGE, FLEX_PIPE, OFFSET_COG, SLOSH_TANK, WRONG_NOTE } from '../hardLevels';

// Fase 44: los niveles de cargas difíciles (31–35) jugados enteros por un guion.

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
      yield* o.carry(o.load('AGUA'), z.x, z.z, z.y, z.y + 2, { vmax: 0.5 });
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
