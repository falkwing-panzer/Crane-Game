import { describe, expect, it } from 'vitest';
import { STICK_DEAD, stickValue, touchAxes, touchWanted } from './touch';
import { loadSettings } from './settings';
import { swSource } from './swSource';

// Fase 32: celular y tableta.

describe('mandos táctiles', () => {
  it('palanca: zona muerta, recorte al radio y valores de −1 a 1', () => {
    expect(stickValue(0, 0, 50)).toEqual({ x: 0, y: 0 });
    expect(stickValue(STICK_DEAD * 50 * 0.9, 0, 50).x).toBe(0);
    expect(stickValue(50, 0, 50)).toEqual({ x: 1, y: 0 });
    // más allá del borde, se queda en el borde (en diagonal, el largo es 1)
    const d = stickValue(200, 200, 50);
    expect(Math.hypot(d.x, d.y)).toBeLessThanOrEqual(1 + 1e-9);
    expect(stickValue(0, -100, 50).y).toBe(-1);
  });

  it('ejes con los signos de las teclas: arriba = sube la pluma / avanza; abajo a la derecha = baja el gancho', () => {
    const up = { x: 0, y: -1 }, left = { x: -1, y: 0 }, none = { x: 0, y: 0 };
    expect(touchAxes(up, none, false, false)).toMatchObject({ luff: 1, slew: 0, throttle: 0 });
    expect(touchAxes(left, none, false, false).slew).toBe(1); // izquierda = A
    expect(touchAxes(up, none, true, false)).toMatchObject({ throttle: 1, luff: 0, slew: 0 });
    expect(touchAxes(left, none, true, false).steer).toBe(1);
    expect(touchAxes(none, { x: 1, y: 1 }, false, true)).toMatchObject({ hoist: 1, tele: 1, fine: true });
  });

  it('salen con pantalla táctil sin ratón, o con ?tactil=1; ?tactil=0 las quita', () => {
    const phone = (q: string) => q === '(pointer: coarse)';
    const laptopTouch = () => true; // táctil y con ratón (o panel táctil): fine también
    expect(touchWanted('', phone)).toBe(true);
    expect(touchWanted('', laptopTouch)).toBe(false);
    expect(touchWanted('', () => false)).toBe(false);
    expect(touchWanted('?tactil=1', () => false)).toBe(true);
    expect(touchWanted('?tactil=0', phone)).toBe(false);
    expect(touchWanted('', null)).toBe(false);
  });

  it('en el celular la calidad por defecto es baja; lo guardado o ?calidad= mandan', () => {
    expect(loadSettings('', null, true).calidad).toBe('bajo');
    expect(loadSettings('', null, false).calidad).toBe('alto');
    expect(loadSettings('', '{"calidad":"medio"}', true).calidad).toBe('medio');
    expect(loadSettings('?calidad=alto', null, true).calidad).toBe('alto');
  });
});

describe('sin internet', () => {
  it('el service worker guarda la página y todos los archivos, y sirve las páginas con cualquier consulta', () => {
    const src = swSource(['assets/app.js', 'assets/rapier.wasm', 'icon.svg'], 'abc');
    expect(src).toContain("const CACHE = 'gruas-abc'");
    expect(src).toContain('"./","./assets/app.js","./assets/rapier.wasm","./icon.svg"');
    expect(src).toContain('ignoreSearch');
    expect(src).toContain('ignoreVary: true');
    // es JavaScript válido
    expect(() => new Function(src)).not.toThrow();
  });
});
