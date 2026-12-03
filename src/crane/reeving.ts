import type { CraneId, CraneSpec } from './cranes';

// Fase 34, punto 6: ramales del cable entre la cabeza y el motón. Con n ramales el cable aguanta n veces el tiro de un
// ramal y el gancho va n veces más despacio. La referencia solo los dibuja (`hookFalls`); los tiros por ramal son de
// hojas técnicas públicas de grúas parecidas (aprobados por Jesús; City 25, AT 500-8 y AT 650-8 estimados). LR 3000 y
// SK 60 no cambian de ramales. Sin tocar nada, la grúa lleva los ramales máximos: capacidad y velocidad de siempre.

/** Tiro máximo de un ramal (t) */
export const LINE_PULL: Partial<Record<CraneId, number>> = {
  small: 3.5, medium: 4.6, rt: 7.6, large: 10.7, at300: 12.4, at450: 12.8, xl: 12.8, at650: 13, crawler: 21.9,
};
/** Segundos para pasar el cable a otro número de ramales */
export const REEVE_T = 20;
/** Lo más que se acelera el gancho con pocos ramales (aproximación del juego) */
export const HOIST_MAX_K = 2.5;
/** Ramales que se dibujan como mucho */
export const DRAW_FALLS_MAX = 8;

const pull = (T: CraneSpec) => LINE_PULL[T.id as CraneId];

/** ¿Se pueden cambiar los ramales de esta grúa? */
export const canReeve = (T: CraneSpec) => pull(T) !== undefined;

/** Ramales máximos: los que hacen falta para la capacidad estructural máxima (con el gancho) */
export function maxFalls(T: CraneSpec) {
  const p = pull(T);
  return p ? Math.ceil((T.structMax + T.hookM) / p) : 0;
}

/** Ramales posibles: 1, 2 y de dos en dos hasta el máximo (el máximo siempre está) */
export function fallsOptions(T: CraneSpec): number[] {
  const mx = maxFalls(T);
  if (!mx) return [];
  const out = [1];
  for (let n = 2; n < mx; n += 2) out.push(n);
  if (mx > 1) out.push(mx);
  return out;
}

/** Ramales que lleva la grúa (`falls` sin poner = los máximos) */
export const fallsOf = (T: CraneSpec, falls: number | undefined) => falls ?? maxFalls(T);

/** Siguiente opción al pulsar la tecla: de más a menos ramales y vuelta al máximo */
export function nextFalls(T: CraneSpec, falls: number | undefined) {
  const opts = fallsOptions(T), cur = fallsOf(T, falls);
  const lower = opts.filter((n) => n < cur);
  return lower.length ? lower[lower.length - 1] : opts[opts.length - 1];
}

/** Capacidad del cable con esos ramales (t, incluye el gancho); Infinity si la grúa no cambia de ramales */
export function ropeCap(T: CraneSpec, falls: number | undefined) {
  const p = pull(T);
  return p && falls !== undefined ? p * falls : Infinity;
}

/** Cuánto más rápido va el gancho que con los ramales máximos */
export function hoistFactor(T: CraneSpec, falls: number | undefined) {
  if (falls === undefined || !canReeve(T)) return 1;
  return Math.min(HOIST_MAX_K, maxFalls(T) / falls);
}
