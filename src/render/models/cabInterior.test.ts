import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CRANES, isCrawler, type CrawlerSpec, type WheeledSpec } from '../../crane/cranes';
import { CraneModel } from '../craneModel';
import { CrawlerModel } from '../crawlerModel';
import { layout } from './layout';
import { crawlerLayout } from './crawlerLayout';
import type { Box3 } from './layout';

// Interior de la cabina (vista de cabina): cada grúa lo tiene, empieza oculto y cabe en la caja de su cabina con el
// ojo dentro.

const box = (ms: THREE.Mesh[]) => {
  const b = new THREE.Box3();
  for (const m of ms) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!); }
  return b;
};

describe('interior de la cabina', () => {
  for (const id of Object.keys(CRANES) as (keyof typeof CRANES)[]) {
    it(id, () => {
      const T = CRANES[id];
      let cab: THREE.Object3D[], c: Box3, eye: { x: number; y: number; z: number };
      if (isCrawler(T)) {
        const m = new CrawlerModel(T as CrawlerSpec), L = crawlerLayout(T as CrawlerSpec);
        cab = m.cab; c = L.opCab; eye = L.eye;
      } else {
        const m = new CraneModel(T as WheeledSpec), L = layout(T as WheeledSpec);
        cab = m.cab; c = L.noCab ? L.opCab : L.cab; eye = L.eye;
      }
      const inside = cab.filter((m) => m.userData.inside) as THREE.Mesh[];
      expect(inside.length).toBeGreaterThan(1);
      for (const m of inside) expect(m.visible).toBe(false);
      // dentro de la caja de la cabina (los pilares y el asiento pueden asomar unos centímetros)
      const b = box(inside), tol = 0.06;
      expect(b.min.x).toBeGreaterThanOrEqual(c.x0 - tol);
      expect(b.max.x).toBeLessThanOrEqual(c.x1 + tol);
      expect(b.min.y).toBeGreaterThanOrEqual(c.y0 - tol);
      expect(b.max.y).toBeLessThanOrEqual(c.y1 + tol);
      expect(b.min.z).toBeGreaterThanOrEqual(c.z0 - tol);
      expect(b.max.z).toBeLessThanOrEqual(c.z1 + tol);
      // el ojo dentro de la cabina, con sitio delante
      expect(eye.x).toBeGreaterThan(c.x0 + 0.3);
      expect(eye.x).toBeLessThan(c.x1 - 0.3);
      expect(eye.y).toBeLessThan(c.y1);
      expect(eye.z).toBeGreaterThan(c.z0);
      expect(eye.z).toBeLessThan(c.z1);
    });
  }
});
