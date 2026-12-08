import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { clamp, type Operator, type Script } from './operator';
import { playLevel, report } from './report';
import { OVERTURNED, RIVER_CAR, TOWER_BUILD, TOWER_CLIMB } from '../specialLevels';
import { SNOW_SITE } from '../winterLevels';
import { isBolted } from '../../game/climb';
import type { Load } from '../../physics/world';

// Fase 44: trabajos especiales (36–39) y la obra nevada (40) jugados enteros por un guion.

/** La punta sobre lo que cuelga (el cable vertical) mientras se sube o se baja con `hoist` */
function* follow(o: Operator, hoist: () => number, until: () => boolean, maxS: number, what: string): Script {
  yield* o.until(until, () => {
    const p = o.phys.hookBody.translation();
    return { ...o.aim(p.x, p.z, undefined, 0.6), hoist: hoist(), fine: true };
  }, maxS, what);
}

describe('fase 44: trabajos especiales por guion', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('36 · camión volcado: tirar del canto del techo, de pie y abajo despacio', () => {
    const { op, r } = playLevel(OVERTURNED, function* (o): Script {
      yield* o.setup();
      const truck = o.load('CAMIÓN'), c = o.pos(truck), pick = truck.picks![0];
      yield* o.hookOn(truck, 4, { x: c.x + pick.x, z: c.z + pick.z });
      // sube despacio siguiendo al gancho: el camión gira sobre el canto de las ruedas hasta colgar
      const bottom = () => o.phys.footprint(truck).bottom;
      yield* follow(o, () => -0.4, () => bottom() > 0.15, 180, 'despegar el camión');
      yield* o.wait(2, () => ({ hoist: -0.2, fine: true }));
      yield* o.calm(30);
      // y abajo despacio hasta apoyarlo sobre las ruedas
      yield* follow(o, () => 0.25, () => o.phys.isResting(truck) && bottom() < 0.03, 180, 'bajar el camión');
      yield* o.wait(1.5, () => ({ hoist: 0.25, fine: true }));
      yield* o.until(() => !o.attached, () => (o.k % 15 === 0 ? { cmds: ['hook'] } : {}), 10, 'soltar');
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 600_000);

  it('37 · coche en el río: fuera del agua, escurrir y a la plataforma', () => {
    const { op, r } = playLevel(RIVER_CAR, function* (o): Script {
      yield* o.setup();
      const car = o.load('COCHE'), z = RIVER_CAR.zones[0];
      yield* o.hookOn(car, 3.8);
      yield* o.lift(3.8);
      yield* o.place(z.x, z.z, z.y, 3.8, { yawAt: () => 0, half: true });
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 600_000);

  it('38 · montaje de la grúa torre: las ocho piezas en orden', () => {
    const { op, r } = playLevel(TOWER_BUILD, function* (o): Script {
      o.verbose = true;
      yield* o.setup();
      const pieces = [...o.phys.loads].sort((p, q) => (p.seq ?? 0) - (q.seq ?? 0));
      for (const l of pieces) {
        const z = TOWER_BUILD.zones.find((q) => q.label === l.label)!;
        // por encima de la torre y de las piezas que esperan en el suelo (los tramos miden 5 m)
        const others = o.phys.loads.filter((q) => q !== l && !isBolted(q)).map((q) => o.top(q));
        const travel = Math.max(z.y + 1.5, ...others.map((h) => h + 1));
        // la contrapluma y el contrapeso van junto a la torre, a lo largo del radio: con la pluma más larga y empinada
        // cuelgan más abajo de ella (si no, la pieza toca la pluma de la grúa)
        if (l.label === 'CONTRAPLUMA') {
          yield* o.boomTo(44, 60 * Math.PI / 180);
          o.mode = 'luff';
        }
        yield* o.hookOn(l, travel, undefined, { yawAt: () => 0, half: true });
        yield* o.lift(travel);
        yield* placeBolted(o, l, z, travel);
      }
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 900_000);

  it('39 · trepado: dos tramos nuevos por el carril', () => {
    const { op, r } = playLevel(TOWER_CLIMB, function* (o): Script {
      yield* o.setup();
      const cl = TOWER_CLIMB.climb!;
      for (let k = 0; k < cl.n; k++) {
        const nu = o.load(`NUEVO ${k + 1}`), top = cl.top + k * cl.H;
        yield* o.carry(nu, cl.rail.x, cl.rail.z, top, top + 1.5, { yawAt: () => 0, half: true });
        // la jaula sube la parte de arriba (20 s) y después mete el tramo (4 s)
        const c = o.phys.works.climb!;
        yield* o.until(() => c.target > c.done * cl.H + 1e-6, () => (o.k % 30 === 0 ? { cmds: ['tool'] } : {}), 10, 'subir la jaula');
        yield* o.until(() => c.rise >= c.target, () => ({}), 40, 'jaula arriba');
        yield* o.until(() => c.done > k, () => (o.k % 30 === 0 && !c.slide ? { cmds: ['tool'] } : {}), 30, 'meter el tramo');
      }
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 900_000);

  it('40 · obra nevada: los dos palés colgados por el hielo', () => {
    const { op, r } = playLevel(SNOW_SITE, function* (o): Script {
      const z = SNOW_SITE.zones[0], R = 10;
      // pluma corta, a 10 m por delante
      for (const [i, label] of ['PALÉ 1', 'PALÉ 2'].entries()) {
        const p = o.load(label), pp = o.pos(p);
        // de vuelta por el centro de la obra (z = 28): la grúa con el palé a la izquierda o a la derecha, a 7 m
        const zc = 28;
        // (de vuelta del acopio, marcha atrás)
        if (o.u.S.x > pp.x + 1.8) yield* o.driveTo([[pp.x + 1.8, zc]], { reverse: true, v: 1.5 });
        else yield* o.driveTo([[pp.x - 6, zc], [pp.x + 1.8, zc]], { v: 1.5 });
        yield* o.hookOn(p, 4.2);
        yield* o.lift(4.2);
        // por encima de la cabina, delante a 10 m, y bajarlo a 1,8 m del suelo (por encima del otro palé)
        const piv = o.pivot();
        yield* o.go(piv.x + R, piv.z, 4.2, { tol: 0.4 });
        yield* o.go(piv.x + R, piv.z, 1.8, { tol: 0.4 });
        // conducir despacio hasta tener el palé sobre el acopio (sobre hielo frena mal: se suelta antes)
        // cada palé en su mitad del acopio
        const zx = z.x + (i ? -1.2 : 1.2); // el primero al fondo: con el segundo, el chasis no llega al primero
        yield* driveCarrying(o, zx - R + 1.8);
        yield* o.place(zx, z.z, z.y, 1.8, { tol: 0.25 });
        yield* o.lift(4.2);
      }
    });
    expect(r.end ? r.end.fail : 'sin terminar', report(op, r)).toBeNull();
  }, 900_000);
});

/** Deja una pieza en su zona y espera a que se atornille; después suelta */
function* placeBolted(o: Operator, l: Load, z: { x: number; z: number; y: number }, travel: number): Script {
  yield* o.go(z.x, z.z, travel, { tol: 0.6, calm: false, yawAt: () => 0, half: true });
  yield* o.go(z.x, z.z, travel, { tol: 0.15, yawAt: () => 0, half: true });
  yield* o.go(z.x, z.z, z.y + 0.25, { tol: 0.1, fine: true, maxS: 120, yawAt: () => 0, half: true });
  // bajar hasta que se atornille o apoye en su sitio
  const rests = () => o.phys.isResting(l) && o.low() < z.y + 0.03;
  yield* o.until(() => isBolted(l) || rests(), () => ({ ...o.aim(z.x, z.z, undefined, 0.4), hoist: o.low() > z.y + 0.01 ? 0.15 : 0, fine: true, guide: clamp(o.yawErr({ yawAt: () => 0, half: true }) * 4) }), 90, `bajar ${l.label}`);
  yield* o.until(() => isBolted(l), () => ({ hoist: 0.1, fine: true }), 5, `atornillar ${l.label}`);
  yield* o.wait(1, () => ({ hoist: 0.25, fine: true }));
  yield* o.until(() => !o.attached, () => (o.k % 15 === 0 ? { cmds: ['hook'] } : {}), 10, `soltar ${l.label}`);
  yield* o.until(() => isBolted(l), () => ({}), 15, `atornillar ${l.label} suelta`);
  yield* o.lift(travel + 1);
}

/** Conduce con la carga colgada, despacio, hasta que el eje de giro llegue a x (sobre hielo: soltar antes) */
function* driveCarrying(o: Operator, x: number): Script {
  const zc = o.u.S.z;
  yield* o.until(() => o.u.S.x > x - 0.3 && Math.abs(o.u.S.vd) < 0.02, () => {
    const S = o.u.S, d = x - S.x;
    const v = clamp(d * 0.15, 0.6);
    return { drive: { throttle: clamp((v - S.vd) * 2), steer: clamp(-(zc - S.z) * 0.3 - S.h * 2), fine: false }, hoist: o.hoistTo(1.8) };
  }, 400, 'llevar el palé');
}
