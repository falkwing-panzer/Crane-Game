# Distribución del simulador (fase 39)

## 1. itch.io

### El archivo

- `npm run build` y después `npm run zip` crean `grua-itch.zip` (dist/ con `index.html` en la raíz, ~1,6 MB).
- La acción de GitHub lo crea también en cada push a `main`: en la ejecución, apartado **Artifacts**, `grua-itch`
  (se guarda 30 días).
- Comprobado: descomprimido y servido desde una subcarpeta (como hace itch.io, `/html/12345/index.html`) carga sin
  errores, con el `.wasm` de la física. Las rutas ya eran relativas (`base: './'` de la fase 12).
- Capturas de 1280 × 720 en `docs/capturas/` (se rehacen con `npm run dev` en marcha y `node scripts/capturas.mjs`).

### Cuenta y página, paso a paso

1. Entra en <https://itch.io> → **Register**. Usuario, correo y contraseña. Confirma el correo.
2. Arriba a la derecha, el menú de tu usuario → **Upload new project**.
3. **Title**: Simulador de grúas 3D (o el nombre que quieras). **Project URL**: se rellena sola.
4. **Short description**: una línea (abajo hay una propuesta).
5. **Classification**: *Games*. **Kind of project**: **HTML** (importante: así se juega en el navegador).
6. **Release status**: *In development* mientras no esté terminado.
7. **Pricing**: *No payments* o *Donate* (si algún día se cobra, itch se queda la parte que tú elijas, por defecto 10 %).
8. **Uploads** → **Upload files** → `grua-itch.zip`. Marca **This file will be played in the browser**.
9. **Embed options**:
   - **Viewport dimensions**: 1280 × 720.
   - Marca **Fullscreen button** (el juego aprovecha la pantalla completa).
   - Marca **Mobile friendly** (fase 32: mandos táctiles) y orientación *Landscape*.
   - **SharedArrayBuffer support**: déjalo sin marcar (no hace falta).
   - **Automatically start on page load**: a tu gusto (con él, el juego empieza a cargar sin pulsar nada).
10. **Details**: descripción (abajo), **Genre**: *Simulation*, **Tags**: crane, simulation, physics, construction, 3d,
    browser. **Screenshots**: las 5 de `docs/capturas/`. **Cover image**: 630 × 500 (se puede recortar una captura).
11. **Visibility & access**: *Draft* para probarlo tú primero; cuando esté bien, *Public*.
12. **Save & view page** y pruébalo: el menú, un nivel y el modo foto.

Para actualizarlo: en la página del juego, **Edit game** → borra el zip viejo y sube el nuevo (o usa `butler`, la
herramienta de línea de comandos de itch, si un día se automatiza).

### Descripción propuesta

**Corta:** Simulador de grúas móviles en 3D con física real: estabilizadores, LMI, viento y cargas difíciles.

**Larga:**

> Maneja once grúas, de una City 25 de ciudad a una grúa de orugas de 3.000 t con superlift. La estabilidad se
> calcula como en una grúa real: polígono de apoyo, momento de vuelco y limitador de carga (LMI). El cable, el gancho
> y la carga tienen física, así que el balanceo, el viento y los golpes cuentan.
>
> - 40 trabajos: contenedores, vigas sobre un río, un reactor de refinería, una columna de 1.200 t, izajes en tándem,
>   rescates, una grúa torre que se monta pieza a pieza…
> - Escuela de operadores, licencias, modo historia, carrera con tu propia flota y reto diario.
> - Editor de obras para compartir por enlace, repeticiones y modo foto.
> - Funciona en el navegador (también en tableta y celular) y en español e inglés.

## 2. Galería de obras de la comunidad

- Está en el menú (**Galería de obras**, `?galeria=1`). Las obras están en `src/share/gallery.ts`.
- Para añadir una: en el editor, **Copiar enlace**; del enlace, copia lo que va detrás de `?obra=` y añade al arreglo
  `GALLERY` un objeto con `title`, `author`, `note` y `code`. Al abrirla pasa por `sanitizeLevel`, como cualquier enlace.
- Hay dos obras de ejemplo hechas para la galería («Dos vigas y un patio» y «Contenedores al atardecer»).

## 3. Versión de escritorio con Tauri (sin hacer: necesita tu máquina y tus decisiones)

**Qué haría falta** (en la laptop):

1. Instalar Rust (<https://rustup.rs>) y las *Build Tools* de Visual Studio con «Desarrollo para escritorio con C++».
   WebView2 ya viene con Windows 11.
2. `npm i -D @tauri-apps/cli` y `npx tauri init` (nombre, ventana de 1280 × 720, `../dist` como carpeta del juego,
   `npm run build` antes de empaquetar).
3. `npx tauri build`: deja un instalador `.msi` (y uno `.exe` con NSIS) de unos 5–10 MB más el juego (~1,6 MB).
4. Sin internet: el juego ya va entero dentro del instalador (no usa servidor). El service worker no hace falta allí.
5. Opcional: firmar el instalador (un certificado de firma de código cuesta dinero cada año; sin firmar, Windows
   SmartScreen avisa la primera vez).

No lo instalé porque son varios gigas de herramientas en tu laptop y la decisión de firmar o no es tuya.

## 4. Steam (antes de nada, lo que cuesta)

Según la documentación de Steamworks:

- **Steam Direct**: 100 US$ por juego, no reembolsables, que se recuperan cuando el juego pasa de 1.000 US$ de ventas.
- Cuenta de Steamworks con **datos fiscales** (formulario de impuestos), **cuenta bancaria** y verificación de
  identidad.
- **Página "Próximamente"** pública al menos **dos semanas** antes de publicar los primeros juegos.
- **Revisión** de la página y del juego por Valve (de 1 a 5 días cada una, según su documentación).
- Steam se queda el **30 %** de las ventas (menos por encima de 10 y 50 millones).
- Hacen falta las imágenes de la tienda en sus tamaños (cápsulas), capturas y, mejor, un tráiler.
- Técnicamente: el ejecutable de Tauri sirve; para logros de Steam o la nube haría falta su SDK (Steamworks) desde
  Rust.

Fuentes: [Steam Direct](https://partner.steamgames.com/steamdirect),
[Steamworks: tarifa de la aplicación](https://partner.steamgames.com/doc/gettingstarted/appfee).

## 5. Preguntas pendientes (fases que necesitan datos tuyos)

- **Fase 36, máquinas nuevas** (grúa articulada sobre camión, manipulador telescópico, grúa pórtico de puerto, puente
  grúa): de cada una, dimensiones (largo, ancho, alto, ejes o carriles), masas (chasis, brazo, contrapeso), alcance
  y su **tabla de cargas** (capacidad por radio y largo de brazo) o la fórmula. ¿Por cuál empezamos?
- **Fase 40, realidad virtual**: ¿tienes unas gafas (cuáles: Quest 3, Quest 2…)? Unas gafas piden 72–90 fps por ojo.
  La laptop da 60 fps a 1080p con calidad alta: habría que medirlo antes de seguir.
- **Fase 41, tándem en red**: hace falta un servidor mínimo para presentar a los dos jugadores (señalización
  WebRTC). Opciones gratuitas: un *worker* de Cloudflare, Firebase (capa gratuita) o PeerJS (servidor público). Por él
  solo pasan los datos para conectar (direcciones IP y la oferta de la conexión), no la partida. ¿Cuál prefieres
  y quieres crear tú la cuenta?
