import type { CraneId } from '../crane/cranes';

// Fase 38: modo historia. Grúas del Valle, una empresa pequeña: Marta (la dueña), Ernesto (el capataz), Lucía (la
// ingeniera de las obras grandes) y Pablo (un cliente que siempre tiene prisa). Cada capítulo es un nivel que ya existe,
// con la grúa que la empresa tiene en ese momento (de la City 25 a la LR 3000) y un diálogo antes y después. Los textos
// están en i18n (`t.story`); aquí, qué nivel y qué grúa. Progreso en localStorage (`gruas-historia`).

export type Speaker = 'marta' | 'ernesto' | 'lucia' | 'pablo' | 'radio';

/** Capítulo: el nivel (por su nombre en ALL_LEVELS: no cambia si se añaden niveles) y la grúa */
export interface Chapter { level: string; crane: CraneId }

export const CHAPTERS: Chapter[] = [
  { level: 'Calle estrecha', crane: 'small' },
  { level: 'Patio de contenedores', crane: 'medium' },
  { level: 'De la base a la obra', crane: 'medium' },
  { level: 'Descarga contrarreloj', crane: 'medium' },
  { level: 'Albarán equivocado', crane: 'medium' },
  { level: 'Fachada de vidrio', crane: 'medium' },
  { level: 'Turno con averías', crane: 'medium' },
  { level: 'Camión volcado', crane: 'large' },
  { level: 'Subestación', crane: 'large' },
  { level: 'Puente sobre el río', crane: 'large' },
  { level: 'Azotea a ciegas', crane: 'large' },
  { level: 'Montaje de grúa torre', crane: 'at300' },
  { level: 'Reactor de refinería', crane: 'xl' },
  { level: 'Columna de destilación', crane: 'lr' },
];

const KEY = 'gruas-historia';

/** Capítulos terminados (índices) */
export function loadStory(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n) && n >= 0 && n < CHAPTERS.length) : [];
  } catch { return []; }
}

/** Marca un capítulo como terminado; devuelve si es la primera vez */
export function markStory(k: number): boolean {
  const done = loadStory();
  if (done.includes(k)) return false;
  try { localStorage.setItem(KEY, JSON.stringify([...done, k].sort((a, b) => a - b))); } catch { /* sin almacenamiento */ }
  return true;
}

/** Un capítulo se puede jugar si es el primero o el anterior está terminado */
export const chapterOpen = (k: number, done: number[]) => k === 0 || done.includes(k - 1);
