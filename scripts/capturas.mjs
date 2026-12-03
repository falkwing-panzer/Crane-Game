// Fase 39: capturas para la página de itch.io (1280 × 720). Necesita el servidor de desarrollo (`npm run dev`, puerto
// 5173: usa window.__gruas, que solo existe en desarrollo). Uso: node scripts/capturas.mjs [carpeta]. Usa la gráfica de
// verdad (ANGLE/D3D11 en Windows).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const OUT = process.argv[2] ?? 'docs/capturas', BASE = 'http://localhost:5173/';
// partida, posición de la cámara y punto al que mira (x, y, z)
const SHOTS = [
  { name: '01-patio', q: '?nivel=1', cam: [52, 22, 52], at: [30, 4, 26] },
  { name: '02-columna', q: '?nivel=13', cam: [10, 45, 95], at: [40, 25, 28] },
  { name: '03-aerogenerador', q: '?nivel=24', cam: [20, 30, 85], at: [45, 15, 35] },
  { name: '04-nieve', q: '?nivel=40', cam: [8, 12, 44], at: [28, 3, 28] },
  { name: '05-grua-torre', q: '?nivel=39', cam: [26, 20, 2], at: [52, 14, 28] },
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  localStorage.setItem('gruas-ajustes', JSON.stringify({ desbloquear: true, calidad: 'alto' }));
  localStorage.setItem('gruas-idioma', 'es');
});
for (const s of SHOTS) {
  await page.goto(BASE + s.q);
  await page.waitForFunction(() => !!window.__gruas?.ses, null, { timeout: 30000 });
  await page.evaluate(async ({ cam, at }) => {
    const g = window.__gruas;
    document.querySelector('button.btn.primary')?.click(); // Empezar turno
    g.advance(1.5);
    g.view.photo.toggle(true); // sin HUD
    document.querySelector('.photo-bar')?.setAttribute('hidden', '');
    const { camera, controls } = g.view.cam.ctx;
    controls.target.set(...at);
    camera.position.set(...cam);
    controls.update();
    await new Promise((r) => setTimeout(r, 1500));
  }, s);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
  console.log(s.name);
}
await browser.close();
