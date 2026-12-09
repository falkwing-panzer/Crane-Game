import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { clamp, type Operator, type Script } from './operator';
import { playLevel, report } from './report';
import { CLAMSHELL, DEMOLITION, PILING, SCRAPYARD } from '../toolLevels';
import { pileSurface } from '../../physics/tools';
import { wallDown } from '../../game/rules';

// Fase 44: los niveles de accesorios (27–30) jugados enteros por un guion.

/** Pulsa I hasta que el accesorio quede encendido o cerrado (on = true) o apagado o abierto */
function* toolTo(o: Operator, on: boolean): Script {
  yield* o.until(() => o.phys.tool.on === on, () => (o.k % 15 === 0 ? { cmds: ['tool'] } : {}), 5, `accesorio ${on ? 'encendido' : 'apagado'}`);
}

describe('fase 44: accesorios por guion', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('28 · almeja: cuatro cucharadas del montón al camión', () => {
    const { op, r } = playLevel(CLAMSHELL, function* (o): Script {
      yield* o.setup();
      const m = CLAMSHELL.material!, d = CLAMSHELL.dump!, travel = 6;
      yield* o.hookOn(o.load('ALMEJA'), travel);
      yield* o.lift(travel);
      for (let i = 0; i < 6 && o.phys.works.dumped < CLAMSHELL.digTarget! - 1e-6; i++) {
        // dentro del montón: el fondo de la almeja a 0,3 m de su superficie
        yield* o.go(m.x, m.z, travel, { tol: 0.6, calm: false });
        yield* o.go(m.x, m.z, pileSurface(o.phys.works) + 0.3, { tol: 0.4, maxS: 60, calm: false });
        yield* toolTo(o, true);
        yield* o.lift(travel);
        // sobre la caja del camión, abrir
        yield* o.go(d.x, d.z, d.y + 1.2, { tol: 0.4 });
        yield* toolTo(o, false);
        yield* o.lift(travel);
      }
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 600_000);

  it('29 · electroimán: toda la chatarra al contenedor', () => {
    const { op, r } = playLevel(SCRAPYARD, function* (o): Script {
      // la grúa más cerca de la chatarra y del contenedor (desde el arranque, todo queda a 25–35 m)
      yield* o.driveTo([[44, 31]]);
      yield* o.setup();
      yield* o.boomTo(22, 47 * Math.PI / 180);
      o.mode = 'luff';
      const z = SCRAPYARD.zones[0], travel = 3;
      yield* o.hookOn(o.load('IMÁN'), travel);
      yield* o.lift(travel);
      const inBin = (p: { x: number; z: number }) => Math.abs(p.x - z.x) < z.w / 2 && Math.abs(p.z - z.z) < z.d / 2;
      for (let i = 0; i < 12; i++) {
        const left = o.phys.loads.filter((l) => l.kind === 'scrap' && !inBin(o.pos(l)));
        if (!left.length) break;
        const s = left[0], p = o.pos(s);
        yield* o.go(p.x, p.z, travel, { tol: 0.6, calm: false });
        yield* o.go(p.x, p.z, o.top(s) + 0.2, { tol: 0.3, maxS: 60 });
        yield* toolTo(o, true);
        yield* o.wait(0.5);
        yield* o.lift(travel);
        yield* o.go(z.x, z.z, 2.2, { tol: 0.5, calm: false });
        yield* toolTo(o, false);
        yield* o.wait(1);
      }
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 600_000);

  it('30 · pinza y pilotes: tres tubos al estante y dos pilotes hincados', () => {
    const { op, r } = playLevel(PILING, function* (o): Script {
      // primero, junto a la pinza, los tubos y el estante
      yield* o.driveTo([[34, 29], [46, 24]]);
      yield* o.setup();
      yield* o.boomTo(26, 45 * Math.PI / 180);
      o.mode = 'luff';
      const rack = PILING.zones[0], travel = 2.5;
      yield* o.hookOn(o.load('PINZA'), travel);
      yield* o.lift(travel);
      for (let i = 0; i < 3; i++) {
        const tube = o.load(`TUBO ${i + 1}`), p = o.pos(tube);
        yield* o.go(p.x, p.z, travel, { tol: 0.6, calm: false });
        yield* o.go(p.x, p.z, o.top(tube) + 0.15, { tol: 0.2, maxS: 60 });
        yield* toolTo(o, true);
        yield* o.lift(travel);
        yield* o.place(rack.x, rack.z - 1.2 + i * 1.2, 0, travel, { release: 'tool' });
      }
      // deja la pinza en el suelo; después, junto al vibrohincador, los pilotes y sus marcas
      const g = o.pos(o.load('PINZA'));
      yield* o.place(g.x - 3, g.z, 0, travel);
      yield* o.lift(6);
      yield* o.driveTo([[44, 38]]);
      yield* o.setup();
      const piles = [o.load('PILOTE 1'), o.load('PILOTE 2')];
      yield* o.hookOn(o.load('VIBRO'), 8);
      yield* o.lift(8);
      for (const [i, spot] of PILING.pileSpots!.entries()) {
        const pile = piles[i], p = o.pos(pile);
        yield* o.go(p.x, p.z, o.top(pile) + 1, { tol: 0.6, calm: false });
        yield* o.go(p.x, p.z, o.top(pile) + 0.1, { tol: 0.15, maxS: 60 });
        yield* toolTo(o, true);
        // pilote colgando: su punta a 0,5 m del suelo sobre la marca
        yield* o.lift(0.6);
        yield* o.go(spot.x, spot.z, 0.5, { tol: 0.12, maxS: 120 });
        // bajar vibrando hasta la profundidad
        const bottom = () => o.phys.bodyPoint(pile.body, 0, -pile.half.y, 0).y;
        yield* o.until(() => bottom() <= -spot.depth + 0.05, () => ({ ...o.aim(spot.x, spot.z, undefined, 0.4), hoist: clamp((bottom() + spot.depth) * 0.8 + 0.2, 0.5), fine: true }), 120, 'hincar');
        yield* toolTo(o, false);
        yield* o.lift(8);
      }
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 600_000);

  it('27 · demolición: el muro abajo a golpes de bola', () => {
    const { op, r } = playLevel(DEMOLITION, function* (o): Script {
      o.note('empieza');
      const w = DEMOLITION.wall!;
      yield* o.hookOn(o.load('BOLA'), 3);
      yield* o.lift(3);
      const face = w.x - w.bd / 2; // cara del muro hacia la grúa
      const standing = () => o.phys.loads.filter((l) => l.kind === 'debris' && !wallDown(o.phys, l));
      const tries = new Map<unknown, number>();
      const left = () => standing().map((l) => {
        const f = o.phys.footprint(l), joined = o.phys.works.joints.some((k) => o.phys.loads[k.a] === l || o.phys.loads[k.b] === l);
        return `${l.label} centro ${o.pos(l).y.toFixed(2)} arriba ${(o.pos(l).y + (o.pos(l).y - f.bottom)).toFixed(2)} inclinado ${(f.tilt * 57.3).toFixed(0)}° ${joined ? 'unido' : 'suelto'}`;
      }).join('; ');
      for (let n = 0; n < 80 && standing().length; n++) {
        // el bloque más alto que queda en pie (los que ya se intentaron dos veces, al final)
        const b = standing().sort((p, q) => ((tries.get(p) ?? 0) >= 2 ? 1 : 0) - ((tries.get(q) ?? 0) >= 2 ? 1 : 0) || o.pos(q).y - o.pos(p).y)[0], bp = o.pos(b);
        tries.set(b, (tries.get(b) ?? 0) + 1);
        const piv = o.pivot(), dx = bp.x - piv.x, dz = bp.z - piv.z, r0 = Math.hypot(dx, dz);
        const ux = dx / r0, uz = dz / r0;
        // la bola en reposo a 0,4 m de la cara del muro (radio 0,6)
        const rest = (face - piv.x) / ux - 1.0;
        // (los restos bajos, por arriba: la bola pasa por encima de la fila de abajo, que mide 1,2 m)
        const hx = piv.x + ux * rest, hz = piv.z + uz * rest, hy = bp.y < 2.5 ? Math.max(1.25, bp.y - 0.3) : bp.y - 0.6;
        yield* o.go(hx, hz, hy, { tol: 0.4, maxS: 60, calm: false });
        // bombear el péndulo a lo largo del radio: la punta en contra de la velocidad de la bola respecto de ella
        // (como columpiar a alguien desde la punta); sin alejarse más de 3,5 m del sitio
        const t0 = o.t;
        let last = o.tip(), vmax = 0;
        while (o.t - t0 < 40 && standing().includes(b)) {
          vmax = Math.max(vmax, Math.hypot(o.swing().v.x, o.swing().v.z));
          const tip = o.tip(), sw = o.swing();
          const vt = { x: (tip.x - last.x) / (1 / 60), z: (tip.z - last.z) / (1 / 60) };
          last = tip;
          const rel = (sw.v.x - vt.x) * ux + (sw.v.z - vt.z) * uz;
          const off = (tip.x - piv.x) * ux + (tip.z - piv.z) * uz - rest;
          const luff = Math.abs(off) > 3.5 ? Math.sign(off) : rel > 0 ? 1 : -1;
          // (si la bola se queda apoyada en los escombros, arriba: que vuelva a colgar)
          const stuck = o.phys.isResting(o.attached!) && o.low() > hy + 0.05;
          yield { luff, slew: o.aim(hx, hz, 'luff').slew, hoist: stuck ? -0.5 : o.hoistTo(hy) };
        }
        o.note(`${b.label} a ${bp.y.toFixed(1)} m: bola hasta ${vmax.toFixed(2)} m/s, quedan ${standing().length}${standing().length <= 6 ? `: ${left()}` : ''}`);
      }
    }, "", 3600);
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 900_000);
});
