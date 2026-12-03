import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { ALL_LEVELS } from '../levels/tandemSetup';
import { Session, sessionDef } from '../game/session';
import { allModels } from '../render/models/allModels';
import { CHAPTERS, chapterOpen, loadStory, markStory } from './story';
import { storyJob } from './storyUi';
import { useLang, t } from '../i18n';
import { en } from '../i18n/en';
import { es } from '../i18n/es';

// Fase 38: modo historia.

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
});
const noop: unknown = new Proxy(() => noop, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : noop) });
if (typeof document === 'undefined') {
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) } });
}

describe('modo historia (fase 38)', () => {
  beforeAll(async () => { await RAPIER.init(); });

  it('cada capítulo es un nivel que existe, con una grúa que ese nivel permite, y crece de la City 25 a la LR 3000', () => {
    expect(CHAPTERS.length).toBeGreaterThanOrEqual(10);
    expect(CHAPTERS.length).toBeLessThanOrEqual(15);
    for (const ch of CHAPTERS) {
      const L = ALL_LEVELS.find((x) => x.name === ch.level);
      expect(L, ch.level).toBeTruthy();
      expect(L!.cranes, ch.level).toContain(ch.crane);
    }
    expect(CHAPTERS[0].crane).toBe('small');
    expect(CHAPTERS.at(-1)!.crane).toBe('lr');
  });

  it('el guion tiene título, diálogo de antes y de después para cada capítulo, en los dos idiomas', () => {
    for (const lang of [es, en]) {
      expect(lang.story.chapters).toHaveLength(CHAPTERS.length);
      for (const c of lang.story.chapters) {
        expect(c.title.length).toBeGreaterThan(3);
        expect(c.intro.length).toBeGreaterThan(0);
        expect(c.outro.length).toBeGreaterThan(0);
        for (const [who] of [...c.intro, ...c.outro]) expect(lang.story.names[who], who).toBeTruthy();
      }
    }
    useLang('es');
  });

  it('?capitulo=k monta el nivel con la grúa de la empresa; uno se abre al terminar el anterior', () => {
    const j = storyJob(new URLSearchParams('capitulo=7'))!;
    expect(j.kind).toBe('historia');
    expect(j.L.cranes).toEqual([CHAPTERS[7].crane]);
    expect(j.head).toContain(t.story.chapters[7].title);
    expect(storyJob(new URLSearchParams('capitulo=99'))).toBeNull();
    const def = sessionDef('?capitulo=0');
    expect(def.job?.kind).toBe('historia');
    expect(def.ids).toEqual(['small']);
    const ses = new Session(def, new THREE.Scene(), allModels);
    expect(ses.units[0].T.name).toBe('City 25');
    store.clear();
    expect(chapterOpen(0, loadStory())).toBe(true);
    expect(chapterOpen(1, loadStory())).toBe(false);
    expect(markStory(0)).toBe(true);
    expect(markStory(0)).toBe(false);
    expect(chapterOpen(1, loadStory())).toBe(true);
    expect(chapterOpen(2, loadStory())).toBe(false);
  });
});
