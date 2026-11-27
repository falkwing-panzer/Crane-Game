import * as THREE from 'three';
import type { CraneState } from '../crane/kinematics';
import { apply, type Pose } from '../crane/pose';
import { hookCamPose, type HookAnchor } from './camera';

// Fase 30: pantalla dividida del tándem cooperativo. La mitad izquierda es la cámara de siempre (jugador 1, con
// todos sus modos); la derecha, una cámara del jugador 2 que sigue a su grúa (seguimiento, cabina o gancho, con el
// botón Y de su mando). Coste: la escena se dibuja dos veces por cuadro; la segunda reutiliza el mapa de sombras de
// la primera (encuadrado para el jugador 1: lejos de él, la mitad derecha puede quedar sin sombras).

export type SplitMode = 'seguir' | 'cabina' | 'gancho';
const ORDER: SplitMode[] = ['seguir', 'cabina', 'gancho'];

export class SplitView {
  readonly cam = new THREE.PerspectiveCamera(55, 1, 0.3, 1600);
  mode: SplitMode = 'seguir';
  private yaw = 0;
  private started = false;
  private fpos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private vp = new THREE.Vector4();
  private size = new THREE.Vector2();

  constructor(main: THREE.PerspectiveCamera, private camSize: number) {
    this.cam.far = main.far;
    this.cam.layers.mask = main.layers.mask;
  }

  /** Botón Y del jugador 2: siguiente modo */
  cycle() {
    this.mode = ORDER[(ORDER.indexOf(this.mode) + 1) % ORDER.length];
    this.cam.up.set(0, 1, 0);
    return this.mode;
  }

  update(dt: number, S: CraneState, pose: Pose, eye: { x: number; y: number; z: number; fx: number; fz: number }, hook: HookAnchor) {
    const cam = this.cam, z = this.camSize;
    const c = new THREE.Vector3(pose.t.x, 0, pose.t.z);
    if (this.mode === 'seguir') {
      if (!this.started) { this.yaw = S.h + S.slew; this.started = true; }
      // detrás de la superestructura (mira hacia donde apunta la pluma), suavizado
      let dy = S.h + S.slew - this.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * (1 - Math.exp(-2 * dt));
      const k = this.fpos.lengthSq() ? 1 - Math.exp(-4 * dt) : 1;
      const want = new THREE.Vector3(-30 * z * Math.cos(this.yaw), 16 * z, 30 * z * Math.sin(this.yaw)).add(c);
      this.fpos.lerp(want, k);
      this.look.lerp(new THREE.Vector3(c.x + 8 * z * Math.cos(this.yaw), 6 * z, c.z - 8 * z * Math.sin(this.yaw)), k);
      cam.up.set(0, 1, 0);
      cam.position.copy(this.fpos);
      cam.lookAt(this.look);
    } else if (this.mode === 'gancho') {
      const p = hookCamPose(hook);
      cam.position.set(p.pos.x, p.pos.y, p.pos.z);
      cam.up.set(p.up.x, p.up.y, p.up.z);
      cam.lookAt(p.at.x, p.at.y, p.at.z);
    } else {
      const e = apply(pose, eye);
      const at = apply(pose, { x: eye.x + 20 * eye.fx, y: eye.y - 1.2, z: eye.z + 20 * eye.fz });
      cam.up.set(0, 1, 0);
      cam.position.set(e.x, e.y, e.z);
      cam.lookAt(at.x, at.y, at.z);
    }
    cam.updateMatrixWorld();
  }

  /**
   * Dibuja las dos mitades: la izquierda con la cámara principal y la derecha con la del jugador 2 (sin rehacer las
   * sombras). Devuelve las llamadas de dibujo y triángulos de la segunda.
   */
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, main: THREE.PerspectiveCamera) {
    r.getSize(this.size);
    const w = this.size.x, h = this.size.y, half = Math.floor(w / 2);
    const aspect = half / Math.max(1, h);
    if (main.aspect !== aspect) { main.aspect = aspect; main.updateProjectionMatrix(); }
    if (this.cam.aspect !== aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
    r.getViewport(this.vp);
    r.setScissorTest(true);
    r.setViewport(0, 0, half, h);
    r.setScissor(0, 0, half, h);
    r.render(scene, main);
    const info = r.info.render, c0 = info.calls, t0 = info.triangles;
    const au = r.shadowMap.autoUpdate, ac = r.autoClear;
    r.shadowMap.autoUpdate = false;
    r.setViewport(w - half, 0, half, h);
    r.setScissor(w - half, 0, half, h);
    r.render(scene, this.cam);
    const calls = info.calls, triangles = info.triangles;
    info.calls += c0;
    info.triangles += t0;
    r.shadowMap.autoUpdate = au;
    r.autoClear = ac;
    r.setScissorTest(false);
    r.setViewport(this.vp);
    return { calls, triangles };
  }

  /** Al desmontar: la cámara principal vuelve a ocupar toda la pantalla */
  static restore(r: THREE.WebGLRenderer, main: THREE.PerspectiveCamera) {
    const s = r.getSize(new THREE.Vector2());
    main.aspect = s.x / Math.max(1, s.y);
    main.updateProjectionMatrix();
  }
}
