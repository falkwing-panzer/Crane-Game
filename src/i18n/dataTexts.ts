import { ALL_LEVELS } from '../levels/tandemSetup';
import { CRANES } from '../crane/cranes';
import { LESSONS, EXAMS } from '../school/lessons';
import { GEN_NAMES } from '../levels/generate';
import { blankLevel } from '../levels/custom';
import type { Level } from '../levels/levels';
import { TEST_HEAVY, TEST_OBSTACLES } from '../render/site';
import { TEST_COLUMN } from '../levels/tandemSetup';

// Fase 29 (solo pruebas): todos los textos de los datos que se muestran al jugador, para comprobar que cada
// idioma los tiene traducidos. Las etiquetas numeradas ("PALÉ 2", "Obra 3-1") se traducen por su prefijo.

/** Quita el número del final ("ZONA 2" → "ZONA") */
export const stem = (s: string) => s.replace(/\s[\d][\d\s-]*$/, '');

function levelTexts(L: Level, out: Set<string>) {
  out.add(L.name);
  out.add(L.type);
  if (L.brief) out.add(L.brief);
  for (const s of L.tips) out.add(s);
  for (const s of Object.values(L.why)) if (s) out.add(s);
  for (const c of L.crates) out.add(stem(c.label));
  for (const z of L.zones) out.add(stem(z.label));
}

export function dataTexts(): string[] {
  const out = new Set<string>();
  for (const L of ALL_LEVELS) levelTexts(L, out);
  for (const l of [...LESSONS, ...EXAMS]) {
    for (const c of l.site.crates) out.add(stem(c.label));
    for (const z of l.site.zones) out.add(stem(z.label));
  }
  for (const c of Object.values(CRANES)) { out.add(c.size); out.add(c.note); }
  for (const n of GEN_NAMES) out.add(n);
  for (const s of ['Reto diario', 'Contrato', 'Obra', 'CONT', 'PALÉ', 'VIGA', 'BLOQUE', 'EQUIPO', 'ZONA', 'Caja', 'MURO']) out.add(s);
  levelTexts(blankLevel(), out);
  out.add('Obra sin nombre');
  out.add(TEST_HEAVY.label);
  out.add(TEST_COLUMN.label);
  for (const o of TEST_OBSTACLES) out.add(o.label);
  // números y marcas que no se traducen
  return [...out].filter((s) => s && /[a-záéíóúñ]{2,}/i.test(s) && !/^[A-Z]{2,5}-?\d+$/.test(s));
}
