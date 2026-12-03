import { CRANES } from '../crane/cranes';
import { jobSources, type Job } from '../game/session';
import { ALL_LEVELS } from '../levels/tandemSetup';
import { t } from '../i18n';
import { CHAPTERS, chapterOpen, loadStory } from './story';

// Fase 38: el modo historia en la interfaz: el trabajo de cada capítulo (?capitulo=k), su sitio en el menú y el
// diálogo antes y después (se puede saltar).

const ts = t.story;

/** ?capitulo=k: el nivel del capítulo con la grúa que tiene la empresa en ese momento */
export function storyJob(p: URLSearchParams): Job | null {
  const raw = p.get('capitulo');
  if (raw === null) return null;
  const k = Number(raw), ch = CHAPTERS[k];
  if (!Number.isInteger(k) || !ch) return null;
  const base = ALL_LEVELS.find((L) => L.name === ch.level);
  if (!base) return null;
  return {
    kind: 'historia', L: { ...base, cranes: [ch.crane], rec: ch.crane }, key: `historia-${k}`,
    head: ts.head(k + 1, ts.chapters[k].title), url: `?capitulo=${k}`, note: ts.note(CRANES[ch.crane].name), chapter: k,
  };
}

jobSources.push(storyJob);

/** URL de un capítulo */
export const chapterUrl = (k: number) => `${location.pathname}?capitulo=${k}`;

/** La historia en el menú: un capítulo detrás de otro */
export function storyMenu(): string {
  const done = loadStory();
  return `<div class="eyebrow">${ts.menuHead}</div><p class="school-text">${ts.menuText}</p>
    <div class="levels story">${CHAPTERS.map((ch, k) => {
      const open = chapterOpen(k, done), ok = done.includes(k);
      const inner = `<small>${ts.chapterN(k + 1)} · ${CRANES[ch.crane].name}</small><b>${ts.chapters[k].title}</b><small>${ok ? ts.done : open ? ts.todo : ts.locked}</small>`;
      return open ? `<a class="lvl${ok ? ' done' : ''}" href="${chapterUrl(k)}">${inner}</a>` : `<div class="lvl locked">${inner}</div>`;
    }).join('')}</div>`;
}

/**
 * Diálogo: una línea cada vez con quién habla; Seguir pasa a la siguiente y Saltar las quita todas. `onDone` al
 * terminar (también al saltar). Devuelve una función que lo cierra.
 */
export function dialogue(root: HTMLElement, lines: [string, string][], onDone: () => void = () => {}) {
  const el = document.createElement('div');
  el.className = 'overlay dialogue';
  root.append(el);
  let i = 0;
  const close = () => { if (!el.isConnected) return; el.remove(); onDone(); };
  const show = () => {
    if (i >= lines.length) { close(); return; }
    const [who, text] = lines[i];
    el.innerHTML = `<div class="lcard talk"><div class="who">${ts.names[who] ?? who}</div><p>${text}</p>
      <div class="row"><button class="btn" data-a="skip">${ts.skip}</button><button class="btn primary" data-a="next">${ts.next}</button></div></div>`;
    el.querySelector('[data-a="next"]')!.addEventListener('click', () => { i++; show(); });
    el.querySelector('[data-a="skip"]')!.addEventListener('click', close);
    el.querySelector<HTMLButtonElement>('[data-a="next"]')!.focus();
  };
  show();
  return close;
}
