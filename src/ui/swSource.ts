// Fase 32: código del service worker que escribe offline.ts al compilar (aquí, sin Node, para probarlo).

/** Código del service worker (`list` = rutas relativas a la carpeta del juego) */
export function swSource(list: string[], version: string) {
  return `// Generado al compilar (offline.ts, fase 32): no editar.
const CACHE = 'gruas-${version}';
const FILES = ${JSON.stringify(['./', ...list.map((f) => './' + f)])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('gruas-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // páginas: index.html sin la consulta (?nivel=3, ?obra=…); lo demás, primero la caché
  const key = r.mode === 'navigate' ? new URL('./', self.registration.scope).href : r;
  // ignoreVary: los <script type=module crossorigin> llevan Origin y el servidor responde con "Vary: Origin"
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: r.mode === 'navigate', ignoreVary: true })
    .then((hit) => hit || fetch(r))));
});
`;
}
