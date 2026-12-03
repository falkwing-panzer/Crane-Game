import { es, type Lang } from './es';
import { en } from './en';
import { DATA_EN } from './data.en';

export type { Lang };

// Fase 29: idioma elegido al cargar la página (?idioma=, lo guardado o el del navegador). Cambiarlo recarga la
// página, como la calidad: así ningún texto ya dibujado se queda en el idioma anterior.

export type LangId = 'es' | 'en';
export const LANGS: LangId[] = ['es', 'en'];
export const LANG_NAMES: Record<LangId, string> = { es: 'Español', en: 'English' };
const KEY = 'gruas-idioma';

const store = () => (typeof window !== 'undefined' && typeof localStorage !== 'undefined' ? localStorage : null);
const isLang = (v: unknown): v is LangId => v === 'es' || v === 'en';

/** Idioma por defecto: lo pedido en la URL, lo guardado o el del navegador (español si empieza por "es", si no inglés) */
export function pickLang(search = typeof location !== 'undefined' ? location.search : '', saved = store()?.getItem(KEY) ?? null,
  // solo el del navegador: Node 21+ también tiene `navigator` (con el idioma del sistema: inglés en la acción de GitHub)
  nav = typeof window !== 'undefined' && typeof navigator !== 'undefined' ? navigator.languages?.[0] ?? navigator.language : 'es'): LangId {
  const q = new URLSearchParams(search).get('idioma');
  if (isLang(q)) return q;
  if (isLang(saved)) return saved;
  return /^es\b/i.test(nav ?? 'es') ? 'es' : 'en';
}

export let lang: LangId = pickLang();
// ?idioma= también se guarda (así sigue al recargar, por ejemplo al cambiar la calidad)
if (typeof location !== 'undefined' && isLang(new URLSearchParams(location.search).get('idioma'))) saveLang(lang);
const TEXTS: Record<LangId, Lang> = { es, en };
const DATA: Record<LangId, Record<string, string>> = { es: {}, en: DATA_EN };

/** Textos de la interfaz en el idioma elegido */
export let t: Lang = TEXTS[lang];

/** Solo para las pruebas: cambiar de idioma sin recargar */
export function useLang(id: LangId) {
  lang = id;
  t = TEXTS[id];
}

/** Guarda el idioma (la app recarga la página después) */
export function saveLang(id: LangId) {
  try { store()?.setItem(KEY, id); } catch { /* sin almacenamiento */ }
}

/**
 * Textos de datos (nombres y fichas de los niveles, etiquetas de las cargas y zonas, notas de las grúas): en los
 * datos están en español, tal como los copió la referencia, porque la lógica los usa como nombres (la zona del
 * lastre, la carga "VIDRIO" de la escuela). Se traducen al mostrarlos.
 */
export function dtext(s: string): string {
  const d = DATA[lang];
  if (s in d) return d[s];
  // etiquetas numeradas ("PALÉ 2", "ZONA 3", "Obra 4-1"): se traduce el prefijo
  const m = /^(.*?)(\s\d[\d\s-]*)$/.exec(s);
  return m && m[1] in d ? d[m[1]] + m[2] : s;
}

/** Número con los decimales del idioma (coma en español, punto en inglés) */
export const num = (v: number, d = 1) => v.toFixed(d).replace('.', t.decimal);
/** Entero con separador de miles del idioma */
export const int = (v: number) => Math.round(v).toLocaleString(lang === 'es' ? 'es-ES' : 'en-US');
/** Número con el formato del idioma (miles y decimales) */
export const nloc = (v: number) => v.toLocaleString(lang === 'es' ? 'es' : 'en-US');
