import type * as THREE from 'three';
import { Parts } from './builder';
import type { Palette } from './materials';

/**
 * Interior de una cabina: se construye en `parent` y queda oculto. `userData.inside` le dice a la cámara que es al
 * revés que la cabina de fuera: visible solo en la vista de cabina.
 */
export function insideMeshes(parent: THREE.Object3D, pal: Palette, fn: (P: Parts) => void): THREE.Mesh[] {
  const P = new Parts();
  fn(P);
  const ms = P.build(parent, pal);
  for (const m of ms) { m.visible = false; m.userData.inside = true; }
  return ms;
}

/** Visibilidad de una pieza de la lista de cabina: la de fuera se oculta en la vista de cabina; el interior, al revés */
export const cabVisible = (m: THREE.Object3D, inCab: boolean) => (m.userData.inside ? inCab : !inCab);
