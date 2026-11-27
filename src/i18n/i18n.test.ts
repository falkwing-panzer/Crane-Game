import { afterEach, describe, expect, it } from 'vitest';
import { es } from './es';
import { en } from './en';
import { DATA_EN } from './data.en';
import { dataTexts } from './dataTexts';
import { dtext, num, pickLang, t, useLang } from './index';

// Fase 29: inglés completo, sin textos sueltos en español.

/** Palabras que delatan un texto en español (en inglés no aparecen) */
const SPANISH = /[áéíóúñ¿¡]|\b(el|la|los|las|de|que|con|para|una|por|sin|grúa|carga|pluma|gancho|nivel|obra|zona)\b/i;

/** Todos los textos de un objeto de idioma (las funciones se llaman con valores de prueba) */
function strings(v: unknown, path = '', out: [string, string][] = []): [string, string][] {
  if (typeof v === 'string') out.push([path, v]);
  else if (typeof v === 'function') {
    const tries: unknown[][] = [Array(v.length).fill(1), Array(v.length).fill('2026-01-02'), Array(v.length).fill(true)];
    for (const args of tries) {
      try { strings(v(...args), path, out); break; } catch { /* siguiente */ }
    }
  } else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strings(x, path ? `${path}.${k}` : k, out);
  return out;
}

/** Forma de un objeto de idioma: claves y largo de las listas */
function shape(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shape);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]));
  return typeof v;
}

describe('idiomas', () => {
  afterEach(() => useLang('es'));

  it('el inglés tiene las mismas claves, listas y registros que el español', () => {
    expect(shape(en)).toEqual(shape(es));
  });

  it('ningún texto de la interfaz en inglés está en español', () => {
    // las claves de text3d son los textos de la referencia (en español), no se muestran
    const bad = strings(en).filter(([p, s]) => !p.startsWith('levels.text3d') && SPANISH.test(s));
    expect(bad).toEqual([]);
  });

  it('cada texto de los datos (niveles, cargas, grúas) tiene traducción y no queda en español', () => {
    const texts = dataTexts();
    expect(texts.length).toBeGreaterThan(200);
    expect(texts.filter((s) => !(s in DATA_EN))).toEqual([]);
    expect(Object.values(DATA_EN).filter((s) => SPANISH.test(s))).toEqual([]);
    // y no sobra ninguna (se borró un texto de los datos y quedó su traducción)
    expect(Object.keys(DATA_EN).filter((s) => !texts.includes(s))).toEqual([]);
  });

  it('las etiquetas numeradas se traducen por el prefijo; en español los datos quedan igual', () => {
    useLang('en');
    expect(dtext('PALÉ 2')).toBe('PALLET 2');
    expect(dtext('Obra 4-1')).toBe('Site 4-1');
    expect(dtext('MSKU-01')).toBe('MSKU-01');
    expect(num(2.5)).toBe('2.5');
    expect(t.levels.free).toBe('Free test');
    useLang('es');
    expect(dtext('PALÉ 2')).toBe('PALÉ 2');
    expect(num(2.5)).toBe('2,5');
  });

  it('el idioma: el de la URL, si no el guardado, si no el del navegador (español o, si no, inglés)', () => {
    expect(pickLang('?idioma=en', 'es', 'es-ES')).toBe('en');
    expect(pickLang('', 'en', 'es-ES')).toBe('en');
    expect(pickLang('', null, 'es-MX')).toBe('es');
    expect(pickLang('', null, 'en-GB')).toBe('en');
    expect(pickLang('', null, 'fr-FR')).toBe('en');
    expect(pickLang('?idioma=xx', 'zz', 'es')).toBe('es');
  });
});
