import { climbAction } from './climb';
import { isTool } from '../physics/tools';
import { REEVE_T, canReeve, nextFalls } from '../crane/reeving';
import { toggleOutriggers } from '../crane/ops';
import { outriggersLocked, toggleBallast, toggleMount, toggleYGuy } from '../crane/assembly';
import type { Cmd } from './record';
import { inZone } from '../levels/setup';
import type { Session, Unit } from './session';
import { t } from '../i18n';

const m = t.msg;

/**
 * Acciones de un toque sobre la simulación (fase 15: antes en ui/commands.ts, se aplicaban al pulsar). Se aplican al
 * empezar un paso (`GameStep`), así quedan en la grabación de ese paso. Solo con la grúa de pie; los avisos, por el bus.
 */
/** Todo el lastre (cargas 'ballast') está quieto dentro de su zona */
export function ballastDelivered(ses: Session) {
  const L = ses.L!, z = L.zones.find((q) => q.label === L.ballastZone);
  const phys = ses.units[0].phys;
  return !!z && phys.loads.filter((l) => l.kind === 'ballast').every((l) => { const p = phys.placed(l); return !!p && inZone(p, z); });
}

/** `u`: la grúa a la que va (fase 30: la del jugador 2 en el cooperativo); por defecto, la que se maneja */
export function runCommand(ses: Session, cmd: Cmd, u: Unit = ses.act) {
  const { bus, L, multi } = ses;
  const say = (text: string, s?: number) => bus.emit('say', { text, s, unit: u.i });
  if (cmd === 'switch') {
    // en el cooperativo cada jugador tiene su grúa
    if (!multi || ses.coop) return;
    const u = ses.switchUnit();
    bus.emit('switch', { unit: u.i });
    bus.emit('say', { text: m.switched(u.T.name, ses.tipped()), s: 2 });
    return;
  }
  if (cmd === 'bypass') {
    if (L || ses.lesson) { say(m.noBypass, 2); return; }
    ses.bypass = !ses.bypass;
    say(ses.bypass ? m.bypassOn : m.bypassOff, 2.5);
    return;
  }
  if (cmd === 'checklist') {
    // fase 23: la lista de chequeo hecha (la confirma el panel): vale para el próximo izaje
    if (ses.L?.checklist) { ses.run.checked = 1; say(m.checkDone, 2); }
    return;
  }
  if (!ses.running || ses.tipped(u)) return;
  const { T, S, C, phys, pose, jibOk } = u;
  switch (cmd) {
    case 'hook': say(phys.toggleHook()); break;
    // fase 33: accesorio del gancho (I)
    // fase 35: en el trepado, la misma tecla maneja la jaula (sin accesorio en el gancho)
    case 'tool': say(L?.climb && !isTool(phys.attached?.kind) ? climbAction(ses) : phys.toggleTool(), 2.5); break;
    // fase 34: ramales del cable (8): sin carga y con el gancho apoyado; tarda REEVE_T s
    case 'reeve': {
      const tr = t.reeve;
      if (!canReeve(T)) { say(tr.fixed, 2.5); return; }
      if (S.rv) { say(tr.busy, 2); return; }
      if (phys.attached || phys.tied) { say(tr.noLoad, 2.5); return; }
      if (!phys.hookSupported()) { say(tr.ground, 2.5); return; }
      S.rvF = nextFalls(T, C.falls);
      S.rv = REEVE_T;
      say(tr.start(S.rvF, REEVE_T), 3);
      break;
    }
    // X es una ayuda de prueba: solo en la prueba libre
    case 'reset': say(L ? m.noReset : phys.resetLoads()); break;
    case 'outriggers':
      say(toggleOutriggers(T, C, S, { loadHanging: ses.hanging(u), padsBlocked: phys.padsBlocked(S), locked: outriggersLocked(S) }), 1.8);
      break;
    case 'ballast':
      // fase 24: el lastre tiene que estar entregado en su zona (lo descarga la grúa auxiliar)
      if (L?.ballastZone && !S.cwT && !ballastDelivered(ses)) { say(m.ballastMissing, 3); return; }
      say(toggleBallast(T, S, { loadHanging: ses.hanging(u), tailBlocked: phys.tailBlocked(S, S.slew, 1) }), 1.8); break;
    case 'yguy': say(toggleYGuy(T, S, { loadHanging: ses.hanging(u) }), 2.2); break;
    case 'mount':
      if (phys.tied) { say(m.untieFirst, 2); return; }
      if (T.jibDef && !jibOk) { say(multi ? m.noJibTandem : m.noJib, 2); return; }
      say(toggleMount(T, S, { loadAttached: !!phys.attached, groundBlocked: phys.jibGroundBlocked(S, pose) }), 2.4);
      break;
  }
}
