import { Operator, levelN, type Script } from './operator';
import type { Level } from '../levels';

// Fase 44: jugar un nivel con un guion y dejar en la salida el tiempo, las estrellas y lo que pasó.

export function report(op: Operator, r: { end: unknown; t: number }) {
  return `t=${r.t.toFixed(0)} fin=${JSON.stringify(r.end)} | ${op.log.slice(-10).join(' | ')} | ${op.says.slice(-10).join(' | ')}`;
}

export function playLevel(L: Level, script: (o: Operator) => Script, q = '', maxS = 1800) {
  const op = new Operator(`?nivel=${levelN(L)}${q}`);
  const r = op.play(script, maxS);
  const run = op.ses.run;
  if (!r.end) {
    // sin terminar: dónde quedó cada carga
    for (const l of op.phys.loads) {
      const f = op.phys.footprint(l);
      op.log.push(`${l.label}: (${f.x.toFixed(2)}, ${f.z.toFixed(2)}) ±(${f.hx.toFixed(2)}, ${f.hz.toFixed(2)}) fondo ${f.bottom.toFixed(2)} inclinada ${(f.tilt * 57.3).toFixed(1)}° ${op.phys.placed(l) ? 'quieta' : 'moviéndose o enganchada'}`);
    }
  }
  console.log(`${levelN(L)} ${L.name}: ${r.t.toFixed(0)} s (par ${L.par}) estrellas ${r.end?.stars} dice [${[...new Set(op.says)].slice(-12).join(' / ')}] fallo ${JSON.stringify(r.end?.fail)} golpes ${run.bumps} duros ${run.hard} | ${op.log.join(' | ')}`);
  return { op, r };
}
