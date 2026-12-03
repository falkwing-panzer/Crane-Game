import { expect, test, type Page } from '@playwright/test';

// Pruebas en el navegador (fase 14): el menú, los 14 niveles, las 11 pruebas libres y el tándem se abren, dibujan y
// corren sin mensajes en la consola. Se prueba el juego compilado (ver playwright.config.ts).

const CRANES = ['small', 'medium', 'rt', 'large', 'at300', 'at450', 'xl', 'at650', 'crawler', 'lr', 'sk'];
const LEVELS = Array.from({ length: 14 }, (_, i) => i + 1);

/**
 * Avisos del WebGL por software de la prueba (SwiftShader), no del juego: el driver avisa de rendimiento cuando
 * Chrome lee la imagen para componer la página.
 */
const DRIVER_NOISE = /GL Driver Message \(OpenGL, Performance|Service Worker registration blocked by Playwright/;

/** Todo lo que sale en la consola (salvo depuración y el ruido del driver) y los errores sin capturar */
function watchConsole(page: Page) {
  const out: string[] = [];
  page.on('console', (m) => { if (m.type() !== 'debug' && !DRIVER_NOISE.test(m.text())) out.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => out.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => out.push(`requestfailed: ${r.url()}`));
  return out;
}

/**
 * Abre una página del juego con calidad baja (sin sombras ni antialias, a 3/4 de resolución): con WebGL por software
 * el dibujo es casi todo el tiempo de las pruebas, y aquí no se mira la imagen.
 */
const open = (page: Page, q = '') => page.goto(`./?${q ? `${q}&` : ''}calidad=bajo`);

/** Espera a la partida montada y a que se hayan dibujado cuadros (la pantalla de carga se quita al primero) */
async function ready(page: Page) {
  await page.waitForFunction(() => performance.getEntriesByName('gruas-partida').length > 0);
  await page.waitForFunction(() => performance.getEntriesByName('gruas-listo').length > 0);
  await expect(page.locator('#boot')).toHaveCount(0);
  // unos cuantos cuadros más
  await page.evaluate(() => new Promise<void>((r) => { let n = 0; const f = () => (++n >= 10 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
}

/** Tarjetas de los niveles del menú (sin las de la escuela, fase 19, ni el reto diario y la carrera, fases 22 y 25) */
const JOBS = '.levels:not(.school):not(.story) a.lvl:not(.daily)';

// Fase 22: las licencias de operador cierran los niveles a un jugador nuevo; las pruebas los abren todos
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('gruas-licencias')) localStorage.setItem('gruas-licencias', '{"ruedas":1,"orugas":1,"torre":1,"tandem":1}');
  });
});

test('menú: los 40 trabajos, las tres pruebas libres (fase 30: tándem para dos), las 6 lecciones y los 3 exámenes', async ({ page }) => {
  const log = watchConsole(page);
  await open(page);
  await ready(page);
  await expect(page.locator(JOBS)).toHaveCount(43);
  await expect(page.locator('.levels.school a.lvl')).toHaveCount(9);
  await expect(page.locator('a.lvl.daily')).toHaveCount(4); // reto diario, carrera, editor (fase 28) y galería (fase 39)
  await expect(page.locator('#lcard h2')).toHaveText('Elige un trabajo');
  expect(log).toEqual([]);
});

test('ir a un nivel desde el menú no recarga la página', async ({ page }) => {
  const log = watchConsole(page);
  await open(page);
  await ready(page);
  await page.evaluate(() => { (window as unknown as { marca: number }).marca = 1; });
  await page.locator(JOBS).first().click();
  await expect(page).toHaveURL(/nivel=1/);
  await expect(page.locator('#l-start')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { marca?: number }).marca)).toBe(1);
  await page.goBack();
  await expect(page.locator(JOBS)).toHaveCount(43);
  expect(log).toEqual([]);
});

for (const n of LEVELS) {
  test(`nivel ${n}: ficha, turno y consola limpia`, async ({ page }) => {
    const log = watchConsole(page);
    await open(page, `nivel=${n}`);
    await ready(page);
    const start = page.locator('#l-start');
    await expect(start).toBeVisible();
    await start.click();
    await expect(page.locator('#overlay')).toBeHidden();
    await expect(page.locator('#clock')).toBeVisible();
    await expect(page.locator('#data')).toContainText('LMI');
    // el reloj corre (con WebGL por software, despacio: el bucle da como mucho 4 pasos por cuadro)
    const t0 = await page.locator('#clock .clock-text > b').textContent();
    await expect(page.locator('#clock .clock-text > b')).not.toHaveText(t0!, { timeout: 30_000 });
    expect(log).toEqual([]);
  });
}

for (const id of CRANES) {
  test(`prueba libre ${id}: dibuja y responde a las teclas`, async ({ page }) => {
    const log = watchConsole(page);
    await open(page, `grua=${id}`);
    await ready(page);
    await expect(page.locator('#data')).toContainText('LMI');
    // R sube el gancho: el largo del cable cambia (la SK 60 sin montar no mueve nada: avisa). No F: el gancho de las
    // orugas empieza cerca del suelo y el cable no se alarga más allá (falló así en la acción con la LR 3000)
    const cable = async () => /Cable ([\d,]+) m/.exec(await page.locator('#data').innerText())?.[1];
    const before = await cable();
    expect(before).toBeTruthy();
    // se mantiene pulsada hasta que cambie: con pocos cuadros por segundo la simulación avanza despacio
    await page.keyboard.down('KeyR');
    if (id === 'sk') await expect(page.locator('#msg')).toContainText('Monta la grúa torre primero (M)');
    else await expect.poll(cable, { timeout: 60_000 }).not.toBe(before);
    await page.keyboard.up('KeyR');
    expect(log).toEqual([]);
  });
}

test('prueba libre en tándem: dos grúas y Tab cambia de grúa', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'tandem=1');
  await ready(page);
  await expect(page.locator('#other')).toBeVisible();
  const title = await page.locator('#data .title').innerText();
  await page.keyboard.press('Tab');
  await expect(page.locator('#data .title')).not.toHaveText(title);
  expect(log).toEqual([]);
});

test('tándem para dos (fase 30): pantalla dividida, Tab no cambia de grúa y el mando 2 es del jugador 2', async ({ page }) => {
  const log = watchConsole(page);
  // un mando simulado: con uno solo es del jugador 2 (el jugador 1 usa el teclado)
  await page.addInitScript(() => {
    const pad = { id: 'Mando de prueba', connected: true, index: 0, axes: [0, 0, 0, 0], mapping: 'standard', timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  await open(page, 'tandem=1&coop=1');
  await ready(page);
  await expect(page.locator('.coop-half')).toHaveCount(2);
  await expect(page.locator('.coop-half b').nth(1)).toContainText('Jugador 2');
  const title = await page.locator('#data .title').innerText();
  await page.keyboard.press('Tab');
  await expect(page.locator('#data .title')).toHaveText(title);
  // botón Y del mando 2: cambia la cámara de su mitad (el aviso lo dice)
  await page.evaluate(() => { (window as unknown as { __pad: { buttons: { pressed: boolean; value: number }[] } }).__pad.buttons[3] = { pressed: true, value: 1 }; });
  await expect(page.locator('#msg')).toContainText('Jugador 2');
  await page.evaluate(() => { (window as unknown as { __pad: { buttons: { pressed: boolean; value: number }[] } }).__pad.buttons[3] = { pressed: false, value: 0 }; });
  expect(log).toEqual([]);
});

test('teclas configurables: se cambian en la ayuda, se guardan y la grúa las obedece', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'grua=medium');
  await ready(page);
  await page.keyboard.press('KeyH');
  await page.locator('#help-edit').click();
  await page.locator('.kbtn[data-a="outriggers"]').click();
  await page.keyboard.press('Digit7');
  await expect(page.locator('.kbtn[data-a="outriggers"]')).toHaveText('7');
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).toBeHidden();
  // O ya no hace nada; I despliega los estabilizadores
  await page.keyboard.press('KeyO');
  await expect(page.locator('#msg')).not.toContainText('Desplegando');
  await page.keyboard.press('Digit7');
  await expect(page.locator('#msg')).toHaveText('Desplegando estabilizadores');
  // al recargar sigue igual
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => localStorage.getItem('gruas-teclas'))).toBe('{"outriggers":"Digit7"}');
  expect(log).toEqual([]);
});

test('tabla de cargas (C) y plan de izaje en la ficha', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'nivel=1');
  await ready(page);
  // plan de izaje: la planta, una fila por carga y volver a la ficha
  await page.locator('#l-plan').click();
  await expect(page.locator('.plan-cv')).toBeVisible();
  await expect(page.locator('.plan-table tr[data-k]')).toHaveCount(2);
  const before = await page.locator('.plan-table').innerText();
  // arrastrar el fantasma cambia los radios
  const box = (await page.locator('.plan-cv').boundingBox())!;
  const sx = box.width / 84, x0 = box.x + 10 * sx, y0 = box.y + 46 * sx;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + 20 * sx, y0 - 6 * sx, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('.plan-table')).not.toHaveText(before);
  await page.locator('#p-back').click();
  await page.locator('#l-start').click();
  await expect(page.locator('#overlay')).toBeHidden();
  // tabla de cargas: C la abre con la casilla actual marcada y la vuelve a cerrar
  await page.keyboard.press('KeyC');
  await expect(page.locator('.chart')).toBeVisible();
  await expect(page.locator('.chart td.now')).toHaveCount(1);
  await expect(page.locator('.chart-now')).toContainText('capacidad');
  await page.keyboard.press('KeyC');
  await expect(page.locator('.chart')).toBeHidden();
  expect(log).toEqual([]);
});

test('opciones del operador: recuadro del gancho, cámara del gancho con V y modo experto', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'grua=medium');
  await ready(page);
  await page.locator('#opts-btn').click();
  await page.locator('#opts input[data-k="recuadro"]').check();
  await page.locator('#opts input[data-k="experto"]').check();
  await page.locator('#opts-close').click();
  await expect(page.locator('.pip-frame')).toBeVisible();
  // modo experto: sin porcentaje del LMI ni capacidad
  await expect(page.locator('#data')).toContainText('Modo experto');
  await expect(page.locator('#data')).not.toContainText('Capacidad');
  // V: orbital → seguimiento → cabina (sin panel de datos) → gancho
  await page.keyboard.press('KeyV');
  await page.keyboard.press('KeyV');
  await expect(page.locator('#data')).toBeHidden();
  await page.keyboard.press('KeyV');
  await expect(page.locator('#msg')).toContainText('Cámara del gancho');
  await expect(page.locator('#data')).toBeVisible();
  // se guarda
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gruas-ajustes') || '{}'))).toMatchObject({ recuadro: true, experto: true });
  expect(log).toEqual([]);
});

test('pausa al perder el foco: no se acumulan pasos de física', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'grua=medium');
  await ready(page);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await expect(page.locator('.pause-card')).toBeVisible();
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  await expect(page.locator('.pause-card')).toBeHidden();
  expect(log).toEqual([]);
});

// Fase 15: rebobinar (prueba libre) y guardar a mitad de un nivel
test('prueba libre: rebobinar con Retroceso', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'grua=medium');
  await ready(page);
  // instantánea al empezar y una por segundo: se vuelve a la de hace 10 s o, si no hay, a la primera
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyA');
  await page.keyboard.press('Backspace');
  await expect(page.locator('#msg')).toContainText('Rebobinado');
  expect(log).toEqual([]);
});

test('nivel: guardar a mitad y continuar desde la ficha', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'nivel=1');
  await ready(page);
  await page.locator('#l-start').click();
  const clock = page.locator('#clock .clock-text > b');
  const t0 = await clock.textContent();
  await expect(clock).not.toHaveText(t0!, { timeout: 30_000 });
  await page.locator('#l-save').click();
  await expect(page.locator('#msg')).toContainText('Partida guardada');
  const saved = await clock.textContent();
  // al volver a abrir el nivel, la ficha ofrece continuar, y continuar sigue con el reloj donde quedó
  await page.reload();
  await ready(page);
  await expect(page.locator('#l-cont')).toBeVisible();
  await page.locator('#l-cont').click();
  await expect(page.locator('#msg')).toContainText('recuperada', { timeout: 30_000 });
  await expect(page.locator('#overlay')).toBeHidden();
  const [mm, ss] = saved!.split(':').map(Number);
  const now = await clock.textContent();
  const [m2, s2] = now!.split(':').map(Number);
  expect(m2 * 60 + s2).toBeGreaterThanOrEqual(mm * 60 + ss);
  await expect(page).not.toHaveURL(/continuar/);
  expect(log).toEqual([]);
});

test('escuela: la lección 2 se pasa con el teclado, se guarda y lleva a la siguiente sin recargar', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'escuela=2');
  await ready(page);
  await page.evaluate(() => { (window as unknown as { marca: number }).marca = 1; });
  await page.locator('#s-start').click();
  await expect(page.locator('#lesson')).toContainText('Paso 1 de 3');
  // O tres veces: sacar, recoger y volver a sacar los estabilizadores (cada uno cuando termina el anterior)
  for (const n of [2, 3]) {
    await page.keyboard.press('KeyO');
    await expect(page.locator('#lesson')).toContainText(`Paso ${n} de 3`, { timeout: 20_000 });
  }
  await page.keyboard.press('KeyO');
  await expect(page.locator('#lcard h2')).toHaveText('Lección 2 superada', { timeout: 20_000 });
  expect(await page.evaluate(() => localStorage.getItem('gruas-escuela'))).toBe('[2]');
  await page.locator('#s-next').click();
  await expect(page).toHaveURL(/escuela=3/);
  await expect(page.locator('#s-start')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { marca?: number }).marca)).toBe(1);
  expect(log).toEqual([]);
});

test('editor (fase 28): poner una caja, probar la obra por su enlace; una repetición se reproduce', async ({ page }) => {
  const log = watchConsole(page);
  await open(page, 'editor=1');
  await ready(page);
  await expect(page.locator('#lcard .eyebrow').first()).toHaveText('Editor de obras');
  await page.locator('[data-tool="box"]').click();
  await page.locator('.ed-cv').click({ position: { x: 380, y: 80 } });
  await expect(page.locator('.ed-props')).toContainText('Obstáculo');
  await page.locator('#e-check').click();
  await expect(page.locator('.ed-out')).toContainText('AT 60: llega con cada carga a una zona');
  await page.locator('#e-play').click();
  await expect(page).toHaveURL(/obra=/);
  await expect(page.locator('#lcard h2')).toHaveText('Mi obra');
  await page.locator('#l-start').click();
  await expect(page.locator('#overlay')).toBeHidden();
  // repetición: 4 s girando a la izquierda en el nivel 1, comprimida en la página como la comparte el juego
  const link = await page.evaluate(async () => {
    const data = { v: 1, s: '?nivel=1&grua=medium', head: 'Nivel 1 · AT 60', t: 4,
      rec: [{ n: 240, crane: { slew: 1, luff: 0, tele: 0, hoist: 0, fine: false }, drive: { throttle: 0, steer: 0, fine: false }, cmds: [] }] };
    const res = new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('deflate-raw')));
    const b = new Uint8Array(await res.arrayBuffer());
    const code = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `${location.pathname}?repeticion=h&calidad=bajo#${code}`;
  });
  await page.goto(link);
  await expect(page.locator('.replay-note')).toBeVisible();
  await expect(page.locator('#lcard h2')).toHaveText('Fin de la repetición', { timeout: 30_000 });
  expect(log).toEqual([]);
});

test('idioma (fase 29): en inglés sin textos en español; el selector cambia a español y se guarda', async ({ page }) => {
  const log = watchConsole(page);
  const SPANISH = /[áéíóúñ¿¡]|\b(el|la|los|las|de|que|con|para|una|por|sin|grúa|carga|pluma|gancho|nivel|obra|zona)\b/i;
  const spanishLines = () => page.evaluate((src) => {
    const re = new RegExp(src, 'i');
    return document.body.innerText.split('\n').filter((l) => re.test(l) && l.trim() !== 'Español');
  }, SPANISH.source);
  await open(page, 'idioma=en');
  await ready(page);
  await expect(page.locator('#lcard h2')).toHaveText('Choose a job');
  expect(await spanishLines()).toEqual([]);
  // un nivel: ficha y HUD
  await page.locator(JOBS).first().click();
  await expect(page.locator('#lcard h2')).toHaveText('Container yard');
  expect(await spanishLines()).toEqual([]);
  // cambiar a español recarga la página y queda guardado
  await page.locator('#lang').selectOption('es');
  await page.waitForURL((u) => !u.search.includes('idioma'));
  await ready(page);
  await expect(page.locator('#lcard h2')).toHaveText('Patio de contenedores');
  expect(await page.evaluate(() => localStorage.getItem('gruas-idioma'))).toBe('es');
  expect(log).toEqual([]);
});

test.describe('celular (fase 32)', () => {
  test.use({ viewport: { width: 812, height: 375 }, hasTouch: true, isMobile: true });

  test('pantalla táctil: los mandos salen solos al empezar el turno y la palanca derecha baja el gancho', async ({ page }) => {
    const log = watchConsole(page);
    await open(page, 'nivel=1');
    await ready(page);
    await expect(page.locator('.touch')).toBeHidden(); // en la ficha no
    await page.locator('#l-start').click();
    await expect(page.locator('.touch')).toBeVisible();
    await expect(page.locator('.keys')).toBeHidden();
    const cable = async () => Number((await page.locator('#data').innerText()).match(/Cable ([\d,]+) m/)![1].replace(',', '.'));
    const c0 = await cable();
    const b = (await page.locator('.stick.sr').boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height - 5, { steps: 4 });
    await expect.poll(cable).toBeGreaterThan(c0 + 0.3);
    await page.mouse.up();
    expect(log).toEqual([]);
  });
});

test.describe('sin internet (fase 32)', () => {
  test.use({ serviceWorkers: 'allow' });

  test('después de abrirlo una vez, el menú y un nivel cargan sin red', async ({ page, context }) => {
    await open(page);
    await ready(page);
    // el service worker guardó todos los archivos
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await expect.poll(() => page.evaluate(async () => {
      const k = (await caches.keys()).find((n) => n.startsWith('gruas-'));
      return k ? (await (await caches.open(k)).keys()).length : 0;
    })).toBeGreaterThan(10);
    await context.setOffline(true);
    await page.reload();
    await ready(page);
    await expect(page.locator('#lcard h2')).toHaveText('Elige un trabajo');
    await page.goto('./?nivel=1&calidad=bajo');
    await ready(page);
    await expect(page.locator('#lcard h2')).toHaveText('Patio de contenedores');
    await context.setOffline(false);
  });
});
