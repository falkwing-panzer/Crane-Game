import type * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraRig } from '../render/camera';
import { t } from '../i18n';

// Fase 37: modo foto (tecla 9). Pausa la simulación, oculta el HUD, deja la cámara libre (girar, acercar y desplazar
// con el ratón) y guarda la imagen en PNG (Intro o el botón). La profundidad de campo no se hizo: un pase de
// postprocesado costaba más de lo que el modo foto merecía en la gráfica integrada (ver CLAUDE.md).

/** Nombre del archivo: grua-AAAAMMDD-HHMMSS.png */
export function photoName(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `grua-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`;
}

export interface PhotoHost {
  ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls };
  cam: CameraRig;
  /** Pausa (o quita la pausa) de la simulación y de las teclas */
  pause(on: boolean): void;
}

export class PhotoMode {
  private bar: HTMLElement;
  private on = false;
  private pan = false;

  constructor(private root: HTMLElement, private host: PhotoHost) {
    const tp = t.photo;
    // se añade al activarlo: el HUD rehace el contenido de `root` después de crear esto
    this.bar = document.createElement('div');
    this.bar.className = 'photo-bar';
    this.bar.hidden = true;
    this.bar.innerHTML = `<span>${tp.help}</span>
      <button class="btn primary" data-a="shot">${tp.save}</button><button class="btn" data-a="exit">${tp.exit}</button>`;
    this.bar.querySelector('[data-a="shot"]')!.addEventListener('click', () => this.shot());
    this.bar.querySelector('[data-a="exit"]')!.addEventListener('click', () => this.toggle(false));
  }

  get active() { return this.on; }

  toggle(on = !this.on) {
    if (on === this.on) return;
    this.on = on;
    const { ctx, cam } = this.host;
    if (!this.bar.isConnected) this.root.append(this.bar);
    this.root.classList.toggle('photo', on);
    this.bar.hidden = !on;
    if (on) { this.pan = ctx.controls.enablePan; ctx.controls.enablePan = true; } else ctx.controls.enablePan = this.pan;
    cam.photo(on);
    this.host.pause(on);
  }

  /** Dibuja la escena tal cual (sin HUD) y la descarga como PNG */
  shot() {
    if (!this.on) return;
    const { renderer, scene, camera } = this.host.ctx;
    renderer.render(scene, camera);
    renderer.domElement.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = photoName(new Date());
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  }

  dispose() {
    this.toggle(false);
    this.bar.remove();
  }
}
