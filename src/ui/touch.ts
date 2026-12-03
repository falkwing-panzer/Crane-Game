import type { PadAxes } from './gamepad';
import { t } from '../i18n';

// Fase 32: mandos táctiles para celular y tableta. Dos palancas en las esquinas de abajo (no tapan el centro, donde
// está la carga) y botones a los lados:
//   palanca izquierda   ↔ giro · ↕ pluma        (con 🚚: ↕ marcha · ↔ dirección)
//   palanca derecha     ↕ cable (abajo baja) · ↔ telescopio o carro (derecha saca)
//   botones             enganchar, estabilizadores, cámara, fino (se queda puesto), conducir, más (lastre, Y-guy,
//                       montaje, tabla de cargas, cambiar de grúa, ayuda)
// Sale solo con pantalla táctil y sin ratón (o con ?tactil=1; ?tactil=0 la quita). Da ejes como un mando (`PadAxes`):
// Input los usa si no hay tecla ni mando.

/** Zona muerta de las palancas (fracción del radio) */
export const STICK_DEAD = 0.12;

/** Valor de una palanca: desplazamiento (px) del dedo respecto del centro → −1…1 por eje, con zona muerta */
export function stickValue(dx: number, dy: number, radius: number): { x: number; y: number } {
  let x = dx / radius, y = dy / radius;
  const r = Math.hypot(x, y);
  if (r > 1) { x /= r; y /= r; }
  const k = (v: number) => (Math.abs(v) < STICK_DEAD ? 0 : (Math.sign(v) * (Math.abs(v) - STICK_DEAD)) / (1 - STICK_DEAD));
  return { x: k(x), y: k(y) };
}

/** Ejes de las dos palancas (y hacia abajo positiva, como la pantalla) → mandos con los signos de las teclas */
export function touchAxes(l: { x: number; y: number }, r: { x: number; y: number }, drive: boolean, fine: boolean): PadAxes {
  const neg = (v: number) => (v ? -v : 0);
  return {
    throttle: drive ? neg(l.y) : 0, steer: drive ? neg(l.x) : 0,
    slew: drive ? 0 : neg(l.x), luff: drive ? 0 : neg(l.y),
    hoist: r.y, tele: r.x, jib: 0, sl: 0, fine,
  };
}

/** ¿Mandos táctiles? ?tactil=1 / 0 manda; si no, pantalla táctil sin ratón */
export function touchWanted(search = typeof location !== 'undefined' ? location.search : '',
  mm: ((q: string) => boolean) | null = typeof matchMedia !== 'undefined' ? (q) => matchMedia(q).matches : null) {
  const q = new URLSearchParams(search).get('tactil');
  if (q === '1') return true;
  if (q === '0') return false;
  return !!mm && mm('(pointer: coarse)') && !mm('(any-pointer: fine)');
}

export type TouchTap = 'hook' | 'outriggers' | 'view' | 'ballast' | 'yguy' | 'mount' | 'tool' | 'reeve' | 'chart' | 'switch' | 'help';

export class TouchControls {
  readonly el: HTMLElement;
  private l = { x: 0, y: 0 };
  private r = { x: 0, y: 0 };
  private drive = false;
  private fine = false;

  constructor(parent: HTMLElement, private tap: (a: TouchTap) => void) {
    const tt = t.touch;
    parent.insertAdjacentHTML('beforeend', `<div class="touch" hidden>
      <div class="stick sl" data-s="l"><i></i><span>${tt.left}</span></div>
      <div class="stick sr" data-s="r"><i></i><span>${tt.right}</span></div>
      <div class="tb tl">
        <button data-a="drive" aria-pressed="false">${tt.drive}</button>
        <button data-a="fine" aria-pressed="false">${tt.fine}</button>
        <button data-a="more">${tt.more}</button>
      </div>
      <div class="tb tr">
        <button data-a="hook" class="big">${tt.hook}</button>
        <button data-a="outriggers">${tt.outriggers}</button>
        <button data-a="view">${tt.view}</button>
      </div>
      <div class="tmore" hidden>
        ${(['ballast', 'yguy', 'mount', 'tool', 'reeve', 'chart', 'switch', 'help'] as const).map((a) => `<button data-a="${a}">${tt.extra[a]}</button>`).join('')}
      </div>
    </div>`);
    this.el = parent.lastElementChild as HTMLElement;
    for (const s of this.el.querySelectorAll<HTMLElement>('.stick')) this.bindStick(s);
    const more = this.el.querySelector<HTMLElement>('.tmore')!;
    this.el.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-a]');
      if (!b) return;
      e.preventDefault();
      const a = b.dataset.a!;
      if (a === 'drive' || a === 'fine') {
        const on = a === 'drive' ? (this.drive = !this.drive) : (this.fine = !this.fine);
        b.setAttribute('aria-pressed', String(on));
        if (a === 'drive') this.el.querySelector('.sl span')!.textContent = on ? tt.leftDrive : tt.left;
        return;
      }
      if (a === 'more') { more.hidden = !more.hidden; return; }
      if (!more.hidden && b.parentElement === more) more.hidden = true;
      this.tap(a as TouchTap);
    });
  }

  /** Palanca: sigue al dedo que la tocó (varios dedos a la vez, uno por palanca) */
  private bindStick(s: HTMLElement) {
    const knob = s.querySelector('i')!;
    const out = s.dataset.s === 'l' ? this.l : this.r;
    let id: number | null = null, cx = 0, cy = 0, rad = 1;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      e.preventDefault();
      const v = stickValue(e.clientX - cx, e.clientY - cy, rad);
      out.x = v.x; out.y = v.y;
      const d = Math.min(1, Math.hypot(e.clientX - cx, e.clientY - cy) / rad), a = Math.atan2(e.clientY - cy, e.clientX - cx);
      knob.style.transform = `translate(${Math.cos(a) * d * rad}px, ${Math.sin(a) * d * rad}px)`;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null; out.x = 0; out.y = 0;
      knob.style.transform = '';
    };
    s.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const b = s.getBoundingClientRect();
      cx = b.left + b.width / 2; cy = b.top + b.height / 2; rad = b.width * 0.38;
      id = e.pointerId;
      s.setPointerCapture?.(e.pointerId);
      move(e);
    });
    s.addEventListener('pointermove', move);
    s.addEventListener('pointerup', end);
    s.addEventListener('pointercancel', end);
  }

  /** Mostrar solo con el turno en marcha (en el menú y las fichas estorban) */
  show(on: boolean) { if (this.el.hidden === on) this.el.hidden = !on; }

  /** Ejes de este cuadro (null si no se toca nada y no hay fino puesto) */
  axes(): PadAxes | null {
    const { l, r } = this;
    if (!l.x && !l.y && !r.x && !r.y && !this.fine) return null;
    return touchAxes(l, r, this.drive, this.fine);
  }
}
