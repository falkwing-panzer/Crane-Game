import './career/job'; // fase 25: ?contrato= (se apunta en jobSources)
import './career/storyUi'; // fase 38: ?capitulo=
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { createScene, resetView, type SceneCtx } from './render/scene';
import { useStandard } from './render/models/materials';
import { SceneMark } from './render/dispose';
import { loadSettings, pixelRatio, type Settings } from './ui/settings';
import { AdaptiveScale } from './ui/adaptive';
import { loadSave } from './ui/savegame';
import { FIXED_DT } from './physics/world';
import { Input } from './ui/input';
import { nextPaint } from './ui/boot';
import { Session, sessionDef, type SessionDef } from './game/session';
import { GameStep } from './game/step';
import { Loop } from './game/loop';
import { Presenter } from './ui/presenter';
import { bindCommands } from './ui/commands';
import { TouchControls, touchWanted } from './ui/touch';
import { autoPause } from './ui/autoPause';
import { Sound } from './ui/audio';
import { loadModels, type ModelFactory } from './render/models/load';
import { CRANES } from './crane/cranes';
import { t } from './i18n';
import { prepareShared } from './share/codec';
import { replayDef, replayOf, shareLink } from './share/replay';
import { Recording } from './game/record';

/** Una partida montada: lo que hay que desmontar al cambiar de nivel o de grúa */
export interface Mounted {
  ses: Session;
  game: GameStep;
  view: Presenter;
  /** Contenedor de su HUD dentro de #hud */
  el: HTMLElement;
  /** Lo que añadió a la escena */
  mark: SceneMark;
}

/**
 * Inicia Rapier. El paquete compat (pruebas en Node) trae init(); el del navegador (fase 14: .wasm aparte, con
 * vite-plugin-wasm) ya llega iniciado al importarlo y no lo tiene.
 */
export async function initPhysics() {
  const r = RAPIER as unknown as { init?: () => Promise<void> };
  if (typeof r.init === 'function') await r.init();
}

/**
 * La aplicación (fase 14): lo que dura toda la visita (renderer y escena base, teclado y mando, sonido, bucle,
 * pausa automática) y la partida montada, que se cambia sin recargar la página: se desmonta (física, objetos y
 * memoria de la GPU, HUD, oyentes) y se monta la nueva. La URL se actualiza con history, así que los enlaces y el
 * botón Atrás siguen sirviendo. Solo cambiar la calidad recarga (el antialias es del contexto WebGL).
 */
export class App {
  readonly ctx: SceneCtx;
  readonly input = new Input();
  readonly sound: Sound;
  readonly loop: Loop;
  readonly settings: Settings;
  private root: HTMLElement;
  cur: Mounted | null = null;
  /** Número de la última apertura pedida (dos clics seguidos: gana la última) */
  private seq = 0;
  /** Cambios de partida hechos (pruebas de memoria) */
  opened = 0;
  /**
   * Calidad adaptativa (fase 15): baja la escala de resolución si los cuadros van lentos, sin pasar de la de la
   * calidad elegida. null con ?pr= (escala fija, para comparar) o con el banco de pruebas.
   */
  adaptive: AdaptiveScale | null;
  /** Escala de píxel de la calidad elegida (el tope de la adaptativa) */
  readonly basePr: number;
  /** Cada cuadro dibujado (banco de pruebas) */
  probe: ((dt: number, physMs: number, steps: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.root = root;
    this.settings = loadSettings();
    // fase 16: el material estándar (metal y rugosidad) costaba 0,5–1,5 ms de GPU por cuadro en la laptop y no se veía
    // mejor: se queda en Lambert. ?estandar=1 lo enciende para comparar (solo en calidad alta).
    useStandard(this.settings.calidad === 'alto' && new URLSearchParams(location.search).has('estandar'));
    this.ctx = createScene(canvas, this.settings.calidad);
    const params = new URLSearchParams(location.search);
    this.basePr = pixelRatio(this.settings.calidad, devicePixelRatio);
    this.adaptive = params.has('pr') || params.has('bench') ? null : new AdaptiveScale();
    this.sound = new Sound(this.settings.sonido, this.settings.volumen);
    this.loop = new Loop((dt) => this.cur?.game.tick(dt), (dt, physMs) => this.draw(dt, physMs), FIXED_DT);
    // fase 32: mandos táctiles en celulares y tabletas (solo con el turno en marcha)
    const touch = touchWanted() ? new TouchControls(root, (a) => this.input.touchTap(a)) : null;
    if (touch) { this.input.setTouch(touch); root.classList.add('touch-on'); }
    this.loop.onFrame = () => { touch?.show(!!this.cur?.ses.running); this.input.poll(); }; // mando (fase 11)
    autoPause(this.loop, canvas, root, (on) => this.input.block('pausa', on), () => !!this.cur?.ses.running);

    // Enlaces internos (menú, ficha, carteles, "☰ Niveles"): sin recargar
    root.addEventListener('click', (e) => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || a.target) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname !== location.pathname) return;
      e.preventDefault();
      void this.go(u.search);
    });
    addEventListener('popstate', () => { void this.open(location.search); });
    // estadísticas (fase 22): lo que queda sin guardar, al cerrar o esconder la pestaña
    addEventListener('pagehide', () => this.cur?.game.stats.flush());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cur?.game.stats.flush(); });
  }

  private draw(dt: number, physMs: number) {
    const c = this.cur;
    if (!c) return;
    const { loop } = this;
    c.view.draw(dt, physMs, this.input.state(), loop.paused, c.game.interp.frame(c.ses.units, loop.alpha));
    this.probe?.(dt, physMs, loop.steps);
    // calidad adaptativa: solo con la partida en marcha (en el menú o en pausa no se juzga)
    if (this.adaptive && c.ses.running && !loop.paused) {
      const s = this.adaptive.update(dt);
      if (s !== null) {
        this.ctx.renderer.setPixelRatio(this.basePr * s);
        c.view.hud.setScale(s);
      }
    }
  }

  /** Ir a otra partida (?nivel=…, ?grua=…, menú): la añade al historial y la monta */
  go(search: string) {
    const url = location.pathname + (search && search !== '?' ? search : '');
    if (url !== location.pathname + location.search) history.pushState(null, '', url);
    return this.open(location.search);
  }

  /** Monta la partida de esta URL (desmonta la anterior). La primera vez la tapa la pantalla de carga. */
  async open(search: string) {
    const my = ++this.seq;
    this.unmount();
    const note = this.opened > 0 ? this.loading() : null;
    try {
      if (note) await nextPaint();
      // fase 28: obras y repeticiones del enlace (comprimidas): se descomprimen antes de armar la partida
      await prepareShared(search, location.hash);
      const rp = replayOf(search, location.hash);
      if (rp) await prepareShared(rp.s);
      if (my !== this.seq) return;
      const def = (rp && replayDef(rp)) || sessionDef(search);
      const make = await loadModels(def.ids.map((id) => CRANES[id]));
      if (my !== this.seq) return;
      const m = this.mount(def, make);
      await this.warmUp(m);
      // mientras se compilaba se pidió otra partida: esta ya no vale
      if (my !== this.seq) { this.release(m); return; }
      this.cur = m;
      this.opened++;
      this.resume(m, search);
      if (def.replay) this.startReplay(m, def.replay);
      else if (new URLSearchParams(search).has('repeticion')) m.view.lui.show(`<h2>${t.replays.end}</h2><p>${t.replays.bad}</p><div class="row"><a class="btn primary" href="${location.pathname}">${t.levels.menuBtn}</a></div>`);
      // partida lista (antes del primer cuadro): performance.getEntriesByName('gruas-partida')
      performance.mark('gruas-partida');
    } finally {
      note?.remove();
    }
  }

  /**
   * ?continuar=1 (fase 15): la partida guardada de este nivel, si es con esta grúa; el turno sigue donde quedó. El
   * parámetro se quita de la URL (al recargar se vería la ficha, con Continuar).
   */
  private resume(m: Mounted, search: string) {
    const p = new URLSearchParams(search);
    if (!p.has('continuar')) return;
    p.delete('continuar');
    const q = p.toString();
    history.replaceState(null, '', location.pathname + (q ? `?${q}` : ''));
    const { ses, game, view } = m;
    const sv = ses.def.nivel ? loadSave(ses.def.nivel) : null;
    if (!sv || sv.crane !== ses.units[0].id) return;
    try {
      game.restore(sv.snap);
    } catch (e) {
      console.warn('No se pudo recuperar la partida guardada', e);
      return;
    }
    ses.running = true;
    view.lui.close();
    view.follow(ses.act);
    ses.bus.emit('say', { text: t.msg.continued, s: 2 });
  }

  /** Fase 28: reproduce las entradas grabadas desde el principio del turno, sin mandos del jugador */
  private startReplay(m: Mounted, r: { rec: unknown[]; head: string }) {
    const { ses, game, view } = m;
    ses.replaying = true;
    game.source = Recording.fromJSON(r.rec as Parameters<typeof Recording.fromJSON>[0]).player();
    view.lui.close();
    ses.running = true;
    view.follow(ses.act);
    const bar = document.createElement('div');
    bar.className = 'panel replay-note';
    bar.innerHTML = `<b>${t.replays.banner(r.head)}</b><small>${t.replays.note}</small><a class="btn" href="${location.pathname}">${t.replays.exit}</a>`;
    m.el.appendChild(bar);
    game.onReplayEnd = () => {
      if (!ses.run.done) view.lui.show(`<h2>${t.replays.end}</h2><p>${t.replays.note}</p><div class="row"><a class="btn primary" href="${location.pathname}">${t.levels.menuBtn}</a></div>`);
    };
  }

  /** Aviso mientras se arma la partida nueva (tapa la escena vacía) */
  private loading() {
    const el = document.createElement('div');
    el.className = 'switching';
    el.textContent = t.boot.switching;
    document.body.appendChild(el);
    return el;
  }

  /** Arma la partida (sin hacerla actual: el bucle no la toca hasta que tiene los shaders) */
  private mount(def: SessionDef, make: ModelFactory): Mounted {
    const { ctx, input, sound, settings } = this;
    resetView(ctx);
    const mark = new SceneMark(ctx.scene);
    const el = document.createElement('div');
    el.className = 'session';
    this.root.prepend(el);
    const ses = new Session(def, ctx.scene, make);
    const game = new GameStep(ses, input);
    input.coop = ses.coop; // fase 30: el segundo mando es del jugador 2
    const view = new Presenter(ctx, ses, settings, el, sound, input, (u) => { void this.go(new URL(u, location.href).search); });
    // fase 28: compartir la repetición del turno desde los carteles de nivel completado y fallido
    if (!def.replay) view.lui.shareReplay = () => shareLink(ses, game, location.search, `${ses.L?.name ?? ''} · ${ses.units[0].T.name}`);
    view.onPhotoPause = (on) => { this.loop.pause('foto', on); input.block('foto', on); };
    bindCommands(ses, game, input, view, settings, () => this.loop.paused);
    return { ses, game, view, el, mark };
  }

  /** Desmonta la partida actual: oyentes, física (Rapier), objetos de la escena y su memoria de GPU, HUD */
  unmount() {
    const c = this.cur;
    if (!c) return;
    this.cur = null;
    this.release(c);
  }

  private release(c: Mounted) {
    c.view.dispose();
    c.game.dispose();
    c.ses.bus.clear();
    // la segunda grúa del tándem comparte el mundo: se suelta antes que la que lo creó
    for (const u of [...c.ses.units].reverse()) u.phys.dispose();
    c.mark.release();
    c.el.remove();
    this.input.pause(false); // la ayuda pudo quedar abierta
  }

  /**
   * Shaders precompilados (fase 14): se compilan los de todo lo que hay en la escena, también lo que está oculto
   * (plumín, torre, lastre, cabina), y se dibuja una vez con sombras (los materiales de profundidad), detrás de la
   * pantalla de carga. Así no hay tirones la primera vez que aparece algo.
   */
  async warmUp(m: Mounted) {
    const { renderer, scene, camera } = this.ctx;
    // los modelos en su pose (algunos InstancedMesh crean sus colores por instancia al actualizarse, y eso cambia el
    // shader) y la cámara y el sol ya sobre la grúa (el encuadre de sombras sigue a la grúa)
    for (const u of m.ses.units) u.crane.update(u.S, u.pose, u.C.slR);
    const act = m.ses.act;
    m.view.cam.update(0, act.S, act.pose);
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    try {
      // compileAsync necesita KHR_parallel_shader_compile; sin ella (p. ej. WebGL por software) three avisa en la
      // consola: se compila de una vez
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
      renderer.render(scene, camera);
    } finally {
      for (const o of hidden) o.visible = false;
    }
  }
}
