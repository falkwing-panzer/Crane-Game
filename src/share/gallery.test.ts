import { describe, expect, it } from 'vitest';
import { unpack } from './codec';
import { sanitizeLevel } from '../levels/custom';
import { sessionDef } from '../game/session';
import { GALLERY } from './gallery';

// Fase 39: cada obra de la galería se abre (código válido, pasa por sanitizeLevel) y la página tiene su URL.

describe('galería de obras (fase 39)', () => {
  it('cada código se descomprime en una obra válida con su título', async () => {
    expect(GALLERY.length).toBeGreaterThan(0);
    for (const g of GALLERY) {
      const L = sanitizeLevel(await unpack(g.code));
      expect(L, g.title).toBeTruthy();
      expect(L!.name).toBe(g.title);
      expect(L!.crates.length).toBeGreaterThan(0);
      expect(L!.zones.length).toBeGreaterThan(0);
    }
  });

  it('?galeria=1 es una página sobre el menú (sin partida)', () => {
    const d = sessionDef('?galeria=1');
    expect(d.gallery).toBe(true);
    expect(d.showMenu).toBe(true);
    expect(d.L).toBeNull();
    expect(d.editor).toBeNull();
  });
});
