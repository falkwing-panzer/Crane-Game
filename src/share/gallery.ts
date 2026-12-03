import { t } from '../i18n';
import type { LevelUi } from '../ui/levelUi';

// Fase 39: galería de obras de la comunidad, sin servidor. Cada obra es el código de un enlace del editor (fase 28:
// "Copiar enlace", lo que va detrás de `?obra=`). Para añadir una: pegar aquí su código con un título y su autor.
// Al abrirla pasa por `sanitizeLevel` como cualquier enlace. Las dos primeras son ejemplos hechos para la galería.

export interface GalleryItem { title: string; author: string; note: string; code: string }

export const GALLERY: GalleryItem[] = [
  {
    title: 'Dos vigas y un patio', author: 'Grúas del Valle', note: 'AT 60 o AT 220 · vigas por encima de un muro',
    code: 'lVHLTuswEP0V69ztqErStEpnhwRCbIAVC6os3NgUC8eOnISSVvmk-xX3x5CN1HJ3sBppZs6cx5zgZKvBuPa9eDd72YtJjE50cjAehGHq4vRGmcEHEDoZwGWREfbBj06B8We5W6oyB-FgYmNbUE6brCY0QTrdg7dotTJjC4KVYa9RE4JuwJf-4XUCn2ZCP8gwgE_4AOcV4QguKsIrOJsJu2D0CxiPspfCyl6os-zOB6FdY1oplLaiHYMXk5Ddv79Wxk3thJXi6J1cRF-mi8JqQm-OGrytSlqta8LOfyTJSUBZngUcwAVBgfMyqSkJb8kuDtJazF92hwt2mSVsvk7YKmGzxfrLSqwtuFisYiQ7bcF4uru9EjHGxlsfYrDVy2a9aXBm2pugdMBM3wnK7FcExU8IasLRu4uX1X85bBLVkjCBs8v554f7K6QHNm_xWzVBu3cwjFNjPwQjbRxrreKlrKjmTw',
  },
  {
    title: 'Contenedores al atardecer', author: 'Grúas del Valle', note: 'AT 220 o AT 300-6 · viento racheado en el muelle',
    code: 'nZPBbtswEER_RZheFwJF0rLKa-FbmlzSk6EDJW1sobJoUEwc2_C_F6TT2jCCwOhRC-282RnwiNFuGAY_3Bh45M55njI7ZDZY33HLHoSw38ZfFl0fXPzeWg9TCkFYefc6djD4phrV6QKEXR8HS02KpBA1ofV25AlmicH6FYNggxICNcFzC_NvvFvvYY4nwhSsDzBHvMNITTjAKElYw4gTofE9v8DgOTptb2xvXnkYOI6zt57H4DJv2zXbzuXxkH4bjdSEqT8wzPJ7SaWuCY17TxYTshQJWWjCDqaQuSR0MDKfJQ8yLwm_05WIeNuP7HE6XxouMqpKMjORZMq8-FDR-iKzgSkEYbAND7GEp8fnLIbYusH5FGs3Z1viMyAlip7dR9E3FHlNsZWeK_sFZSbvo1Q3FHVNKZvqRXWfUmrCwY2X7ObnCtS5gnmiqdjDHuYqr5-_Fg8Pi78mP5a0-J-l8r6lmjD0q3WAwfUL4fENBlvnAwgTcwynErI6_QE',
  },
];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Página de la galería (sobre el menú, como la carrera y el editor) */
export function showGallery(lui: LevelUi) {
  const tg = t.gallery;
  lui.show(`<div class="eyebrow">${tg.eyebrow}</div><h2>${tg.title}</h2><p>${tg.text}</p>
    <div class="levels">${GALLERY.map((g) => `<a class="lvl" href="${location.pathname}?obra=${g.code}">` +
      `<small>${esc(g.author)}</small><b>${esc(g.title)}</b><small>${esc(g.note)}</small></a>`).join('')}</div>
    <p class="hint">${tg.how}</p>
    <div class="row"><a class="btn" href="${location.pathname}">${t.levels.menuBtn}</a></div>`);
}
