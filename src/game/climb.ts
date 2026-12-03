import RAPIER from '@dimforge/rapier3d-compat';
import { inZone } from '../levels/setup';
import type { Load } from '../physics/world';
import type { Session } from './session';
import { t, dtext } from '../i18n';

// Fase 35: grúa torre por piezas. En el montaje, cada pieza se atornilla sola al dejarla en su zona (quieta, en su
// sitio y a su altura) si las anteriores ya lo están. En el trepado, la tecla del accesorio (I) maneja la jaula:
// con el tramo nuevo en el carril sube la parte de arriba un tramo; con la parte de arriba subida, mete el tramo.

/** Velocidad máxima para atornillar (m/s) */
export const BOLT_V = 0.15;

/** ¿Está fija (atornillada o montada desde el principio)? */
export const isBolted = (l: Load) => !l.body.isDynamic();

/** Cada paso, en un nivel con montaje: atornilla lo que esté en su zona, en orden. Devuelve el aviso, si hay. */
export function boltStep(ses: Session): string | null {
  const L = ses.L!, phys = ses.units[0].phys, pieces = phys.loads.filter((l) => l.seq !== undefined);
  for (const l of pieces) {
    if (isBolted(l)) continue;
    const z = L.zones.find((q) => q.label === l.label);
    if (!z || !inZone(phys.footprint(l), z)) continue;
    const before = pieces.find((p) => p.seq! < l.seq! && !isBolted(p));
    if (before) return t.climb.order(dtext(before.label));
    const v = l.body.linvel();
    if (Math.hypot(v.x, v.y, v.z) > BOLT_V) continue;
    l.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    l.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    l.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
    return t.climb.bolted(dtext(l.label));
  }
  return null;
}

/** El tramo nuevo apoyado y quieto en el carril de la jaula (o null) */
function onRail(ses: Session): Load | null {
  const L = ses.L!, cl = L.climb!, phys = ses.units[0].phys, c = phys.works.climb!;
  const railTop = cl.top + c.done * cl.H;
  return phys.loads.find((l) => {
    if (l.kind !== 'tcnew' || !l.body.isDynamic()) return false;
    const p = l.body.translation(), v = l.body.linvel();
    return Math.hypot(p.x - cl.rail.x, p.z - cl.rail.z) < 0.5 && Math.abs(p.y - l.half.y - railTop) < 0.2 && Math.hypot(v.x, v.y, v.z) < 0.1;
  }) ?? null;
}

/** Tecla I en el trepado: un paso de la jaula. Devuelve el aviso. */
export function climbAction(ses: Session): string {
  const L = ses.L!, cl = L.climb!, phys = ses.units[0].phys, c = phys.works.climb!, tc = t.climb;
  if (c.done >= cl.n) return tc.finished;
  if (c.rise < c.target || c.slide) return tc.busy;
  const raised = c.target > c.done * cl.H + 1e-6;
  const tr = onRail(ses);
  if (!tr) return raised ? tc.lost : tc.needRail;
  if (ses.units.some((u) => u.phys.attached === tr)) return tc.release;
  if (!raised) {
    c.target += cl.H;
    return tc.rising;
  }
  // el tramo entra de lado: cinemático hasta quedar fijo debajo de la parte de arriba
  const p = tr.body.translation();
  tr.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
  c.slide = { i: phys.loads.indexOf(tr), t: 0, from: { x: p.x, y: p.y, z: p.z }, to: { x: cl.gap.x, y: cl.top + c.done * cl.H + tr.half.y, z: cl.gap.z } };
  return tc.sliding;
}
