import { boltStep } from './climb';
import { FIXED_DT, type Physics } from '../physics/world';
import { bendAngle } from '../physics/hard';
import type { Failure } from './events';
import type { Session } from './session';
import { t } from '../i18n';

// Fase 34: reglas de las cargas difíciles (solo en sus niveles). Valores del juego, ver Decisiones en CLAUDE.md.

const deg = (r: number) => Math.round((r * 180) / Math.PI);
const D = Math.PI / 180;
/** Centro de gravedad descentrado: aviso al colgar ladeada más de TILT_WARN; más de TILT_T s por encima de TILT_FAIL, falla */
export const TILT_WARN = 5 * D, TILT_FAIL = 10 * D, TILT_T = 4;
/** Peso desconocido: segundos colgando con el LMI (dinámico) en sobrecarga antes de fallar */
export const OVER_FAIL_T = 3;
/** Depósito: derrames que se aceptan (cada uno es una falta) */
export const SPILL_MAX = 4;
/** Tubería: aviso al doblarse más de BEND_WARN; más de BEND_T s por encima de BEND_FAIL, falla */
export const BEND_WARN = 4 * D, BEND_FAIL = 7 * D, BEND_T = 1.5;

/** Lo que las reglas del nivel le prestan a estas */
export interface HardHost { ses: Session; bump(text: string): void; finish(f: Failure): void }

/** La mayor inclinación de las juntas de la tubería (rad) */
export function maxBend(phys: Physics) {
  let m = 0;
  for (const k of phys.works.links) m = Math.max(m, bendAngle(phys.loads[k.a].body, phys.loads[k.b].body));
  return m;
}

/** Después de cada paso. Devuelve false si el nivel falló. */
export function hardRules(h: HardHost): boolean {
  const { ses } = h, run = ses.run, dt = FIXED_DT, tr = t.hard;
  const say = (text: string, s = 2.5) => ses.bus.emit('say', { text, s });
  for (const u of ses.units) {
    const a = u.phys.attached;
    const hanging = !!a && ses.hanging(u);
    // centro de gravedad descentrado: la carga cuelga ladeada
    if (a?.picks && hanging && a.kind !== 'wreck') {
      const tilt = u.phys.footprint(a).tilt;
      if (tilt > TILT_WARN && !run.cogW) { run.cogW = 1; say(tr.tiltWarn(deg(tilt)), 3); }
      run.cogT = tilt > TILT_FAIL ? run.cogT + dt : 0;
      if (run.cogT > TILT_T) { h.finish({ title: tr.tiltTitle, text: tr.tiltFail }); return false; }
    } else if (!a || !hanging) { run.cogT = 0; run.cogW = 0; }
    // peso desconocido: el albarán dice menos; el LMI dinámico (tensión medida) pasa del 100 %
    if (a?.declared !== undefined && hanging) {
      if (u.dyn.lmi >= 1) {
        if (!run.ovW) {
          run.ovW = 1;
          h.bump(tr.overWarn(Math.max(0, u.phys.tension - u.T.hookM), a.declared));
          ses.bus.emit('prox', {});
        }
        run.ovT += dt;
        if (run.ovT > OVER_FAIL_T) { h.finish({ title: tr.overTitle, text: tr.overFail }); return false; }
      }
    } else if (!hanging) { run.ovT = 0; run.ovW = 0; }
  }
  const phys = ses.units[0].phys, w = phys.works;
  // fase 35: montaje de la grúa torre (las piezas se atornillan en orden)
  if (ses.L?.bolt) {
    const msg = boltStep(ses);
    if (msg && msg !== run.boltMsg) { run.boltMsg = msg; say(msg, 3); }
  }
  // depósito con líquido: cada vez que rebosa, falta
  if (w.spills > run.spl) {
    run.spl = w.spills;
    h.bump(tr.spill);
    if (run.spl > SPILL_MAX) { h.finish({ title: tr.spillTitle, text: tr.spillFail }); return false; }
  }
  // tubería por tramos: doblada por sus juntas
  if (w.links.length) {
    const b = maxBend(phys);
    if (b > BEND_WARN && Math.floor(run.t * 4) !== Math.floor((run.t - dt) * 4)) say(tr.bendWarn(deg(b)), 1);
    run.bendT = b > BEND_FAIL ? run.bendT + dt : 0;
    if (run.bendT > BEND_T) { h.finish({ title: tr.bendTitle, text: tr.bendFail }); return false; }
  }
  return true;
}
