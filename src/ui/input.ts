import type { CraneInput } from '../crane/kinematics';
import type { DriveInput } from '../crane/drive';
import { padAxes, padEdges, pressedList, type PadAction, type PadAxes } from './gamepad';
import type { TouchControls, TouchTap } from './touch';
import { HOLD, codeIndex, loadKeys, normCode, useKeys, type Action, type HoldAction, type KeyMap, type TapAction } from './keys';

export class Input {
  /** mandos que se mantienen: 1 mientras su tecla está pulsada */
  private k = Object.fromEntries(HOLD.map((a) => [a, 0])) as Record<HoldAction, number>;
  /** tabla de teclas (fase 14: configurable) y acción de cada tecla */
  private keys!: KeyMap;
  private idx = new Map<string, Action>();
  /**
   * Panel de teclas (fase 14): mientras está puesto, la siguiente tecla pulsada va aquí (también Esc, para cancelar)
   * y no hace nada más.
   */
  capture: ((code: string) => void) | null = null;
  /** mando (fase 11): ejes del último poll() y botones pulsados entonces */
  private pad: PadAxes | null = null;
  private padPrev: boolean[] = [];
  /** se avisó de que hay un mando conectado */
  onPad: (name: string) => void = () => {};
  private padName = '';
  /**
   * Fase 30: tándem cooperativo. El jugador 2 maneja la otra grúa con un mando: con dos mandos, el segundo (el
   * jugador 1 usa el teclado o el primero); con uno solo, ese (el jugador 1, el teclado).
   */
  coop = false;
  private pad2: PadAxes | null = null;
  private pad2Prev: boolean[] = [];
  /** Botón de un toque del jugador 2 */
  onP2: (a: PadAction) => void = () => {};
  /** Fase 32: mandos táctiles (si los hay); sus ejes cuentan como un mando cuando no hay mando de verdad */
  private touch: TouchControls | null = null;
  private tpad: PadAxes | null = null;
  onHook: () => void = () => {};
  /** X: reponer la carga (ayuda de prueba, no está en la referencia) */
  onReset: () => void = () => {};
  /** O: estabilizadores */
  onOutriggers: () => void = () => {};
  /** P: puenteo del LMI (ayuda de prueba, no está en la referencia) */
  onBypass: () => void = () => {};
  /** B: lastre */
  onBallast: () => void = () => {};
  /** Y: arriostramiento en Y */
  onYGuy: () => void = () => {};
  /** V: cambiar de cámara */
  onView: () => void = () => {};
  /** M: montaje del plumín */
  onMount: () => void = () => {};
  /** Tab: cambiar de grúa en el tándem (fase 10) */
  onSwitch: () => void = () => {};
  /** Retroceso: rebobinar 10 s (fase 15, prueba libre) */
  onRewind: () => void = () => {};
  /** N: silenciar el sonido (fase 11) */
  onMute: () => void = () => {};
  /** C: tabla de cargas (fase 20; solo interfaz) */
  onChart: () => void = () => {};
  /** Fase 23: lista de chequeo (J) */
  onChecklist: () => void = () => {};
  /** Fase 33: accesorio del gancho (I) */
  onTool: () => void = () => {};
  onReeve: () => void = () => {};
  /** Fase 37: modo foto (también con el modo foto puesto, que bloquea las demás teclas) y guardar la foto (Intro) */
  onPhoto: () => void = () => {};
  onPhotoShot: () => void = () => {};
  /** H: ayuda de controles (fase 13) */
  onHelp: () => void = () => {};
  /** Esc: cerrar la ayuda (fase 13) */
  onEscape: () => void = () => {};
  /**
   * Motivos por los que las teclas y el mando no mueven la grúa (solo H y Esc): la ayuda abierta (fase 13) o el
   * juego en pausa (fase 14: pestaña oculta, ventana sin foco, gráfica perdida).
   */
  private blocks = new Set<string>();
  private get paused() { return this.blocks.size > 0; }

  constructor(keys: KeyMap = loadKeys()) {
    this.setKeys(keys);
    const tap: Record<Exclude<TapAction, 'help'>, () => void> = {
      hook: () => this.onHook(), outriggers: () => this.onOutriggers(), ballast: () => this.onBallast(), yguy: () => this.onYGuy(),
      mount: () => this.onMount(), view: () => this.onView(), switch: () => this.onSwitch(), reset: () => this.onReset(),
      bypass: () => this.onBypass(), rewind: () => this.onRewind(), mute: () => this.onMute(), chart: () => this.onChart(), checklist: () => this.onChecklist(),
      tool: () => this.onTool(), reeve: () => this.onReeve(), photo: () => this.onPhoto(),
    };
    addEventListener('keydown', (e) => {
      const code = normCode(e.code);
      if (this.capture) {
        e.preventDefault();
        if (e.repeat) return;
        const c = this.capture;
        this.capture = null;
        c(code);
        return;
      }
      const a = this.idx.get(code);
      if (a === 'help' && !e.repeat) { this.onHelp(); return; }
      if (code === 'Escape' && !e.repeat) { this.onEscape(); return; }
      if (a === 'photo' && !e.repeat && (!this.paused || this.blocks.has('foto'))) { e.preventDefault(); this.onPhoto(); return; }
      if (code === 'Enter' && this.blocks.has('foto')) { e.preventDefault(); if (!e.repeat) this.onPhotoShot(); return; }
      // Espacio y Tab no deben desplazar la página ni mover el foco
      const grab = code === 'Space' || code === 'Tab' || a === 'hook' || a === 'switch';
      if (this.paused) { if (grab) e.preventDefault(); return; }
      if (!a) return;
      if (a in tap) {
        e.preventDefault();
        if (!e.repeat) tap[a as keyof typeof tap]();
        return;
      }
      this.k[a as HoldAction] = 1;
      e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      const a = this.idx.get(normCode(e.code));
      if (a && a in this.k) this.k[a as HoldAction] = 0;
    });
    addEventListener('blur', () => this.release());
  }

  /** Tabla de teclas en uso */
  get keyMap(): KeyMap { return this.keys; }

  /** Cambia la tabla de teclas (no la guarda: `saveKeys`) y suelta las pulsadas */
  setKeys(k: KeyMap) {
    this.keys = k;
    this.idx = codeIndex(k);
    useKeys(k);
    this.release();
  }

  /** Suelta todas las teclas pulsadas */
  release() {
    for (const a of HOLD) this.k[a] = 0;
  }

  /** Ayuda abierta: no se aceptan teclas ni mando, y se sueltan las que estaban pulsadas */
  pause(on: boolean) { this.block('ayuda', on); }

  /** Pone o quita un motivo para no aceptar teclas ni mando; siempre suelta las pulsadas */
  block(reason: string, on: boolean) {
    if (on) this.blocks.add(reason); else this.blocks.delete(reason);
    this.release();
  }

  /**
   * Mando (fase 11): lee el primer mando conectado; llamar una vez por cuadro. Los botones de un toque llaman a los
   * mismos avisos que las teclas.
   */
  poll() {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].filter((g): g is Gamepad => !!g && g.connected) : [];
    const gp = this.coop ? (pads.length >= 2 ? pads[0] : null) : pads[0] ?? null;
    this.tpad = this.touch && !this.paused ? this.touch.axes() : null;
    this.poll2(this.coop ? pads[pads.length >= 2 ? 1 : 0] ?? null : null);
    if (!gp) { this.pad = null; this.padPrev = []; this.padName = this.coop ? this.padName : ''; return; }
    if (this.paused) { this.pad = null; this.padPrev = pressedList(gp.buttons); return; }
    if (gp.id !== this.padName) { this.padName = gp.id; this.onPad(gp.id); }
    this.pad = padAxes(gp.axes, gp.buttons);
    const act: Record<PadAction, () => void> = {
      hook: () => this.onHook(), outriggers: () => this.onOutriggers(), ballast: () => this.onBallast(), view: () => this.onView(),
      mount: () => this.onMount(), yguy: () => this.onYGuy(), switch: () => this.onSwitch(),
    };
    for (const a of padEdges(this.padPrev, gp.buttons)) act[a]();
    this.padPrev = pressedList(gp.buttons);
  }

  /** Fase 32: conecta los mandos táctiles (sus botones llaman a los mismos avisos que las teclas) */
  setTouch(tc: TouchControls) {
    this.touch = tc;
  }

  /** Botón táctil (fase 32) */
  touchTap(a: TouchTap) {
    if (a === 'help') { this.onHelp(); return; }
    if (this.paused) return;
    const act: Record<Exclude<TouchTap, 'help'>, () => void> = {
      hook: () => this.onHook(), outriggers: () => this.onOutriggers(), view: () => this.onView(), ballast: () => this.onBallast(),
      yguy: () => this.onYGuy(), mount: () => this.onMount(), chart: () => this.onChart(), switch: () => this.onSwitch(),
      tool: () => this.onTool(), reeve: () => this.onReeve(),
    };
    act[a]();
  }

  /** Mando del jugador 2 (fase 30) */
  private poll2(gp: Gamepad | null) {
    if (!gp || this.paused) { this.pad2 = null; this.pad2Prev = gp ? pressedList(gp.buttons) : []; return; }
    this.pad2 = padAxes(gp.axes, gp.buttons);
    for (const a of padEdges(this.pad2Prev, gp.buttons)) this.onP2(a);
    this.pad2Prev = pressedList(gp.buttons);
  }

  /** Mandos del jugador 2 (fase 30); null sin su mando */
  p2(): { crane: CraneInput; drive: DriveInput } | null {
    const p = this.pad2;
    if (!p) return null;
    return {
      crane: { slew: p.slew, luff: p.luff, tele: p.tele, hoist: p.hoist, fine: p.fine, sl: p.sl, jib: p.jib, guide: 0 },
      drive: { throttle: p.throttle, steer: p.steer, fine: p.fine },
    };
  }

  /**
   * Vibración del mando (fase 21): efecto 'dual-rumble' en el primer mando conectado que la tenga (sin mando o sin
   * motor de vibración, no hace nada).
   */
  rumble(fx: { strong: number; weak: number; ms: number }) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const gp = [...navigator.getGamepads()].find((g) => g && g.connected) as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }) | undefined;
    const act = gp?.vibrationActuator;
    if (!act?.playEffect) return;
    act.playEffect('dual-rumble', { startDelay: 0, duration: fx.ms, strongMagnitude: fx.strong, weakMagnitude: fx.weak }).catch(() => {});
  }

  state(): CraneInput {
    const k = this.k, p = this.pad ?? this.tpad;
    // la tecla manda; si no hay tecla, el mando (proporcional)
    const m = (key: number, pad: number | undefined) => (key !== 0 ? key : pad ?? 0);
    return {
      slew: m(k.sll - k.slr, p?.slew), luff: m(k.lu - k.ld, p?.luff), tele: m(k.to - k.ti, p?.tele), hoist: m(k.hd - k.hu, p?.hoist),
      fine: !!k.fine || !!p?.fine, sl: m(k.slo - k.sli, p?.sl), jib: m(k.jd - k.ju, p?.jib), guide: m(k.tgl - k.tgr, undefined),
    };
  }

  drive(): DriveInput {
    const k = this.k, p = this.pad ?? this.tpad;
    const m = (key: number, pad: number | undefined) => (key !== 0 ? key : pad ?? 0);
    return { throttle: m(k.fw - k.bk, p?.throttle), steer: m(k.stl - k.str, p?.steer), fine: !!k.fine || !!p?.fine };
  }
}
