import type { MatKey } from './materials';
import type { P3, Parts } from './builder';
import type { Box3 } from './layout';

// Detalles de forma comunes a todas las grúas (fase 8B, parte 2; aproximación visual, no están en la referencia):
// cabina del operador con frente inclinado y cristales grandes, escalerillas, barandillas y cristales inclinados.

type V2 = [number, number];

/**
 * Cristal (o chapa) delgado sobre el segmento a→b de un perfil (x, y), desplazado `off` hacia fuera
 * (a la derecha del sentido a→b) con grosor `t`, extruido de z0 a z1.
 */
export function slab(P: Parts, k: MatKey, a: V2, b: V2, z0: number, z1: number, t = 0.03, off = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  const nx = dy / L, ny = -dx / L;
  const p = (q: V2, d: number): V2 => [q[0] + nx * d, q[1] + ny * d];
  P.ext(k, [p(a, off), p(b, off), p(b, off + t), p(a, off + t)], z0, z1);
}

/** Escalerilla vertical: largueros en p y q (puntos de abajo), de y0 a y1, peldaños cada ~0,3 m. */
export function ladder(P: Parts, k: MatKey, p: V2, q: V2, y0: number, y1: number, r = 0.022) {
  // p y q son (x, z); detalle pequeño (fase 16): no proyecta sombra y se oculta de lejos
  P.detail(() => {
    for (const [x, z] of [p, q]) P.cyl(k, [x, y0, z], [x, y1, z], r, 5);
    const n = Math.max(2, Math.floor((y1 - y0) / 0.3));
    for (let i = 1; i <= n; i++) {
      const y = y0 + ((y1 - y0) * i) / (n + 0.5);
      P.cyl(k, [p[0], y, p[1]], [q[0], y, q[1]], r * 0.8, 5);
    }
  });
}

/** Barandilla sobre la polilínea `pts` (x, z) a la altura y0: postes, pasamanos arriba y a media altura. */
export function railing(P: Parts, k: MatKey, pts: V2[], y0: number, h = 0.9, r = 0.022) {
  const post = (x: number, z: number) => P.cyl(k, [x, y0, z], [x, y0 + h, z], r, 5);
  P.detail(() => {
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      post(x, z);
      if (i === 0) continue;
      const [xa, za] = pts[i - 1], L = Math.hypot(x - xa, z - za), n = Math.floor(L / 1.3);
      for (let j = 1; j <= n; j++) post(xa + ((x - xa) * j) / (n + 1), za + ((z - za) * j) / (n + 1));
      for (const y of [y0 + h, y0 + h / 2]) P.cyl(k, [xa, y, za] as P3, [x, y, z] as P3, r, 5);
    }
  });
}

/**
 * Cabina del operador dentro de la caja `c` (frente en x1): chapa con el frente inclinado hacia atrás y el techo
 * redondeado, parabrisas grande, ventana lateral en el lado de fuera (`outer`: −1 = z0, +1 = z1), cristal del
 * techo, puerta y rotativo. El cuerpo va en 'cabin' y los cristales en 'glass' (la vista de cabina de la RT y de las
 * orugas oculta esos dos materiales).
 */
export function operatorCab(P: Parts, c: Box3, outer: -1 | 1 = -1, beacon = true) {
  const h = c.y1 - c.y0, len = c.x1 - c.x0;
  const sl = Math.min(0.32, 0.16 * len); // lo que se inclina el frente
  const yb = c.y0 + 0.32 * h; // arranque del parabrisas
  const fa: V2 = [c.x1, yb], fb: V2 = [c.x1 - sl, c.y1 - 0.1];
  P.ext('cabin', [[c.x0, c.y0], [c.x1, c.y0], fa, fb, [c.x1 - sl - 0.1, c.y1], [c.x0, c.y1]], c.z0, c.z1);
  // parabrisas sobre el frente inclinado y franja oscura debajo
  const t = (u: number): V2 => [fa[0] + (fb[0] - fa[0]) * u, fa[1] + (fb[1] - fa[1]) * u];
  slab(P, 'glass', t(0.05), t(0.95), c.z0 + 0.08, c.z1 - 0.08);
  P.box('dark', c.x1, c.x1 + 0.03, yb - 0.1, yb, c.z0 + 0.04, c.z1 - 0.04);
  // ventana lateral grande (lado de fuera) que sigue el frente, y puerta detrás
  const zg = outer < 0 ? [c.z0 - 0.03, c.z0] : [c.z1, c.z1 + 0.03];
  const w0 = c.x0 + 0.38 * len, ylo = c.y0 + 0.4 * h, yhi = c.y1 - 0.18;
  const fx = (y: number) => c.x1 - 0.1 - (sl * (y - yb)) / (c.y1 - 0.1 - yb);
  P.ext('glass', [[w0, ylo], [fx(ylo), ylo], [fx(yhi), yhi], [w0, yhi]], zg[0], zg[1]);
  P.ext('glass', [[c.x0 + 0.12, c.y0 + 0.45 * h], [w0 - 0.1, c.y0 + 0.45 * h], [w0 - 0.1, yhi], [c.x0 + 0.12, yhi]], zg[0], zg[1]);
  P.box('dark', w0 - 0.08, w0 - 0.04, c.y0 + 0.08, c.y1 - 0.08, zg[0], zg[1]);
  // techo con cristal y visera
  P.box('dark', c.x0 - 0.04, c.x1 - sl - 0.05, c.y1, c.y1 + 0.06, c.z0, c.z1);
  P.box('glass', c.x0 + 0.35, c.x1 - sl - 0.25, c.y1 + 0.06, c.y1 + 0.08, c.z0 + 0.12, c.z1 - 0.12);
  // limpiaparabrisas sobre el cristal y rejilla de protección sobre el techo (fase 8B)
  const ux = fb[0] - fa[0], uy = fb[1] - fa[1], ul = Math.hypot(ux, uy), nx = uy / ul, ny = -ux / ul;
  const on = (u: number, z: number): P3 => { const q = t(u); return [q[0] + nx * 0.045, q[1] + ny * 0.045, z]; };
  const zc = (c.z0 + c.z1) / 2;
  P.detail(() => {
    P.cyl('dark', on(0.12, zc - 0.1), on(0.62, zc + 0.15), 0.013, 4);
    for (let x = c.x0 + 0.3; x < c.x1 - sl - 0.2; x += 0.3) P.box('dark', x, x + 0.03, c.y1 + 0.1, c.y1 + 0.13, c.z0 + 0.06, c.z1 - 0.06);
    for (const z of [c.z0 + 0.06, c.z1 - 0.09]) P.box('dark', c.x0 + 0.25, c.x1 - sl - 0.15, c.y1 + 0.1, c.y1 + 0.13, z, z + 0.03);
  });
  if (beacon) {
    const xm = c.x0 + 0.3, zm = (c.z0 + c.z1) / 2;
    P.cyl('beacon', [xm, c.y1 + 0.06, zm], [xm, c.y1 + 0.22, zm], 0.09, 8);
  }
}

// --- Interior de las cabinas (vista de cabina; aproximación visual, la referencia no tiene interiores) ---
// Solo se ve en la vista de cabina (CameraRig lo muestra y oculta la cabina de fuera). Va en coordenadas del grupo de
// la cabina (chasis para la del conductor, superestructura para la del operador), alrededor del ojo `eye`.

type Eye3 = { x: number; y: number; z: number };

/** Asiento con el respaldo detrás de x, cojín a `yc` sobre el suelo `yf`, centrado en z */
function seat(P: Parts, x: number, yf: number, yc: number, z: number, top: number) {
  P.box('greyDeep', x - 0.12, x + 0.12, yf, yc - 0.1, z - 0.15, z + 0.15); // pie
  P.box('dark', x - 0.28, x + 0.2, yc - 0.1, yc, z - 0.25, z + 0.25); // cojín
  P.box('dark', x - 0.38, x - 0.26, yc, top - 0.12, z - 0.25, z + 0.25); // respaldo
  P.box('dark', x - 0.37, x - 0.28, top - 0.1, top + 0.06, z - 0.13, z + 0.13); // reposacabezas
}

/** Reloj redondo en una cara que mira hacia −x (en x), centro (y, z) */
function gauge(P: Parts, x: number, y: number, z: number, r: number) {
  P.cyl('chrome', [x, y, z], [x - 0.012, y, z], r, 14);
  P.cyl('black', [x - 0.012, y, z], [x - 0.016, y, z], r * 0.85, 14);
  P.cyl('lamp', [x - 0.016, y, z], [x - 0.019, y + r * 0.6, z + r * 0.25], 0.004, 4); // aguja
}

/** Volante: aro de radio R con centro c, mirando hacia `n` (unitario, en el plano x-y), tres radios y columna */
function steeringWheel(P: Parts, c: P3, n: [number, number], R: number) {
  const v: P3 = [n[1], -n[0], 0]; // en el plano del aro, "arriba" del volante
  const at = (a: number, r = R): P3 => [c[0] + v[0] * Math.sin(a) * r, c[1] + v[1] * Math.sin(a) * r, c[2] + Math.cos(a) * r];
  const N = 16;
  for (let i = 0; i < N; i++) P.cyl('black', at((2 * Math.PI * i) / N), at((2 * Math.PI * (i + 1)) / N), 0.018, 6);
  for (const a of [Math.PI / 2, Math.PI * 1.5, Math.PI]) P.cyl('dark', c, at(a), 0.012, 5);
  P.cyl('dark', [c[0] + n[0] * 0.01, c[1] + n[1] * 0.01, c[2]], [c[0] - n[0] * 0.03, c[1] - n[1] * 0.03, c[2]], 0.055, 10);
  P.cyl('dark', c, [c[0] - n[0] * 0.25, c[1] - n[1] * 0.25, c[2]], 0.03, 8);
}

/** Palanca de mando (joystick) con su fuelle en (x, y, z) */
function joystick(P: Parts, x: number, y: number, z: number) {
  P.cyl('dark', [x, y, z], [x, y + 0.03, z], 0.045, 10);
  P.cyl('black', [x, y + 0.03, z], [x + 0.02, y + 0.16, z], 0.014, 6);
  P.cyl('black', [x + 0.02, y + 0.15, z], [x + 0.03, y + 0.23, z], 0.028, 8);
  P.box('red', x + 0.035, x + 0.05, y + 0.2, y + 0.215, z - 0.008, z + 0.008); // pulsador
}

/** Botonera: una fila de botones de colores sobre la cara de arriba (y) de x0 a x1 */
function buttons(P: Parts, x0: number, x1: number, y: number, z: number) {
  const ks: MatKey[] = ['warn', 'red', 'chrome', 'lamp', 'warn', 'greyDark'];
  const n = Math.max(2, Math.floor((x1 - x0) / 0.05));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    P.box(ks[i % ks.length], x - 0.012, x + 0.012, y, y + 0.012, z - 0.012, z + 0.012);
  }
}

/**
 * Interior de la cabina del conductor (grúas de ruedas y camión de la SK 60): suelo, techo forrado, pilares del
 * parabrisas (el de `buildCab`: de (x1, y1 − 1,06) a (x1 − 0,22, y1 − 0,14)), puertas, pared trasera, salpicadero
 * con relojes y pantalla, volante, pedales, palanca, asiento (y el del acompañante si la cabina es ancha) y viseras.
 */
export function driverInterior(P: Parts, c: Box3, eye: Eye3) {
  const wa: V2 = [c.x1, c.y1 - 1.06], wb: V2 = [c.x1 - 0.22, c.y1 - 0.14];
  const yf = Math.max(c.y0 + 0.05, eye.y - 1.25), z0 = c.z0 + 0.04, z1 = c.z1 - 0.04;
  // suelo, techo y pared trasera
  P.box('dark', c.x0 + 0.04, c.x1 - 0.03, yf - 0.04, yf, z0, z1);
  P.box('grey', c.x0 + 0.04, c.x1 - 0.38, c.y1 - 0.08, c.y1 - 0.03, z0, z1);
  P.box('grey', c.x0 + 0.03, c.x0 + 0.07, yf, c.y1 - 0.03, z0, z1);
  P.box('dark', c.x0 + 0.07, c.x0 + 0.09, c.y1 - 0.75, c.y1 - 0.3, (z0 + z1) / 2 - 0.4, (z0 + z1) / 2 + 0.4); // ventanilla trasera (marco)
  // pilares: parabrisas (dos tramos), traseros y el borde del techo
  for (const z of [z0 + 0.03, z1 - 0.03]) {
    P.cyl('dark', [wa[0] - 0.04, wa[1], z], [wb[0] - 0.04, wb[1], z], 0.04, 6);
    P.cyl('dark', [wb[0] - 0.04, wb[1], z], [c.x1 - 0.4, c.y1 - 0.06, z], 0.04, 6);
    P.box('dark', c.x0 + 0.07, c.x0 + 0.17, yf, c.y1 - 0.05, z - 0.03, z + 0.03);
  }
  // puertas (de suelo al borde de la ventanilla) con tirador y bolsillo
  const wy0 = c.y1 - 0.92;
  for (const [za, zb, s] of [[z0 - 0.02, z0 + 0.03, 1], [z1 - 0.03, z1 + 0.02, -1]] as [number, number, number][]) {
    P.box('grey', c.x0 + 0.17, c.x1 - 0.06, yf, wy0, za, zb);
    P.box('dark', c.x0 + 0.17, c.x1 - 0.1, wy0 - 0.06, wy0, za + s * 0.02, zb + s * 0.04); // apoyabrazos
    P.box('chrome', c.x1 - 0.55, c.x1 - 0.4, wy0 - 0.2, wy0 - 0.17, za + s * 0.04, zb + s * 0.04);
  }
  // salpicadero: cara trasera en xd, sube hasta debajo del ojo y baja hacia la base del parabrisas
  const wx = Math.min(eye.x + 0.42, c.x1 - 0.42), wy = eye.y - 0.42;
  const xd = wx + 0.14, yt = eye.y - 0.5;
  P.ext('greyDeep', [[xd, yf], [c.x1 - 0.02, yf], [c.x1 - 0.02, wa[1] - 0.02], [xd + 0.14, yt + 0.03], [xd, yt]], z0 + 0.02, z1 - 0.02);
  // cuadro de instrumentos detrás del volante, con visera, dos relojes y testigos
  P.box('black', xd - 0.05, xd + 0.12, yt, yt + 0.06, eye.z - 0.22, eye.z + 0.22);
  P.box('black', xd - 0.01, xd, yt - 0.2, yt, eye.z - 0.2, eye.z + 0.2);
  gauge(P, xd - 0.01, yt - 0.1, eye.z - 0.1, 0.065);
  gauge(P, xd - 0.01, yt - 0.1, eye.z + 0.1, 0.065);
  for (let i = 0; i < 4; i++) P.box(i % 2 ? 'warn' : 'lamp', xd - 0.013, xd - 0.01, yt - 0.185, yt - 0.17, eye.z - 0.06 + i * 0.04, eye.z - 0.045 + i * 0.04);
  // consola central con pantalla y mandos (hacia el centro de la cabina)
  const zc = eye.z + (z1 - eye.z > eye.z - z0 ? 0.42 : -0.42);
  if (zc > z0 + 0.1 && zc < z1 - 0.1) {
    P.box('black', xd - 0.02, xd, yt - 0.22, yt - 0.04, zc - 0.13, zc + 0.13);
    P.box('glass', xd - 0.025, xd - 0.02, yt - 0.2, yt - 0.06, zc - 0.11, zc + 0.11);
    P.box('greyDeep', xd - 0.25, xd, yf, yt - 0.3, zc - 0.12, zc + 0.12);
    buttons(P, xd - 0.22, xd - 0.04, yt - 0.3, zc);
    P.cyl('black', [xd - 0.2, yt - 0.3, zc], [xd - 0.26, yt - 0.08, zc], 0.012, 5); // palanca de cambios
    P.cyl('black', [xd - 0.26, yt - 0.08, zc], [xd - 0.27, yt - 0.03, zc], 0.03, 8);
  }
  // volante (aro inclinado hacia el conductor), pedales y asiento
  const nx = eye.x - wx, ny = eye.y - 0.2 - wy, nl = Math.hypot(nx, ny);
  steeringWheel(P, [wx, wy, eye.z], [nx / nl, ny / nl], 0.21);
  for (const dz of [-0.17, 0, 0.15]) P.box('greyDeep', xd - 0.12, xd - 0.04, yf + 0.06, yf + 0.2, eye.z + dz - 0.04, eye.z + dz + 0.04);
  seat(P, eye.x - 0.05, yf, yf + 0.5, eye.z, eye.y + 0.05);
  const zp = z1 + z0 - eye.z; // acompañante, simétrico
  if (Math.abs(zp - eye.z) > 0.9) seat(P, eye.x - 0.05, yf, yf + 0.5, zp, eye.y + 0.05);
  // viseras y retrovisor interior
  for (const z of Math.abs(zp - eye.z) > 0.9 ? [eye.z, zp] : [eye.z]) {
    P.box('greyDeep', c.x1 - 0.62, c.x1 - 0.4, c.y1 - 0.12, c.y1 - 0.09, z - 0.22, z + 0.22);
  }
  P.box('black', c.x1 - 0.48, c.x1 - 0.45, c.y1 - 0.22, c.y1 - 0.14, (z0 + z1) / 2 - 0.12, (z0 + z1) / 2 + 0.12);
}

/**
 * Interior de la cabina del operador (`operatorCab`, frente inclinado): suelo, techo forrado alrededor del cristal,
 * pilares, paredes bajas, consola delantera con la pantalla del LMI, asiento con dos consolas de joysticks y
 * botoneras, pedales del giro y del cabrestante y extintor. `outer` es el lado de la ventana grande.
 */
export function operatorInterior(P: Parts, c: Box3, eye: Eye3, outer: -1 | 1 = -1) {
  const h = c.y1 - c.y0, len = c.x1 - c.x0;
  const sl = Math.min(0.32, 0.16 * len), yb = c.y0 + 0.32 * h;
  const fa: V2 = [c.x1, yb], fb: V2 = [c.x1 - sl, c.y1 - 0.1];
  const yf = c.y0 + 0.06, z0 = c.z0 + 0.04, z1 = c.z1 - 0.04, zm = (z0 + z1) / 2;
  // suelo, techo con el hueco del cristal y pared trasera
  P.box('dark', c.x0 + 0.04, c.x1 - 0.04, yf - 0.04, yf, z0, z1);
  const rx0 = c.x0 + 0.35, rx1 = c.x1 - sl - 0.25, ry = c.y1 - 0.06;
  P.box('grey', c.x0 + 0.04, rx0, ry, c.y1 - 0.02, z0, z1);
  P.box('grey', rx1, c.x1 - sl - 0.08, ry, c.y1 - 0.02, z0, z1);
  for (const [a, b] of [[z0, z0 + 0.1], [z1 - 0.1, z1]]) P.box('grey', rx0, rx1, ry, c.y1 - 0.02, a, b);
  P.box('grey', c.x0 + 0.03, c.x0 + 0.07, yf, c.y1 - 0.02, z0, z1);
  // pilares del parabrisas y traseros
  for (const z of [z0 + 0.03, z1 - 0.03]) {
    P.cyl('dark', [fa[0] - 0.04, fa[1], z], [fb[0] - 0.04, fb[1], z], 0.035, 6);
    P.box('dark', c.x0 + 0.07, c.x0 + 0.15, yf, c.y1 - 0.04, z - 0.03, z + 0.03);
  }
  // paredes: la de fuera hasta la ventana, la de dentro (hacia la pluma) solo baja, con el poste de la puerta
  const yo = c.y0 + 0.4 * h, w0 = c.x0 + 0.38 * len;
  const [zo0, zo1] = outer < 0 ? [z0 - 0.02, z0 + 0.02] : [z1 - 0.02, z1 + 0.02];
  const [zi0, zi1] = outer < 0 ? [z1 - 0.02, z1 + 0.02] : [z0 - 0.02, z0 + 0.02];
  P.box('grey', c.x0 + 0.07, c.x1 - 0.05, yf, yo, zo0, zo1);
  P.box('dark', w0 - 0.08, w0 - 0.03, yf, c.y1 - 0.05, zo0, zo1);
  P.box('grey', c.x0 + 0.07, c.x1 - 0.05, yf, yb, zi0, zi1);
  // frente bajo el parabrisas con la consola delantera y la pantalla del LMI
  P.box('grey', c.x1 - 0.06, c.x1 - 0.02, yf, yb, z0, z1);
  const xc = Math.min(eye.x + 0.38, c.x1 - 0.3);
  P.ext('greyDeep', [[xc, yf], [c.x1 - 0.06, yf], [c.x1 - 0.06, yb - 0.05], [xc + 0.1, yb - 0.08], [xc, yb - 0.18]], z0 + 0.05, z1 - 0.05);
  const zs = zm - outer * 0.22; // pantalla hacia el lado de la pluma
  P.box('black', xc - 0.03, xc + 0.02, yb - 0.05, yb + 0.17, zs - 0.17, zs + 0.17);
  P.box('glass', xc - 0.035, xc - 0.03, yb - 0.03, yb + 0.15, zs - 0.15, zs + 0.15);
  for (let i = 0; i < 3; i++) P.box(i ? 'lamp' : 'warn', xc - 0.04, xc - 0.035, yb + 0.12, yb + 0.14, zs - 0.13 + i * 0.03, zs - 0.11 + i * 0.03);
  gauge(P, xc + 0.005, yb - 0.12, zs + outer * 0.35, 0.05);
  // pedales (giro y cabrestante)
  for (const dz of [-0.12, 0.12]) P.box('greyDeep', xc - 0.12, xc - 0.03, yf + 0.04, yf + 0.16, eye.z + dz - 0.05, eye.z + dz + 0.05);
  // asiento con consolas a los lados: joystick delante, botonera detrás
  const sx = eye.x - 0.05, yc = yf + 0.5;
  seat(P, sx, yf, yc, eye.z, eye.y + 0.05);
  for (const s of [-1, 1]) {
    const zc = eye.z + s * 0.36;
    if (zc - 0.08 < z0 || zc + 0.08 > z1) continue;
    P.box('dark', sx - 0.3, sx + 0.3, yf, yc + 0.08, zc - 0.08, zc + 0.08);
    P.box('black', sx - 0.3, sx - 0.02, yc + 0.08, yc + 0.11, zc - 0.07, zc + 0.07); // apoyabrazos
    joystick(P, sx + 0.18, yc + 0.08, zc);
    buttons(P, sx + 0.02, sx + 0.1, yc + 0.08, zc + s * 0.04);
  }
  // extintor en la pared trasera
  P.cyl('red', [c.x0 + 0.15, yf + 0.05, z1 - 0.12], [c.x0 + 0.15, yf + 0.45, z1 - 0.12], 0.06, 10);
}
