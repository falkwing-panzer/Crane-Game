# Simulador de grúas 3D

Juego/simulador de grúas móviles en 3D con física, que corre en el navegador.
Autor: Jesus. Idioma de la interfaz y de las respuestas: **español**.

## Origen
`referencia/crane-v20.html` es la versión anterior (un solo archivo HTML, vista en planta + vista lateral,
renderer WebGL propio). **No se edita**: se usa como fuente de datos, lógica de estabilidad y niveles.
Contiene:
- `CRANES`: 11 grúas (SK 60 tipo Spierings, City 25, AT 60, RT 90, AT 220, AT 300-6, AT 450-8, AT 500-8,
  AT 650-8 con plumín abatible, LR 300 orugas, LR 3000 orugas con superlift y contrapeso de radio ajustable)
  con dimensiones de chasis, ejes, radio de llantas, estabilizadores, pluma y masas.
- Modelo de estabilidad: polígono de apoyo, momentos de vuelco por arista (`tipUtil`), factores `KF`,
  LMI = max(utilización/KF, carga/capacidad estructural), `ratedCap` por búsqueda binaria.
- Gancho como péndulo 3D (Verlet) con cable inextensible, viento, velocidad de aterrizaje, cargas frágiles.
- Fases de montaje: estabilizadores, lastre, Y-guy, plumín, erección de grúa torre (SK).
- 13 niveles (`LEVELS`).

## Stack
- Vite + TypeScript
- three.js (render), @dimforge/rapier3d-compat (física)
- Sin frameworks de UI pesados: HTML/CSS simple para el HUD.

## Hardware objetivo (importante)
Laptop con Intel Core Ultra 5 125U, gráfica integrada Intel (memoria compartida), 16 GB RAM.
- Meta: 60 fps a 1080p en esta laptop. Medir antes de añadir efectos.
- Una sola luz con sombras (mapa de 2048 máx.), sin postprocesado pesado.
- Geometrías simples; reutilizar materiales; instancing para piezas repetidas (llantas, celosía).
- Mostrar contador de fps en modo desarrollo.

## Enfoque de física (decisión de diseño)
- La estabilidad de la grúa (vuelco, LMI) se calcula con el **modelo analítico** portado de la referencia,
  no dejándolo al motor de cuerpos rígidos: es más fiel a cómo funciona una grúa real y más estable numéricamente.
- Rapier se usa para: cable + gancho + carga (cadena de cuerpos o joint de distancia), colisiones de la carga
  con el entorno, el vehículo al conducir, y el vuelco una vez que el modelo analítico lo detecta.
- Tándem (izaje con dos grúas): una carga con dos puntos de enganche; cada grúa lleva su parte de la carga
  según la geometría. Planificado para una fase posterior.

## Estructura sugerida
```
src/
  main.ts            arranque, bucle
  render/            escena, cámaras, materiales, modelos de grúas
  physics/           mundo Rapier, cable, carga
  crane/             datos (cranes.ts), estabilidad (stability.ts), cinemática de pluma
  levels/            definición de niveles
  ui/                HUD, LMI, controles
```

## Reglas de trabajo
- Cambios pequeños y verificables; después de cada cambio, correr `npm run dev` y revisar que no hay errores en consola.
- La lógica de estabilidad debe tener pruebas (vitest) con casos de la referencia.
- No inventar especificaciones de grúas: si un dato no está en la referencia, decirlo y preguntar.
- No usar nombres de marca en el juego (Liebherr, Grove, Spierings): usar los nombres de la referencia.
- Commits frecuentes con mensajes claros en español.

## Controles (heredados de la referencia)
Flechas conducir/dirección · A/D giro · W/S elevar pluma · Q/E telescopar · R/F cable · Espacio gancho ·
O estabilizadores (no en orugas) · B lastre · Y Y-guy · T/G plumín · M montaje · K/L radio superlift · Shift fino ·
V cámara (en la referencia cambiaba la vista lateral; aquí: orbital libre → seguimiento → cabina del conductor;
en el tándem, además, **cámara libre** fija en la obra que no salta de grúa con Tab).
Extra (no está en la referencia), **solo en la prueba libre**: **X** reponer la carga en su posición inicial ·
**P** puentear el LMI (sin cortes, para poder probar el vuelco; se apaga al reiniciar).
**Espacio** junto al gancho de remolque delantero (grúas de ruedas): amarrar / soltar el gancho (posición de transporte).
Fase 11: **N** silencia el sonido (se guarda). **Mando** (API Gamepad, mapeo standard; mapa en `ui/gamepad.ts`): sticks
marcha/dirección y giro/pluma, LT/RT cable, LB/RB telescopio, cruceta plumín/superlift, A gancho, B estabilizadores,
X lastre, Y cámara, View montaje, Menu Y-guy, clic izq. fino, clic der. cambiar de grúa.
Fase 13: **H** (o el botón "?" de la franja de abajo) abre la ayuda con todas las teclas; **Esc** la cierra.
Fase 14: las teclas se cambian en la ayuda (**Cambiar teclas**); esta tabla es la de por defecto. Esc y el mando son fijos.
Fase 15: **Retroceso** rebobina 10 s (solo en la prueba libre); botón **Guardar** junto al reloj de un nivel.
Fase 16: casilla **Lluvia** en el HUD (solo en la prueba libre, no en calidad baja).
Fase 19: en la **escuela** (`?escuela=1…6`) valen X y Retroceso, pero no P.
Fase 20: **C** abre / cierra la tabla de cargas (solo interfaz; se puede manejar con ella abierta).
Fase 23: **J** lista de chequeo antes de izar (niveles 15–17).
Fase 21: **V** tiene un modo más, **cámara del gancho** (orbital → seguimiento → cabina → gancho → libre del tándem).
Botón **Opciones** (columna izquierda): recuadro del gancho, vibración del mando, ayudas, modo experto, tamaño del HUD.
**Esc** también salta la repetición del fallo.
Fase 26: **Z / U** cuerdas guía (girar la carga colgada a la izquierda / derecha).
Fase 29: selector **Idioma** en la columna izquierda (`?idioma=es|en`).
Fase 37: **9** modo foto (Intro guarda el PNG, Esc sale); casilla **Nieve** en la prueba libre. Fase 34: **8** ramales del cable (con el gancho apoyado y sin carga; 20 s). Fase 33: **I** accesorio del gancho (abrir / cerrar la almeja o la pinza, encender / apagar el imán o el vibrohincador).
Fase 30: tándem para dos (`?coop=1`): el **jugador 2** usa un mando (el mapa de siempre; **Y** cambia la cámara de su
mitad; Tab no hace nada). Fase 32: **mandos táctiles** en celular y tableta (`?tactil=1` para forzarlos).

## Estado y decisiones
Se trabaja por fases (`FASES.md` = 1.0, `FASES-2.md` = 2.0, fases 13–41; **`FASES-3.md` = 3.0, fases 42–59**, cada
una con su prompt), con `/clear` entre fases. **Al cerrar cada fase, actualizar esta sección**
(estado, decisiones con su porqué, pendientes y medidas de rendimiento) para que la siguiente fase no rehaga ni
contradiga lo anterior. Mantenerla corta: lo que ya dice el código o el historial de git no va aquí.

### Fases terminadas
- **Fase 0** (demo AT 60): escena, AT 60 simplificada, cable/gancho/carga con Rapier, HUD con fps, controles.
- **Fase 1** (estabilidad y LMI): las 11 grúas en `cranes.ts`, port de la estabilidad en `stability.ts`, pruebas contra
  la referencia, LMI / capacidad / radio en el HUD (solo indica; sin bloqueos todavía).
- **Fase 2** (AT 60): estabilizadores (O) animados con elevación del chasis, cortes del LMI (`guard`), tensión del cable
  medida en Rapier para el LMI dinámico, inclinación incipiente (`phi`) y vuelco con cuerpo dinámico de Rapier, cartel y
  Reiniciar. Pruebas en `ops.test.ts` (incluye física: tensión y caída).
- **Fase 3** (conducción AT 60): flechas con el controlador de bicicleta de la referencia, modo `move` (KF 0,45), pick & carry
  al 30 % y bloqueado por LMI, choques del chasis y de las zapatas con obstáculos, ruedas que giran y se orientan, suspensión,
  cámaras (V) y luz de sombras que sigue a la grúa. Pruebas en `drive.test.ts`.
- **Fase 4** (modelos de ruedas): City 25, AT 60, RT 90, AT 220, AT 300-6, AT 450-8 y AT 500-8 generados desde `cranes.ts`
  con las fórmulas de `craneModel()` de la referencia; menú "Grúa" en el HUD (`?grua=id`, recarga la página). Pruebas en
  `models.test.ts` (se construyen y nada se atraviesa en todo el recorrido de la pluma ni al girar).
- **Fase 5** (montajes): lastre (B) en AT 300-6, AT 450-8 y AT 500-8; Y-guy (Y) en la AT 500-8 (la AT 650-8 lo tendrá al
  hacer su modelo en la fase 7: la lógica ya es general). Bloqueo de mandos mientras se monta, indicadores en el HUD.
  Pruebas en `assembly.test.ts` y `models.test.ts`.
- **Fase 6, parte A** (LR 300): modelo de orugas con pluma de celosía instanciada y caballete, conducción sobre orugas
  (giro en el sitio, `crawler`/`crawlMove`, pick & carry al 45 %), terreno blando de prueba (barro y agua). Pruebas en
  `crawler.test.ts` (conducción, terreno, física) y `models/crawler.test.ts`.
- **Fase 6, parte B** (LR 3000): derrick de celosía con tirantes a la cabeza, al contrapeso y a la bandeja; superlift con
  K/L (guard del LMI, choques de la bandeja al girar, al cambiar el radio y al conducir); cámara, niebla y sombras escaladas
  para 108 m; cable hasta el suelo; amortiguamiento del cable para cargas de cientos de t. Carga de prueba de 800 t
  (`TEST_HEAVY`). Pruebas en `superlift.test.ts` y `models/crawler.test.ts`.
- **Fase 7** (AT 650-8 y contrapeso nuevo): contrapeso de **dos torres** con hueco central, chaflán exterior trasero,
  bastidor con barandilla y argollas en las 4 grúas con lastre; choque de las torres al girar y al montar el lastre.
  AT 650-8 en el menú (generador de ruedas, torre de lastre, Y-guy). Plumín: montaje con M (32 s, por fases), T/G con el
  guard del LMI, cable y gancho en la punta, choques con obstáculos, cargas sueltas y suelo. Pruebas en `jib.test.ts`.
- **Fase 8** (SK 60): grúa torre autodesplegable sobre el camión de 6 ejes. Montaje con M (45 s: levantar, telescopar,
  desplegar pluma; al revés para plegar) con las condiciones de la referencia, carro con Q/E, pluma de 0 a 30° con W/S,
  curva de la torre de `structCap`, choques de torre/pluma/contrapluma, torre plegada en los choques al conducir, vuelco.
  Pruebas en `tower.test.ts` (geometría contra la referencia, montaje, LMI, física) y `models/tower.test.ts`.
- **Fase 8B, parte 1** (contrapesos): el estilo de contrapeso-torres.png en las 11 grúas (tabla aprobada por Jesús):
  City 25, AT 60 y RT 90 un bloque de placas achaflanadas; AT 220 dos torres con bastidor; contrapeso base de AT 300-6 y
  AT 500-8 en placas rectas; LR 300 y LR 3000 dos torres con bastidor de todo el alto y barandilla; bandeja del superlift en
  dos pilas; SK 60 placas achaflanadas en la contrapluma. Choques del contrapeso al girar en todas (salvo la SK). Pruebas en
  `models/counterweight.test.ts`.
- **Fase 8B, parte 2** (remodelado, con orugas y SK incluidas): chasis gris con franjas rojas y blancas, cabina del conductor
  con parabrisas inclinado en dos piezas, cabina del operador con frente inclinado (`details.ts`, la usan las 11 grúas),
  pluma con cantos de abajo achaflanados, cabeza con chapas redondeadas, barandilla y escalerillas. Pruebas en
  `models.test.ts` y `models/crawler.test.ts`. **En la laptop de Jesús: 60 fps.** Después (pedido de Jesús con una foto): la
  LR 3000 y la LR 300 llevan equipos sobre el cuerpo trasero (`gear`: grupo de potencia, depósito, radiador, cabrestantes,
  barandillas) y la bandeja del superlift va sobre un remolque con 8 ruedas que ruedan al girar. Detalles en el resto:
  chasis (`detailCarrier`: pilotos de gálibo, calderines de aire, faldones, matrícula y enganche), cabina del conductor
  (limpiaparabrisas, visera, segundo estribo), cabina del operador (limpiaparabrisas, rejilla en el techo), capó (filtro de
  aire), tramo base (`boomBaseDetails`: mangueras con abrazaderas, placas laterales, patines), cabeza (chapa superior y
  anemómetro, salvo con plumín) y plataforma de la SK 60 (armario eléctrico, barandilla y escalerilla en `towerDeck`).
- **Fase 9, parte A** (niveles jugables): los 13 `LEVELS` copiados tal cual, menú de niveles, ficha con la elección de grúa
  (`showBrief`), turno en pausa hasta "Empezar turno", reloj, victoria (`checkWin`), fallos por vuelco y por tiempo,
  estrellas y récords en `localStorage`. Pruebas en `levels/levels.test.ts` (datos contra el HTML) y
  `levels/levels.world.test.ts` (cada nivel con cada grúa permitida se arma sin choques; victoria).
- **Fase 9, parte B** (reglas finas): viento con ráfagas sobre la carga o el gancho, líneas eléctricas (franja de seguridad,
  distancia en el HUD, alarma a 2 m, fallo por contacto), aterrizajes (apoyo, duro > 1,4 m/s, vidrio roto > 0,5 m/s),
  golpes (carga de costado, chasis > 1,2 m/s, plumín o torre) y estrellas con todo eso. Pruebas en `levels/rules.test.ts`
  (`windAt` y `segSeg` contra el HTML, márgenes a las líneas) y `levels/rules.world.test.ts` (viento, apoyos y golpes en Rapier).
- **Fase 10, parte A** (tándem en la prueba libre, `?tandem=1`): dos grúas en el mismo mundo de Rapier (LR 3000 en la
  cabeza, AT 500-8 en el pie, montadas), columna de prueba con dos orejetas, Tab cambia de grúa (la otra queda quieta y
  su física sigue), reparto de la carga medido, LMI de cada grúa con su parte, panel de la otra grúa, doble bloqueo del
  gancho. Pruebas en `physics/tandem.test.ts` y `levels/tandemSetup.test.ts`.
- **Fase 10, parte B** (nivel 14 "Columna en tándem"): columna de 40 m, Ø 5 m y 400 t en un transportador; LR 3000
  (cabeza) y AT 500-8 (pie) fijas y montadas; obra de 120 × 80 m; fallos por LMI > 100 % (0,5 s), cable con carga a
  más de 6° de la vertical (1 s), columna ladeada > 10° y doble bloqueo; victoria con la columna de pie en la
  cimentación. Menú y ficha (sin elección de grúa). Pruebas en `levels/tandemLevel.test.ts`. Partida completa con un
  guion en el navegador: de pie a los 83 s, cimentación a los 5:02, tres estrellas.

- **Fase 11** (pulido): draw calls (nivel 14: 220 → 134), menú de calidad (bajo/medio/alto), sonidos con Web Audio,
  mando, consola limpia en los 14 niveles con cada grúa permitida, las 11 pruebas libres, tándem y menú (60 casos).
  Pruebas en `models/builder.test.ts`, `ui/settings.test.ts`, `ui/audio.test.ts`, `ui/gamepad.test.ts`.

- **Fase 12** (publicación): repositorio público y GitHub Pages en https://falkwing-panzer.github.io/Crane-Game/.
  `vite.config.ts` con `base: './'` (la página vive en `/Crane-Game/`; las URL internas ya usaban `location.pathname`);
  `.github/workflows/publicar.yml` compila (`npm run build`, con tipos) y publica `dist/` en cada push a `main`.
  Decisión con Jesús: Pages con repo público (Netlify/Vercel permitían privado pero había que crear cuenta).
  Comprobado en el enlace público: menú y nivel 1 sin errores en consola.

- **Fase 13** (base de trabajo de la 2.0, `FASES-2.md`; el juego todavía no es para el público): la acción corre
  `npm test` antes de compilar (una prueba rota a propósito en una rama temporal detuvo la acción antes de publicar);
  pantalla de carga; ayuda de controles con H / "?"; contador de fps en desarrollo o con `?fps=1`.
  Pruebas en `ui/help.test.ts`.

- **Fase 14, parte A** (motor: arquitectura y robustez; plan aprobado por Jesús en 3 partes: A = pasos 2 y 5,
  B = 3 y 4, C = 6–8): `main.ts` (651 líneas) dividido en `game/` y `ui/` con un bus de eventos, sin cambiar el
  comportamiento; pausa automática (pestaña oculta, ventana sin foco) y recuperación del contexto WebGL. Pruebas en
  `game/events.test.ts`, `game/loop.test.ts` y `game/session.test.ts` (partida y reglas por el bus en Node).
  Medidas antes de tocar nada (paso 1, `vite preview` en local con caché): primer cuadro 0,7–1,5 s según la página;
  el primer dibujo es un cuadro de 220–460 ms (compilación de shaders); heap 21 MB en el menú y 56–64 MB con la
  LR 3000 o el nivel 14 (modo desarrollo); nivel 14: 57 geometrías (~1,7 MB de vértices), 4 texturas, 18 programas.
  Rapier ocupa 4,34 de los 5,10 MB del bundle (wasm en base64; aparte serían 3,08 MB, 1,17 MB comprimido).
- **Fase 14, parte B** (sin recargas y carga más rápida; dependencias aprobadas por Jesús): `App` monta y desmonta la
  partida sin recargar (física, objetos, memoria de GPU, HUD, oyentes) con la URL en `history`; Rapier sin compat con el
  `.wasm` aparte; modelos con `import()`; shaders precompilados al montar. 30 cambios de partida seguidos: geometrías,
  texturas y programas iguales (37 / 5 / 14), heap estable (~61 MB tras el recolector) y, en Node, la memoria del wasm de
  Rapier igual tras la primera vuelta. Pruebas en `game/dispose.test.ts`.

- **Fase 14, parte C** (teclas, textos y pruebas en el navegador): teclas configurables en la ayuda (guardadas en
  `localStorage`, la tabla de siempre por defecto, botón Restaurar), textos de la interfaz en `i18n/es.ts` (los
  avisos muestran la tecla que tenga el jugador) y Playwright en la acción de GitHub, que ahora también corre en cada
  PR (sin publicar; después, solo ahí: ver "Acción de GitHub y merges"). Pruebas en `ui/keys.test.ts`,
  `ui/help.test.ts` y `e2e/juego.e2e.ts` (30 casos).

- **Fase 15, partes A y B** (motor II; la parte C, cable, va en otro PR): banco de pruebas `?bench=1`, interpolación
  del dibujo entre pasos, calidad adaptativa, entradas por paso con grabación (determinismo), instantáneas de Rapier +
  estado de la partida (reiniciar al instante, rebobinar 10 s en la prueba libre, guardar a mitad de un nivel y
  "Continuar" en la ficha). Pruebas en `game/determinism.test.ts` (60 s del nivel 1, LR 3000 y tándem: la grabación
  y la instantánea, también guardada como texto en una partida nueva, dan el mismo estado exacto), `game/interp.test.ts`
  y dos casos nuevos en `e2e/juego.e2e.ts` (32).
- **Fase 15, parte C** (cable): Rapier 0.21.0 es la última versión y su API JS no da impulsos ni fuerzas de las juntas
  (`RawImpulseJointSet` solo tiene límites y motores), así que la tensión sigue medida por posiciones (nada que
  comparar). Cable flojo en catenaria y ramales de la eslinga que cuelgan con la carga apoyada y se tensan al izar.
  Pruebas en `render/catenary.test.ts`.

- **Fase 16** (motor III: render, efectos y sonido, de una tanda por pedido de Jesús): GPU por pase en el banco,
  oclusión ambiental horneada en los colores por vértice, detalles pequeños en mallas aparte que se ocultan de lejos,
  niebla por obra, material estándar probado y descartado (coste), cámara que no atraviesa nada con transiciones,
  encuadre de sombras según lo que se ve, polvo, humo, lluvia (prueba libre), agua con ondas y sonido 3D. Pruebas en
  `render/camera.test.ts`, `render/effects.test.ts` y `render/models/builder.test.ts`.

- **Fase 17** (decorado de fondo): valla con portón, recinto de obra (casetas, baños, acopios, maquinaria parada,
  focos, conos), alrededores por nivel (puerto, ciudad, subestación con las líneas que siguen, río, bosque, campo,
  logística, refinería, polígono; patio de maquinaria en la prueba libre), suelo exterior con ruido, calles, horizonte,
  nubes, manga de viento y banderas con el viento del nivel, camiones y trabajadores. Pruebas en `decor/layout.test.ts`.

- **Fase 18, parte A** (terreno y conducción; plan de 3 partes aprobado por Jesús: A = terreno y conducción, B =
  nivelación con estabilizadores y estabilidad en pendiente, C = presión al suelo si hay datos): terreno con alturas
  (parches = heightfield de Rapier y malla con las mismas alturas y triángulos), los 14 niveles planos como siempre,
  las colinas del horizonte como terreno real más allá del decorado, meseta de prueba en la prueba libre, el chasis
  sigue el terreno (ruedas y orugas) con pendiente máxima. Pruebas en `terrain/terrain.test.ts`.

- **Fase 18, partes B y C**: saltadas por ahora (anotado en `FASES-2.md`): nivelación con estabilizadores, estabilidad
  en pendiente y presión al suelo esperan decisiones de Jesús.
- **Fase 19** (escuela de operadores): 6 lecciones con la AT 60 (cámara y conducción, estabilizadores, subir/girar/
  telescopar con aros, enganchar e izar, LMI y radio, viento y movimientos finos), arriba del menú con su marca de
  hecha; presentación, panel con el paso, sus teclas y la línea de abajo resaltada; avanza solo; rebobinar; cartel
  de lección superada con la siguiente (al final, el nivel 1). Pruebas en `school/lessons.test.ts` (un alumno de
  guion termina las 6 en la simulación de verdad) y un caso nuevo en `e2e/juego.e2e.ts` (33).

- **Fase 20** (tabla de cargas y plan de izaje): tabla de cargas con C (ratedCap por radio y largo de pluma, 360° o
  giro actual, casilla actual marcada, en rojo lo que no aguantaría con lo que lleva el gancho); botón "Plan de izaje"
  en la ficha con la grúa fantasma en la planta (verde, ámbar, rojo por carga y contorno del radio útil); resumen del
  izaje más exigente en los carteles de nivel completado y fallido. Pruebas en `crane/loadChart.test.ts`,
  `levels/liftPlan.test.ts` (también contra los choques de Rapier), `game/trackLift.test.ts` y un caso nuevo en
  `e2e/juego.e2e.ts` (34).

- **Fase 21** (vista y tacto del operador, hecha de una tanda por pedido de Jesús, sin plan previo): cámara del
  gancho como modo de V y como recuadro; pantalla del LMI en la cabina (el panel de datos se oculta en esa vista);
  vibración del mando; ayudas (plomada, marca de la carga, radio actual y radio máximo con la carga colgada); modo
  experto; repetición del fallo a cámara lenta; estado del LMI con forma y texto; tamaño del HUD. Pruebas en
  `render/hookCam.test.ts`, `game/replay.test.ts`, `crane/loadChart.test.ts` (radio máximo), `ui/settings.test.ts` y
  un caso nuevo en `e2e/juego.e2e.ts` (35).

- **Fase 22, parte A** (plan aprobado por Jesús en 3 partes: A = suavidad, estadísticas y logros; B = reto diario;
  C = licencias): nota de suavidad por turno con medalla aparte (oro, plata, bronce) en el cartel de nivel completado
  y en el menú; estadísticas y 27 logros guardados, con aviso al conseguirlos y pantalla "Estadísticas y logros" desde
  el menú. Pruebas en `game/progress.test.ts` y `school/lessons.test.ts` (lección 4: un izaje real contado).
- **Fase 22, partes B y C** (Jesús pidió hacer hasta la fase 25 sin esperar aprobaciones; se siguió el plan con lo
  recomendado): reto diario (`?reto=AAAA-MM-DD`, obra generada con la fecha, récord aparte, enlace con el tiempo
  `&t=`) y licencias de operador (exámenes en la escuela `?escuela=7…9`, niveles cerrados, "Todo desbloqueado" en
  Opciones). Pruebas en `levels/generate.test.ts`, `game/licenses.test.ts` y `school/lessons.test.ts` (el alumno de
  guion aprueba los tres exámenes).
- **Fase 23** (gente en la obra; hecha sin esperar aprobación por pedido de Jesús): niveles 15 "Azotea a ciegas",
  16 "Patio interior" (a ciegas: solo cabina y cámara del gancho) y 17 "Cesta de personal"; señalero con señales de
  brazos y radio en texto (voz opcional en Opciones), trabajadores que caminan con su zona de exclusión, lista de
  chequeo (J). Pruebas en `levels/safety.test.ts` y `levels/safety.world.test.ts` (un operador de guion que solo
  obedece la radio termina los tres niveles sin faltas).
- **Fase 24, parte A** (misiones): nivel 18 "De la base a la obra" (conducir plegada: puente de 12 t por eje, río,
  cable bajo, coches; después el izaje), 19 "Camiones con horario" (dos muelles, cuatro camiones, retraso) y 20
  "Montaje con grúa auxiliar" (AT 60 + AT 300-6 con Tab; el lastre se monta cuando la AT 60 lo ha descargado en su
  zona). Pruebas en `crane/axles.test.ts` y `levels/missions.test.ts` (el 18 jugado entero por un guion con la AT 60).
- **Fase 24, parte B** (clima y averías): nivel 21 "Tormenta en el puerto" (ráfagas anunciadas, niebla, tormenta
  con rayos) y 22 "Turno con averías" (anemómetro, fuga hidráulica, cable dañado). Solo en niveles nuevos. Pruebas en
  `levels/events.test.ts`.
- **Fase 25** (modo carrera; la fase pedía enseñar antes el equilibrio de dinero: se hizo sin esperar, está abajo en
  Decisiones para revisarlo): `?carrera=1` (caja, día, contratos, flota, compra, venta, mantenimiento, exportar e
  importar a un archivo, carrera nueva), contratos `?contrato=k` (niveles fijos u obras generadas) que se juegan como
  un nivel y se cobran al terminar. Pruebas en `career/career.test.ts` (30 minutos de contratos simulados; ofertas
  siempre posibles 15 días). Playwright: las pruebas abren todas las licencias (`beforeEach`) y cuentan las tarjetas
  nuevas del menú.

- **Fase 26** (aparejos realistas; Jesús pidió hacer de la 26 a la 28 sin esperar aprobaciones): choque de la carga
  con la pluma y el plumín, eslinga de 4 ramales en la física y balancín en las cargas largas, cuerdas guía (Z/U) en vez
  de bloquear el giro, nivel 23 "Volteo de un depósito" (tándem AT 500-8 + AT 220). Cable medido antes y después (ver
  Rendimiento). Pruebas en `physics/sling.test.ts` y `levels/flip.test.ts` (un guion pone el depósito de pie y lo deja
  en la cimentación).

- **Fase 27** (escenarios nuevos, sin esperar aprobación): nivel 24 "Aerogenerador en la loma" (dos tramos de torre,
  góndola, buje y tres palas; límite de viento de las piezas grandes), 25 "Descarga nocturna" (barco en el puerto,
  de noche con focos) y 26 "Enfriadora en la azotea" (avenida al atardecer, señalero). Pruebas en
  `levels/scenarios.test.ts` (plan de izaje con cada grúa permitida, sin choques, el 25 y el 26 terminados por un
  operador que solo obedece al señalero, victoria del 24, límite de viento).
- **Fase 28** (editor y repeticiones, sin esperar aprobación): editor de obras en la planta (`?editor=1`, tarjeta en
  el menú: cajas, camiones, cargas, zonas, focos, grúa; Comprobar con el plan de izaje, Probar, Copiar enlace,
  Guardar/Abrir en el navegador), obra dentro del enlace (`?obra=código`, con récord aparte) y repeticiones completas
  (`?repeticion=h#código`, botón en los carteles de nivel completado y fallido). Pruebas en `share/share.test.ts`
  (la repetición da exactamente el mismo estado) y un caso nuevo en `e2e/juego.e2e.ts`.
- **Fase 29** (inglés; Jesús pidió hacer las opcionales sin esperar): todo el juego en inglés, con selector de idioma
  en la columna izquierda del HUD (guardado; por defecto el del navegador). Pruebas en `i18n/i18n.test.ts` (mismas
  claves, ningún texto en español en inglés, cada texto de los datos traducido) y un caso nuevo en `e2e/juego.e2e.ts`.
- **Fase 30** (tándem cooperativo local, sin esperar aprobación): `?coop=1` en el nivel 14, el 23 y la prueba libre en
  tándem (tarjeta "Tándem para dos" en el menú y botón "Dos jugadores" en la ficha). Jugador 1 con el teclado (o el
  primer mando) en la mitad izquierda; jugador 2 con un mando en la derecha; señalero con una orden para cada uno.
  Pruebas en `game/coop.test.ts` (mandos y acciones a su grúa, repetición exacta, señales) y un caso en Playwright.
- **Fase 32** (celular y tableta, sin esperar aprobación; la 31 espera a que Jesús elija servidor y cree la cuenta):
  mandos táctiles (dos palancas en las esquinas de abajo y botones al lado), calidad baja por defecto en móviles,
  instalable como app (manifiesto e iconos) y sin internet después de abrirlo una vez (service worker). Pruebas en
  `ui/touch.test.ts` y dos casos en Playwright (celular emulado y sin red).
- **Fase 33** (accesorios del gancho; Jesús pidió el bloque C con total autonomía): bola de demolición, almeja,
  electroimán, pinza y vibrohincador, que se enganchan y se cambian en el suelo como cualquier carga (tecla I para
  manejarlos), y cuatro niveles: 27 "Demolición con bola", 28 "Excavación con almeja", 29 "Desguace con
  electroimán" y 30 "Pinza y pilotes". Pruebas en `physics/tools.test.ts` (enganche y masa en el LMI, imán, golpe de la
  bola y derrumbe, almeja, hincado, instantánea a mitad del derribo).
- **Fase 34** (cargas difíciles; bloque C con total autonomía): niveles 31 "Carga descentrada" (centro de gravedad
  a un lado y tres puntos de enganche marcados), 32 "Albarán equivocado" (el LMI calcula con el albarán; la tensión
  dice el peso real), 33 "Depósito con agua" (líquido como péndulo interno), 34 "Tubería por tramos" (tres tramos con
  juntas; balancín de tres puntos como accesorio) y 35 "Barcaza con oleaje". Pruebas en `levels/hard.test.ts`. Después, el
  punto 6: ramales del cable con la tecla **8** (`crane/reeving.ts`, pruebas en `crane/reeving.test.ts`).
- **Fase 35** (trabajos especiales): niveles 36 "Camión volcado" y 37 "Coche en el río" (rescates con tiempo), 38
  "Montaje de grúa torre" (piezas que se atornillan en su sitio y en orden) y 39 "Trepado de la grúa torre" (jaula
  con la tecla I). Pruebas en `levels/special.test.ts`. La grúa torre montada queda en pie, pero **no se maneja**
  después (sería una grúa nueva con sus datos).
- **Fase 37** (ambiente): nivel 40 "Obra nevada" (nieve, suelo helado que frena mal, palés con hielo que pesan más que su
  etiqueta), radio de la cabina con música generada (Opciones: casilla y volumen) y modo foto (9). Pruebas en
  `levels/winter.test.ts`. **Sin profundidad de campo** (era opcional; un pase de postprocesado no compensaba en la
  gráfica integrada).
- **Fase 38** (modo historia; la fase pedía aprobar antes el guion y Jesús pidió no esperar): "Grúas del Valle", 14
  capítulos sobre niveles que ya existen, de la City 25 a la LR 3000, con diálogo antes y después (Seguir / Saltar).
  Personajes: Marta (la dueña), Ernesto (el capataz), Lucía (la ingeniera) y Pablo (el cliente con prisa). Pruebas en
  `career/story.test.ts`. **Revisar el guion con Jesús** (`t.story` en `i18n/es.ts`).
- **Fase 39** (distribución): `npm run zip` (zip de dist/ para itch.io, sin dependencias; la acción lo deja como
  artefacto `grua-itch` en cada push a main), capturas para la página (`scripts/capturas.mjs`, `docs/capturas/`),
  galería de obras de la comunidad (`?galeria=1`, `src/share/gallery.ts`) y `docs/DISTRIBUCION.md` (itch.io paso a
  paso, descripción, Tauri y lo que cuesta Steam, y las preguntas de las fases 36, 40 y 41). **Tauri no se instaló**
  (Rust y herramientas en la laptop, y la firma: decisión de Jesús). Pruebas en `share/gallery.test.ts`.
- **Cabina** (pedido de Jesús, fuera de las fases): interior detallado en las 11 grúas (`driverInterior`/
  `operatorInterior` en `models/details.ts`, `models/inside.ts`: mallas con `userData.inside`, visibles solo en la
  vista de cabina; `cabVisible`) y mirar alrededor arrastrando el ratón en esa vista (`CameraRig.look2`, `cabLook`,
  límites `LOOK_*`, mirada de frente `CAB_PITCH` = −0,1 rad; doble clic, de frente). Horizontal: se arrastra el paisaje
  (a la derecha mira a la izquierda); vertical invertido (hacia arriba mira arriba), como pidió Jesús. El ojo del
  conductor va a ~0,9 m del parabrisas; el bastidor y el parachoques ya no entran en la cabina. El mando no mira
  alrededor; el jugador 2 del cooperativo no tiene interior. Pruebas en `models/cabInterior.test.ts` y `camera.test.ts`.
- **Fase 44** (partidas completas por guion; primera de la 3.0): un operador de guion (`levels/play/operator.ts`)
  juega enteros los niveles 27–40 en la simulación de verdad (reglas, cortes del LMI, física), solo con mandos de
  jugador: los 14 se ganan (`levels/play/*.play.test.ts`, ~50 s en total). Arreglos que salieron: una pieza
  atornillada (38) no se podía soltar; en el 27 los bloques caídos de canto o recostados no contaban como derribados
  y la bola contaba aterrizajes duros. Casos nuevos en el banco: 27 derribo, 38 y 39.

### Mapa del código
- `src/crane/cranes.ts`: `CRANES` (las 11 grúas; el literal se copió tal cual de la referencia y una prueba lo compara),
  `CraneSpec`, `AT60` (= `CRANES.medium`, tipada `WheeledSpec` para el modelo 3D de la fase 0), `CrawlerSpec`/`isCrawler`.
- `src/crane/stability.ts`: `KF`, `yNoGuy`, `reach`, `structCap`, `supportRect`, `craneMasses`, `tipUtil`, `lmiStatic`,
  `ratedCap`, `CraneConfig` y `baseConfig(T)`. `tipEdge` (no está en la referencia) = `tipUtil` + qué arista manda
  (0 delante, 1 detrás, 2 izquierda −z, 3 derecha +z).
- `src/crane/reference.ts` (solo pruebas): extrae del HTML (import `?raw`) el bloque `const D … ratedCap` y lo ejecuta.
- `src/crane/kinematics.ts`: `CraneState` (incluye `out`/`outT`, `phi`/`phiV`/`edge`), `stepCrane(…, lim)` con el `guard`
  de la referencia (`StepLimits`: corte por LMI, sin izar si la carga supera la capacidad, inclinada solo recuperar),
  `stepOutriggers`, `carrierLift`, `headPos` (en el marco del chasis apoyado; luego se aplica la pose).
- `src/crane/drive.ts`: `stepDrive` (conducción de `step()` de la referencia), `yawRate`, `minTurnRadius`, `stepSuspension`,
  `axleSteer` (ángulo de cada eje como el dibujo de la referencia). `MOVING` = 0,05 m/s, `CARRY_SPEED` = 0,3.
  Orugas (`stepCrawl`): giro en el sitio a `spd.turn`, invertido marcha atrás; con carga 45 % de velocidad y 50 % de giro;
  `S.trackL`/`trackR` (recorrido de cada oruga, para las tejas) y `S.turnKey` (dirección pulsada).
- `src/crane/terrain.ts`: `SoftZone` (barro/agua, centro y medidas como la referencia), `terrainBlocked`, `padsOnSoft`.
- `src/crane/superlift.ts`: `stepSuperlift` (K/L, 0,5 m/s, guard del LMI y choque), `trayCorners`, `trayHitsTracks`. El radio
  vive en `C.slR`; `Physics.step(S, pose, slR)`, `CrawlerModel.update(S, pose, slR)`, `phys.trayBlocked(x, z, h, slew, slR)`.
  `StepLimits.slewBlocked` deshace un paso de giro si la bandeja choca.
- `src/crane/kinematics.ts` (fase 7): `S.jg`/`jgT`/`jibRel`/`v.jib`, `jibOn(T, S)`, `tipPos` (punta del cable: cabeza o punta
  del plumín; la usan la física, `cableMax` y el vuelco). `StepLimits.jibHit`/`onHit`: si el plumín toca más que al empezar el
  paso, se deshace el paso entero (como `Object.assign(S, prev)` de la referencia).
- `src/crane/tower.ts` (fase 8): `towerGeom(T, S)` (port; además `jlVis`), `towerPivot`/`towerHead`/`towerTip`; `headPos`/`tipPos`
  de `kinematics.ts` las usan con `T.tower` (el carro es `S.Lb`). Estado `S.er`/`erT`. `hitChecked(T, S)`: plumín o torre
  montada (activa `StepLimits.jibHit`). En `assembly.ts`: rama de torre de `toggleMount`, `stepAssembly(…, towerHit)`
  (el montaje se detiene si tocaría algo), `assembling(S, T)`/`blockWhileAssembling(S, inp, T)` (plegada tampoco se mueve
  nada, como la referencia), `towerPhase`. `reference.ts`: `loadTowerReference(T, S)` ejecuta `towerGeom`…`tipPos` del HTML.
- `src/crane/ops.ts`: `supportMode(S, T)` (`out` solo con `out = 1`; `move` con |vd| > 0,05; orugas `crawlMove` en marcha o
  con la dirección pulsada, si no `crawler`), `toggleOutriggers` (condiciones de la referencia),
  `dynamicStability` (tensión en `gp`), `stepTilt` (phi de la referencia), `TIP_PHI` = 0,06.
- `src/crane/assembly.ts`: `toggleBallast`/`toggleYGuy` (condiciones de la referencia), `stepAssembly` (avance de `S.cw`/`S.yg`
  y `syncConfig` → `C.mCw`, `C.yOn`), `blockWhileAssembling`, `teleLimit` (35 m sin Y-guy), `outriggersLocked`, `yGuyPhase`; plumín: `toggleMount`, `jibPhase`,
  `JIB_REST_H`; `syncConfig` pasa `C.jib`/`C.jibRel`.
- `src/crane/pose.ts`: `carrierPose` = `carrierFrame` (x, z, rumbo h) ∘ elevación y `phi` ∘ `suspensionPose`; `edgeAxis`
  (marco del chasis), `worldToCarrier`, `compose`, cuaterniones sin three.js.
- `src/physics/world.ts`: mundo Rapier; `Physics.step(S, pose)`, `tension`/`gp`, `tipOver()`, `reset()`, `headWorld()`,
  `toggleHook()` (condiciones de enganche de la referencia), `resetLoads()` (tecla X; cada `Load` guarda su `home`),
  `addObstacle`, `carrierBlocked(x, z, h)` y `padsBlocked(S)` (consultas `intersectionsWithShape`, sin contar el suelo), `SITE_HALF` = 150 m.
  Fase 7: `towerBox(cw)`, `tailBlocked(S, slew, cw)` (torres de lastre; también son colisionadores de `supBody` que se
  redimensionan con el montaje), `jibHits(S, pose)`, `jibGroundBlocked(S, pose)`, `placeHook` (el gancho salta debajo de la
  nueva punta si el ancla del cable se mueve > 3 m en un paso).
- `src/render/camera.ts` (`CameraRig`: modos de cámara y luz que sigue a la grúa), `site.ts` (obstáculos de prueba `TEST_OBSTACLES`).
- `src/render/models/`: `layout.ts` (todas las cotas del modelo sin three.js: cabina, apoyo de pluma, cola de pluma, ranura de la
  placa, contrapeso `cwDims`, cabrestante, radio de cola `tailR`, `hookScale`/`hookFalls`, `WHEELED_IDS`), `carrier.ts` (chasis y
  cabina), `superstructure.ts` (superestructura, tramos, cabeza con poleas), `builder.ts` (`Parts`: caja, cilindro, extrusión de
  perfil; fusiona por material), `materials.ts` (paleta compartida, materiales por color), `ballastPlates(T, L, cw)` en
  `layout.ts` (placas de lastre) y `yguy.ts` (`yGuyGeom` sin three.js, `YGuyView` instanciado en el grupo de la pluma). Lastre (fase 7):
  `towerPlan`/`towerOutline`/`ballastPlates` → `{ plates, frame, boxes }`. Plumín: `models/jib.ts` (`jibLattice`, `jibGeom` sin
  three.js, `JibView` en el grupo de la superestructura).
- Remodelado (fase 8B parte 2): `models/details.ts` (`operatorCab`, `ladder`, `railing`, `slab` = cristal inclinado),
  `Parts.extX` (extrusión de una sección z-y a lo largo de x), `boomSection(w, h)` en `superstructure.ts`.
- Contrapesos (fase 8B): `blockPieces(BlockSpec)` en `layout.ts` (genérico: dos mitades de placas achaflanadas, hueco, bastidor,
  barandilla, argollas), `fixedBlock(L)` (contrapeso fijo de ruedas), `cwPieces(T, L, cwS)` = fijo + `ballastPlates` (lo dibuja
  `CraneModel` y lo usa `towerBox`); `cwBlock(L)` y `trayBlock(t)` en `crawlerLayout.ts`; `models/plates.ts` (`plateGeo`,
  `PlateMeshes`: 2 InstancedMesh, placas y cajas, `plateColors`). Placas de la SK: `TowerParts.plates` (`OPlate`).
- Grúa torre: `models/tower.ts` (`towerParts` sin three.js: celosías, cajas, `towerDeck`, `foldedTowerBox`) y
  `models/towerView.ts` (3 InstancedMesh recolocados solo si cambian `er`, `ang` o el carro); `CraneModel` usa `TowerView`
  en vez de la superestructura telescópica cuando `T.tower`. `TRUCK_IDS` = `WHEELED_IDS` + `sk` (menú). En `world.ts`:
  `towerHits(S, pose)`, caja de la torre plegada en `carrierBlocked`, `supBox` = plataforma, vuelco con torre y pluma.
- Orugas: `models/crawlerLayout.ts` (cotas sin three.js: orugas, contorno de las tejas `loopPoint`, superestructura, pie de
  pluma, `derrick` y `tray` de la LR 3000), `models/lattice.ts` (`latticeSegs` genérica, `boomLattice`), `render/crawlerModel.ts` (`CrawlerModel`, misma
  interfaz que `CraneModel`: `update`, `eye`, `lateral`, `cab`).
- `src/render/craneModel.ts` (`CraneModel`: grupos rígidos, llantas y estabilizadores instanciados, `eye(S)`, `lateral()`),
  `scene.ts`, `rigging.ts` (gancho escalado y 2/4 ramales).
- Niveles (fase 9): `src/levels/levels.ts` (`LEVELS`, `WW`/`WD`, `KIND_COL`, tipos), `levels/setup.ts` sin three.js
  (`levelBoxes` = cajas + postes de las líneas, `crateBases` = `surface()` de la referencia, `placeCrane`, `populate(phys, L)`,
  `inZone`/`allPlaced`, `LEVEL_BOUNDS`), `render/levelSite.ts` (`buildLevelSite`), `ui/levelUi.ts` (`LevelUi`: menú, ficha,
  carteles, reloj; `stars`, `saveRecord`, `levelUrl`). En `world.ts`: `Physics(T, S, pose, { testLoad, bounds })`,
  `outside(x, z, m)` (límites de la obra), `placed(load)` (envolvente, fondo e inclinación de una carga suelta y quieta),
  `wind` (fuerza) y `events` (`land`/`strike`). `levels/rules.ts` sin three.js ni Rapier: `windAt`, `windArea`, `windForce`,
  `segSeg`, `lineMargin`, umbrales. `boomFoot(T, S)` en `kinematics.ts`. Reglas por paso en `levelRules()` de `main.ts`.
  URL: `?nivel=1…13[&grua=id]` nivel; `?grua=id` o `?libre=1` prueba libre; sin parámetros, menú.
- Tándem (fase 10): `Physics(…, { site })` comparte mundo, suelo, obstáculos, cargas, terreno y límites; `crew` = grúas del
  mundo; `Physics.stepCrew(units)` = `beforeStep` de cada una, un `world.step()`, `afterStep` de cada una (`step()` es lo
  mismo con una). `Load.lugs` (orejetas, marco de la carga) y `Load.dyn`; `attachedLug`, `slingShare()` (t que lleva esta
  grúa, filtrada), `release()`, `lugWorld()`, `twoBlocked()`, `TWO_BLOCK`. `physics/tandem.ts` (`slingTensions`, sin Rapier).
  `levels/tandemSetup.ts` (`TANDEM_IDS`, `TEST_COLUMN`, `TANDEM_FREE`, `rigged`, `aimHead`, `placeTandem(main, tail, def,
  col)`, `TANDEM_LEVEL`, `ALL_LEVELS` = los 13 + el de tándem, `tandemColumn`, límites `SIDE_MAX`/`ROLL_MAX`/`OVER_T`/
  `SIDE_T`/`SIDE_LOAD`, `cableAngle`, `rollOf`). `Level.size`/`tandem`, `LevelCrate.lugs`/`stand`, `TandemCrane`;
  `levelSize`/`levelBounds` en `setup.ts`; `Load.stand = 'x'` (`placed` mide la inclinación de ese eje). Fallos del
  tándem en `tandemRules()` de `main.ts`; `Unit.over`/`side`/`sideAng`. `LEVELS` sigue siendo solo la referencia. En `main.ts` cada grúa es un
  `Unit` (`controlUnit` antes del paso, `afterUnit` después); `act` = la que se maneja. `CameraRig.follow`, `Hud.other`/`setTitle`,
  `Input.onSwitch` (Tab), `Rigging(…, drawLoads)`.
- Fase 11: `ui/settings.ts` (`QUALITY`, `loadSettings`/`saveSettings`, clave `gruas-ajustes`, `?calidad=` manda;
  `createScene(canvas, calidad)`), `ui/audio.ts` (`soundTargets` sin Web Audio, `Sound`: se arranca con la primera
  tecla o clic; `update` cada cuadro en `draw()`, `thump` con los eventos `land`/`strike`), `ui/gamepad.ts` (`padAxes`,
  `padEdges`; `Input.poll()` una vez por cuadro en `frame()`; `advance()` no lo llama).
- Fase 13: `ui/boot.ts` (`bootStage`, `nextPaint`, `bootDone` en el primer `render`, `bootError`; el HTML y el CSS de la
  pantalla de carga van en `index.html` para que salgan antes de bajar el JS; marca `performance.mark('gruas-listo')`
  al primer cuadro), `ui/help.ts` (`helpGroups(HelpFlags)` sin DOM, `Help`: panel; abierto, `Input.pause(true)` suelta
  las teclas e ignora teclas y mando salvo H/Esc; la simulación sigue), `showFps(dev, search)` y `stickyParams` en
  `settings.ts` (`?fps=` se conserva en `levelUrl`/`homeUrl`). La columna izquierda del HUD es `Hud.left` (flex: fps,
  grúa, Niveles, Calidad; ya no hay `top` fijos). `.claude/launch.json` tiene `preview` (`vite preview`, puerto 4173).
- Fase 14A: `main.ts` solo arranca y conecta. `game/events.ts` (`Bus`, `GameEvents`: say, land, strike, bump, cut,
  prox, tipping, tipped, end, restart; `unit` = índice de la grúa), `game/session.ts` (`sessionDef(search)` lee la URL,
  `Session`: grúas `Unit`, obra, `act`, `running`, `bypass`, `run`, `bus`, `restart`, `switchUnit`, `hanging`,
  `loadOnHook`, `live`), `game/control.ts` (`controlUnit`, `afterUnit`, `IDLE`, `CARD_DELAY`), `game/rules.ts`
  (`LevelRules`: reloj, victoria, viento, aterrizajes, golpes, líneas, tándem, vuelco → `end` con estrellas y récord),
  `game/step.ts` (`GameStep.tick`: reglas, mandos, física, eventos de las cargas al bus, estabilidad), `game/loop.ts`
  (`Loop`: paso fijo, pausa con motivos, `frame(now)` sin DOM), `ui/presenter.ts` (`Presenter`: cámara, HUD, ayuda,
  menú y fichas, sonido; escucha el bus; `camSize`/`shadowHalf`), `ui/commands.ts` (`bindCommands`: teclas → acciones),
  `ui/autoPause.ts` (`autoPause`, `pauseText`). `Input.block(motivo, on)` (la ayuda usa `pause(on)` = motivo `ayuda`).
  `window.__gruas` igual que antes, más `ses`, `game`, `loop`, `view`, `bus` (fase 14B: `app`, `go(search)`; todo lo
  de la partida son getters de la partida montada).
- Fase 14B: `main.ts` solo muestra la carga y trae `app.ts` con `import()`. `app.ts`: `App` (renderer, escena base,
  `Input`, `Sound`, `Loop` y `autoPause` duran toda la visita; `open(search)`/`go(search)` montan la partida; `unmount`;
  `warmUp` precompila; marca `gruas-partida` con la partida lista), `initPhysics()`. `render/dispose.ts` (`disposeTree`,
  `SceneMark`: lo que la partida añadió a la escena), `resetView(ctx)` en `scene.ts`, `Physics.dispose()` (libera el
  mundo si lo creó), `render/models/load.ts` (`loadModels(specs)` → `ModelFactory`, con `import()`),
  `render/models/allModels.ts` (lo mismo de antemano, para las pruebas). `Session(def, scene, makeModel)`. Cada partida
  dibuja su HUD en un `div.session` dentro de `#hud` (se quita entero); el aviso de pausa queda fuera.
- Fase 14C: `ui/keys.ts` sin DOM (`HOLD`/`TAP`/`ACTIONS`, `DEFAULT_KEYS`, `parseKeys`/`loadKeys`/`saveKeys`, clave
  `gruas-teclas` con solo lo que cambia; `rebind` intercambia; `normCode`; `keyLabel`; `withKeys(texto)` cambia cada
  `{acción}` por su tecla). `Input(keys)`: `keyMap`, `setKeys`, `capture` (el editor recibe la siguiente tecla).
  `Help(root, flags, button, host)`: vista de controles o editor (`keysHtml`, `KEY_GROUPS`), `onKeys` →
  `Hud.setKeys()`. `Presenter(…, sound, input, go)`. `i18n/es.ts` (`es`, tipo `Lang`) e `i18n/index.ts` (`t`).
  `playwright.config.ts` + `e2e/*.e2e.ts` (`npm run e2e` compila y prueba; vitest no los toma).
- Fase 15: `game/record.ts` (`Cmd`, `StepInput`, `InputSource`, `Recording`: tramos con las mismas entradas,
  `player(desde)`, `truncate`, JSON), `game/commands.ts` (`runCommand`: las acciones de un toque, antes en
  `ui/commands.ts`), `GameStep` (`push(cmd)` encola para el paso siguiente, `source` = grabación o guion, `rec`,
  `steps`, `snapshot()`/`restore()` → `GameSnap`, `restart()`, `rewind()`, `interp`), `Physics.snapshot()`/`restore()`
  (`PhysSnap`: `world.takeSnapshot()` + `CrewState` de cada grúa por handles + `dyn` de las cargas), `game/interp.ts`
  (`Interp.capture` tras cada paso con dos búferes, `frame(units, alpha)` → `Frame`; `Presenter.draw(…, frame)`,
  `Rigging.update(lat, unitFrame, loads)`), `Loop.alpha`/`steps`, `ui/adaptive.ts` (`AdaptiveScale`), `App.adaptive`/
  `basePr`/`probe`/`resume` (`?continuar=1`), `ui/savegame.ts` (`saveGame`, `loadSave`, `clearSave`, `encodeSnap`/
  `decodeSnap`; clave `gruas-guardado-<nivel>`), `ui/bench.ts` (`BENCH_CASES`, `runBench` → `window.__benchReport`),
  `ui/gpuTimer.ts`, `render/catenary.ts` (`catenary(a, b, largo, n, suelo)`, `SLACK_MIN`; parte C), `render/ropeSim.ts`,
  `Physics.slingLength`/`hookSupported`/`loadSupported`, `Rigging.update(…, dt)`. Eventos nuevos del bus: `switch` (Tab llega desde el paso), `restored`. `LevelUi.onSave`/
  `showSave`, `brief(…, cont)`. `LevelRules.winClock`.
- Fase 16: `render/models/ao.ts` (`bakeAO`, sin three.js), `Parts.detail(fn)` y `DETAIL` en `builder.ts` (cajas y
  lados largos de las extrusiones partidos en trozos de ≤ 1,5–3 m para la oclusión), `render/lod.ts` (`DetailLod`,
  capa `LOD_LAYER` = 2), `lit()`/`vcMaterial()`/`surface()`/`useStandard()` en `materials.ts` (todo material
  iluminado pasa por `lit()`), `sceneFog` y `skyEnvironment` en `scene.ts`, `CameraRig.ray` (`Physics.rayHit`),
  `shadowStep`, `render/particles.ts` (`Particles`, `Rain`), `render/effects.ts` (`Effects`: polvo, zapatas, humo,
  lluvia; `Presenter.fx`, `setRain`), `render/water.ts` (`waterMaterial`, `updateWater`), `Sound.listen` y
  `update(…, at)`/`thump(v, at)` en `audio.ts`. Banco: `GpuTimer.push/pop` (pase de sombras aparte) y `Presenter.hudMs`.
- Fase 17: `decor/kit.ts` (sin three.js: `Kit` con primitivas en el mundo por capa `near`/`far`/`detail`, `solids`
  y `fence`; piezas: `caseta`, `excavadora`, `edificio`, `nave`, `tanque`, `torreAT`…), `decor/layout.ts`
  (`decorFor(nivel, L)` → `Decor`; `LEVEL_ENV`, `GATES`, `Placer`, `rng` = mulberry32), `decor/wind.ts` (`windYaw`,
  `sockDroop`), `render/decorView.ts` (`DecorView`: mallas y animación; `Presenter.decor`), `Session.decor`,
  `Physics.addDecor`/`decor` (handles). La cuadrícula de `scene.ts` se llama `cuadricula` (300 × 300) y solo se ve en
  la prueba libre.
- Fase 18: `terrain/terrain.ts` (sin three.js ni Rapier: `Patch` con el orden de Rapier, `makePatch`, `patchHeight`
  con los triángulos de Rapier, `Mesa`/`mesaHeight`, `Hills`/`hillHeight`, `Terrain.height`), `terrain/build.ts`
  (`TEST_MESA`, `decorReach`, `hillsFor`, `terrainFor(decor, libre)`), `crane/ground.ts` (`groundFit`,
  `supportPoints`, `MAX_SLOPE`, `MAX_SPREAD`, `PAD_SLOPE`), `CraneState.gy/gb/gc/gspread`, `slopeQuat` y
  `carrierFrame` con altura e inclinación en `pose.ts`, `DriveCtx.ground`, `Physics.addTerrain`/`terrain`/`groundY`
  (`land`: terreno y handles compartidos en el tándem), `render/terrainView.ts` (`terrainMeshes`), `Session.terrain`
  y `groundState`, `CameraRig.groundY`, `DecorView(…, hills)`.
- Fase 19: `school/lessons.ts` (sin three.js ni Rapier: `LESSONS`, `Lesson` = obra (`Level` que no está en LEVELS),
  aros, `setup` y pasos con `keys` y `done(SchoolView)`; `SchoolState`/`newSchool`; cargas, zonas y aros salen de
  `headPos` con la pose), `game/schoolRules.ts` (`SchoolRules`: viento, aviso al apoyar, avance de pasos, evento
  `lessonDone`), `Session.lesson`/`site` (obra del nivel o de la lección)/`sch` (va en `GameSnap.sch`),
  `SessionDef.school`, `Physics.footprint`, `ui/schoolUi.ts` (`loadSchool`/`markSchool`, clave `gruas-escuela`,
  `schoolUrl`, `schoolMenu`, `SchoolPanel`, `introHtml`, `passedHtml`), `render/ringsView.ts` (aros y bordes de
  las zonas), `Hud.setKeys(resaltadas)`, `HelpFlags.school`, `LevelUi.show`/`card` públicos, textos en `t.school`.
- Fase 20: `crane/loadChart.ts` (sin three.js ni DOM: `loadChart(T, C, md, slew | null, maxLb)` → filas = radio,
  columnas = largo, o ángulo en la SK 60; `angleFor` = inversa de `reach`, con plumín por bisección; `capAt`,
  `SLEW_SAMPLES`, `cellPose`, `chartMark`, `niceSteps`/`roundSteps`), `ui/chartPanel.ts` (`ChartPanel`:
  `Presenter.chart`, `update` cada cuadro, recalcula solo si cambia la configuración, como mucho cada 0,4 s;
  `capText`), `levels/liftPlan.ts` (sin three.js ni Rapier: `Ghost`, `toCrane`/`toWorld`, `planConfigs`, `bestLift`,
  `liftPlan`, `grade`, `PLAN_MARGIN` = 0,8, `RIG_H` = 3 m, `siteProblem`, `usefulRadius`/`usefulContour`,
  `crateNeedH`), `ui/planView.ts` (`PlanView`: lienzo 2D, arrastrar, rueda, tabla), `LevelUi.plan` (los fantasmas
  se recuerdan por nivel y grúa mientras dura la visita), `liftHtml` y `LiftStats` en `levelUi.ts`, `trackLift` en
  `control.ts`; `Run` con `peakLabel`/`peakMass`/`peakR`/`peakCrane`/`maxR`/`maxRLabel`/`heavy`/`heavyLabel`.
  Acción `chart` en `keys.ts` (`Input.onChart`), textos en `t.chart`, `t.plan` y `t.levels`.
- Fase 21: `CamMode` `'gancho'`, `hookCamPose`/`HookAnchor`/`HOOK_CAM_DROP` en `render/camera.ts`
  (`CameraRig.update(…, hook)`), `render/hookPip.ts` (`HookPip`: textura de `PIP_W` × `PIP_H` redibujada uno de cada
  `EVERY` cuadros y copiada a la esquina), `render/cabScreen.ts` (`CabScreen`, `cabLines`, capa `CAB_LAYER` = 3 que
  solo ve la cámara principal), `render/aids.ts` (`Aids`: 4 líneas), `maxReach`/`maxReachContour` en
  `crane/loadChart.ts`, `ui/rumble.ts` (`Rumble`: qué vibración toca, sin DOM; `Input.rumble` la manda),
  `ui/options.ts` (`OptionsPanel`; `Input.block('opciones')` mientras está abierto), `game/replay.ts`
  (`ReplayBuffer` en `GameStep.replay`, `Replay`; `readInto` y `mixFrame` exportados de `interp.ts`),
  `Presenter.takeReplay` (lo pone `bindCommands`), `startReplay`/`skipReplay`/`replaying`, `Hud.expert`/`setCabin`/
  `tippedText`/`showTipped(texto, onReplay)`, `lmiRow`/`lmiCls` en `hud.ts`, `LevelUi.failed(…, onReplay)`.
  `Settings`: `recuadro`, `vibracion`, `ayudas`, `experto`, `hud` (`HUD_SIZES`); `--hud-scale` en la raíz de la
  partida (CSS `zoom` en `.panel` y `.msg`). Textos en `t.options`, `t.cab`, `t.replay`, `t.camera.gancho`,
  `t.hud.lmiState`/`lmiIcon`.
- Fase 22: `game/smooth.ts` (sin three.js ni Rapier: `SmoothRun` = campos `sm*` planos en `Run`, `smoothStep`
  desde `afterUnit` con la carga colgada de la grúa que se maneja, `smoothRest`, `smoothScore`, `SMOOTH` con los
  umbrales, `medalFor`), `game/stats.ts` (`StatsTracker` en `GameStep.stats`: cuenta por el bus y por paso; `flush`),
  `game/achievements.ts` (`ACHIEVEMENTS`, `AchEvent`, `newAchievements`, `familyOf`), `ui/progress.ts`
  (almacenamiento: `gruas-estadisticas`, `gruas-logros`, `gruas-suavidad`; `hasStorage`), `ui/progressView.ts`
  (`smoothHtml`, `medalHtml`, `progressHtml`, `AchievementToast`). Eventos nuevos: `achievement`; `end` lleva `smooth`
  y `smoothBest`. `LevelUi.progress()`, `won(…, smooth, smoothBest)`. Textos en `t.progress`.
- Fase 22 B/C: `levels/generate.ts` (`generateSite(semilla, opts)`, `doable`, `dailySite`, `hashSeed`, `todayUTC`,
  `GEN_CRANES`), `Level.env`/`seed` (decorado de los niveles que no son de la referencia), `Job` en `SessionDef.job`
  (`kind`, `L`, `key`, `head`, `url`, `rival`, `date`; `jobSources` para añadir más, la carrera lo usará),
  `LevelUi.job`/`lvl`/`rec`/`url`, `loadJobRecords`/`saveJobRecord` (clave `gruas-reto`). `game/licenses.ts`
  (`Family`, `earned`, `loadLicenses` con la migración, `grant`, `craneOk`, `levelOpen`, `missingFor`; clave
  `gruas-licencias`), `EXAMS`/`lessonByN` y `Lesson.crane`/`license` en `school/lessons.ts`, `licenseMenu` en
  `schoolUi.ts`, `examUrl` en `levelUi.ts`, `Settings.desbloquear`, `Presenter.licensed`.
- Fase 23: `levels/people.ts` (sin three.js: `SiteWorker`, `workerAt(w, t)` función del reloj del turno,
  `overWorker`, `workerMargin`, `EXCL_R`/`EXCL_H`/`EXCL_T`), `levels/safety.ts` (`SAFETY_LEVELS`, en `ALL_LEVELS`
  detrás del 14), `Level.workers`/`rigger`/`blind`/`checklist`, `LevelCrate.people`, `game/signals.ts` (`Signal`,
  `signalFor` puro, `sessionSignal(ses)`, `SIG_TOL`), `render/people.ts` (`WorkersView`, `RiggerView` con `POSES`),
  `ui/safetyUi.ts` (`RadioPanel` con `speechSynthesis`, `ChecklistPanel`), `ui/safetyView.ts` (`SafetyView`:
  `Presenter.safety`), `LevelRules.people()`, `Run.excl`/`inExcl`/`exclT`/`skips`/`checked`/`lifted`/`bkT`,
  `Session.expert`, `Cmd` `'checklist'` y acción `checklist` (J), `CameraRig.restrict`/`only`, `Settings.voz`,
  `stars()` cuenta `excl` y `skips` como golpes, `workerGeo` exportado de `decorView.ts`. Textos en `t.rigger`.
- Fase 24 A: `crane/axles.ts` (`axleLoad`), `levels/missions.ts` (`MISSION_LEVELS` en `ALL_LEVELS`, `BRIDGE_AXLE`),
  `Level.bridges`/`trucks`/`bays`/`crew`/`ballastZone`, `LevelRules.bridges()`/`trucks()`, `Run.tDone`/`late`,
  `ballastDelivered` en `game/commands.ts`, `Session.place` con `crew`, `crewCranes` en `levelUi.ts`.
- Fase 24 B: `levels/events.ts` (sin three.js: `LevelEvent`, `gustAt`, `active`, `gustWarnings`, `starting`,
  `capFactor`, constantes), `Level.events`, `LevelRules.events()`, `Session.capK` (los cortes de `controlUnit` usan
  la masa / capK), `Presenter.weather` (niebla, lluvia y rayos), viento `NaN` = anemómetro averiado en el reloj.
- Fase 25: `career/career.ts` (sin DOM: `Career`, `Offer`, `newCareer`, `rentOf`/`priceOf`/`maintenanceOf`,
  `payFor`, `offersFor`, `offerLevel` con `wearFaults`, `settle`/`finish`, `buy`/`sell`/`maintain`, `offerDoable`,
  guardado `gruas-carrera`, `exportCareer`/`importCareer`), `career/job.ts` (`contractJob` en `jobSources`,
  `careerLic`; lo importa `app.ts`), `career/careerUi.ts` (`showCareer`, `settleContract`, `settleHtml`),
  `SessionDef.career`, `Job.offer`/`note`, `Presenter.contract`/`showContract`. Textos en `t.career`.
- Fase 26: en `physics/world.ts`, `boomCol`/`jibCol` (colisionadores de la superestructura que solo chocan con
  cargas; `placeBoom`, `isBoom`; grupos `HOOK_GROUPS`/`BOOM_GROUPS`/`RIG_GROUPS`), `rigPlan` (ramales y balancín:
  `RigLeg`, `SPREAD_MIN`, `BEAM_DROP`), `makeRig`, `Physics.rig`/`beam`/`beamHalf`, `rigResting`, `isRig`,
  `tagLines` (`guide`, `GUIDE_RATE`, `GUIDE_K`). `CraneInput.guide`, acciones `tgl`/`tgr` (Z/U). `CrewState` lleva
  `boomCol`/`jibCol`/`boomAt` y `rig`/`rigJoints`/`beam`/`beamHalf`/`trBeam` (opcionales: partidas guardadas antes).
  `Rigging` dibuja `p.rig` (hasta `MAX_LEGS` = 6) y el balancín relativo a la carga interpolada. `levels/flip.ts`
  (`FLIP_LEVEL`, nivel 23, al final de `ALL_LEVELS`). `signals.ts`: `LUFF_MAX`, `boomClearCable`, `SignalIn.slack`.
- Fase 27: `levels/scenarios.ts` (`SCENARIO_LEVELS` = 24–26, detrás del 23 en `ALL_LEVELS`), `Level.windLimit`/
  `ridge`/`light`/`lamps`, `LevelRules.windLimit()` (`WIND_LIMIT_T`, `Run.wlT`), `Hills.ridge` y
  `terrainFor(D, libre, ridge)`, `render/daylight.ts` (`Daylight`: sol, hemisferio, cielo, niebla y focos;
  `MAX_LAMPS` = 3; `Presenter.daylight`, `CameraRig.setSunDir`), formas de carga en `rigging.ts` (`LOAD_GEO`:
  `wtower`, `hub`, `blade`), señalero hacia la zona libre más cercana, casos nuevos en `BENCH_CASES`.
- Fase 28: `share/codec.ts` (`pack`/`unpack`, `cached`, `CODE_PARAMS`, `codeOf`, `prepareShared`: la app descomprime
  antes de `sessionDef`, que es síncrona), `levels/custom.ts` (`sanitizeLevel`, `blankLevel`, `CUSTOM_MAX`, `ENVS`,
  `EDITOR_CRANES`; `customJob` en `jobSources`, `Job.kind` 'obra'), `editor/doc.ts` (sin DOM: `newDoc`, `addAt`,
  `hitTest`, `moveSel`, `removeSel`, `check`, `loadSaved`/`saveSite`, clave `gruas-editor`), `editor/editorUi.ts`
  (`showEditor`), `share/replay.ts` (`ReplayData`, `replayOf`, `replayDef`, `shareLink`), `SessionDef.editor`/
  `replay`, `Session.replaying`, `GameStep.cleanRun`/`onReplayEnd`, `App.startReplay`, `LevelUi.shareReplay`.
  Textos en `t.editor` y `t.replays`.
- Fase 29: `i18n/index.ts` (`lang`, `t` se elige al cargar: `?idioma=`, `gruas-idioma` o `navigator.language`;
  `pickLang`, `saveLang`, `useLang` para pruebas, `dtext` = texto de datos traducido, `num`/`nloc` = números con el
  formato del idioma), `i18n/en.ts` (tipo `Lang`), `i18n/data.en.ts` (`DATA_EN`: texto en español → inglés),
  `i18n/dataTexts.ts` (solo pruebas: junta los textos de los datos). Selector `#lang` en `Presenter`. `index.html`
  pone la pantalla de carga en inglés antes del JS. `t.career.fines` (las multas son claves en `settle`).
- Fase 30: `SessionDef.coop`/`Session.coop`, `StepInput.p2` (`PlayerInput`; la grabación lo guarda por tramos),
  `Controls.p2`, `GameStep.push2`, `runCommand(ses, cmd, u)`, `Input.coop`/`p2()`/`onP2` (segundo mando),
  `render/splitView.ts` (`SplitView`: cámara del jugador 2 y dibujo en dos mitades; `restore` al desmontar),
  `tandemSignal`/`TANDEM_TOL` en `game/signals.ts`, `Presenter.cycle2`/`coopRadio`, `Hud.coop`, textos en `t.coop`.
- Fase 32: `ui/touch.ts` (`TouchControls`: DOM y punteros; `stickValue`, `touchAxes` y `touchWanted` sin DOM;
  `?tactil=1/0`), `Input.setTouch`/`touchTap` (los ejes táctiles cuentan como un mando), `isMobile` y
  `loadSettings(…, mobile)` en `settings.ts`, clase `touch-on` en `#hud`. `public/` (manifiesto, `icon.svg`,
  `icon-192/512.png`), `offline.ts` en la raíz (plugin de Vite: escribe `dist/sw.js` al compilar) con el código en
  `src/ui/swSource.ts`; `main.ts` lo registra en producción. Textos en `t.touch`.
- Fase 33: `physics/tools.ts` (sin DOM: `ToolKind`, `TOOLS` con masas y medidas, `isTool`, `ToolState` en
  `Physics.tool` (encendido, lo recogido con juntas fijas, material de la almeja), `Works` en `Physics.works` (una por
  mundo: juntas del muro y su rotura, material, caja del camión, sitios de pilotes; `wallBlocks`, `pileSurface`,
  `MOUND_H`), `stepMagnet`, `grabOne`, `under`), `Physics.toggleTool`/`stepTool`/`settlePile`, grupos `G_GROUND`/
  `PILE_SINK_GROUPS`, `CrewState.tool` y `PhysSnap.works` (opcionales), acción `tool` (I) y `Cmd` `'tool'`,
  `levels/toolLevels.ts` (`TOOL_LEVELS` = 27–30 al final de `ALL_LEVELS`, `toolCrate`), `Level.wall`/`safety`/
  `material`/`dump`/`digTarget`/`spillMax`/`pileSpots`, `LevelZone.loose`, `zoneLoad` en `setup.ts`, `toolGoals` en
  `rules.ts`, en `rigging.ts` el muro instanciado, el montón y la carga del camión. Textos en `t.tools`.
- Fase 34: `physics/hard.ts` (sin three.js: `SloshDef`/`SloshState`/`sloshStep`/`sloshOffset`/`sloshOmega`,
  `SPILL_AT`, `BargeDef`/`bargePose`, `linkPipe`/`bendAngle`/`PIPE_K`, `boxMass`, `nearestPick`, `PICK_LEN`,
  `spreaderDrops`), en `Works` (`tools.ts`) `slosh`/`spills`/`barge`/`links`, `addSlosh`, `buildPipe`, `stepHard`
  (`Works.step(…, t)` con t = `stepNo`·dt), `ToolState.hang` y accesorio `spreader`. `Load.cog`/`picks`/`declared`/
  `group`/`dry`, `LoadExtra`, `Physics.groupExtra()`, carga `kind: 'barge'` (cinemática). `Level.hard`/`barge`,
  `LevelCrate.cog`/`picks`/`declared`/`liquid`/`group`, `game/hardRules.ts` (`hardRules`, `maxBend`, umbrales),
  `Run.cogT`/`cogW`/`ovT`/`ovW`/`spl`/`bendT`, `levels/hardLevels.ts` (`HARD_LEVELS` = 31–35 al final de
  `ALL_LEVELS`). En `rigging.ts`: argollas de los puntos, cables del balancín, barcaza sin etiqueta. Textos en `t.hard`.
- Fase 35: `levels/specialLevels.ts` (`SPECIAL_LEVELS` = 36–39), `game/climb.ts` (`boltStep`, `isBolted`,
  `climbAction`), `submerged`/`waterStep`/`CLIMB_V`/`SLIDE_T` en `hard.ts`, `Works.water`/`climb` (con `slide`),
  `Level.bolt`/`climb`, `LevelCrate.seq`/`fixed`/`top`/`rail`/`y`, `stand: 'z'` (con signo: las ruedas abajo),
  `SoftZone.y` (superficie del agua), evento `land` con `kind`, textos en `t.climb`.
- Fase 37: `levels/winterLevels.ts` (`WINTER_LEVELS` = 40), `Level.snow`/`ice`, `DriveCtx.grip` y `gripK` en
  `drive.ts`, `Snow` en `particles.ts` (`Effects.setSnow`), `ui/radio.ts` (`radioSong` sin Web Audio, `RadioPlayer`),
  `Sound.radio(on, vol, cabina)`, `Settings.radio`/`radioVol`, `ui/photo.ts` (`PhotoMode`, `photoName`;
  `Presenter.photo`, `onPhotoPause` lo pone la app: pausa `foto` del bucle y de las teclas), `CameraRig.photo`,
  acción `photo` (9; `Input.onPhoto`/`onPhotoShot`, valen con el bloqueo `foto`), textos en `t.photo`.
- Fase 38: `career/story.ts` (`CHAPTERS`: nivel por su nombre y grúa; `loadStory`/`markStory`, clave
  `gruas-historia`; `chapterOpen`), `career/storyUi.ts` (`storyJob` en `jobSources` con `?capitulo=k`, `Job.kind`
  'historia' y `Job.chapter`; `storyMenu` en el menú detrás de la escuela; `dialogue`), `Presenter.storyEnd`, textos y
  guion en `t.story` (los dos idiomas). En la historia no hacen falta licencias (`LevelUi.lic`).
- Fase 44: `levels/play/operator.ts` (solo pruebas: `Operator`, guiones como generadores de `Press`; `go` lleva la
  punta con velocidad pedida y amortigua el péndulo (`steer`: kp·error + 1,4·ω·(carga − punta), sin amortiguar si lo
  que cuelga está apoyado), `hookOn`, `lift`, `place` (carga descentrada: estima el desplazamiento con la carga
  quieta), `carry`, `setup`, `boomTo`, `driveTo`, `yawAt` para las cuerdas guía), `levels/play/report.ts`
  (`playLevel`: tiempo, estrellas y registro en la salida). `wallDown`/`WALL_DOWN` en `game/rules.ts`,
  `Works.collapse` (banco), `BenchCase.prep`.
- `src/ui/input.ts`, `hud.ts`: teclas, HUD y cartel de vuelco. En desarrollo, `window.__gruas` (S, C, phys, ctx, dyn, pose,
  cut…, de la grúa que se maneja; `units`, todas) y `__gruas.advance(s)`, que avanza la simulación sin `requestAnimationFrame` (el panel oculto del navegador no
  dibuja cuadros; así se puede probar desde la consola).

### Convenciones
- Unidades: m, t, rad, s. Masas en Rapier en **toneladas**; gravedad 9,81.
- Ejes: y arriba; chasis a lo largo de **+x (frente)**; **−z = izquierda**. Rumbo `h` y dirección `steer` positivos =
  izquierda (antihorario visto desde arriba), avance = (cos h, 0, −sin h); la referencia usa el signo contrario en planta. `slew` positivo = antihorario visto desde arriba
  (A). Pluma en el plano x-y de la superestructura; `headPos` = fórmula de `reach()` de la referencia.
- Física con paso fijo de 1/60 s (máximo 4 pasos por cuadro); render a la frecuencia de la pantalla.
- Cotas no tomadas de la referencia (cabinas, ancho de llanta, nº de tramos, cilindro de elevación) están marcadas
  en el código como "aproximación visual".

### Decisiones
- **Grúa no dinámica en Rapier mientras está de pie**: chasis, superestructura y cabeza (sin colisionador, ancla del cable)
  son cinemáticos y siguen `carrierPose` (elevación por estabilizadores e inclinación `phi`). La estabilidad la decide
  el modelo analítico. Al pasar `phi` de 0,06 rad, `tipOver()` los cambia por **un** cuerpo dinámico (masa y CDG de
  `craneMasses`, alturas aproximadas; inercia diagonal) con la pose y la velocidad de giro del modelo. Su base es el
  rectángulo de apoyo (zapatas o base de neumáticos) para que pivote en la misma arista que el modelo.
- **Vuelco como la referencia**: `phi` crece con u > 1 y **se recupera** si baja (un tirón corto no vuelca); con
  `phi > 0,002` solo se permite subir pluma y recoger. Damping de `phiV` ajustado a 60 Hz (la referencia va a 120 Hz).
  El cartel sale 2,5 s después para ver la caída. Con los cortes del LMI volcar es difícil (como en la referencia):
  hace falta un balanceo o tirón fuerte, o puentear el LMI (P).
- **Cortes del LMI** con el LMI **estático** (`mEval`, carga solo si cuelga) como la referencia; el LMI **dinámico**
  (tensión real) se muestra y mueve `phi`. Con la carga apoyada solo cuenta el gancho, así que se puede bajar la pluma
  y arrastrar la carga (igual que la referencia).
- **Tensión del cable**: la API JS de Rapier no da fuerzas de juntas. Se mide F = Σ m·(a − g) de gancho + carga colgada,
  con la aceleración sacada de las **posiciones** (Rapier corrige el límite del rope moviendo el cuerpo sin cambiar su
  velocidad: con `linvel()` un izado no se notaba). Filtro de 0,1 s. En reposo da exactamente gancho + carga.
- **Amortiguador gancho–carga** (`dampSling`): impulsos iguales y opuestos según la velocidad relativa horizontal. Apaga el
  modo rápido del doble péndulo (gancho liviano oscilando ~0,6 s contra la carga, ±27 % de tensión) sin frenar el
  balanceo grande, porque conserva el momento.
- **Cable** = `JointData.rope` cabeza→gancho; el largo se cambia con `rawSet.jointSetLimits(LinX)` porque la API JS no
  expone `setMaxDistance` (verificado: el largo se respeta). Revisar si se actualiza Rapier.
- **Multibody descartado** (fase 2): la API JS no deja cambiar límites ni motores de un multibody joint, y el cable cambia
  de largo cada cuadro. En su lugar `numSolverIterations = 8` y **`numInternalPgsIterations = 16`**: medido, el cable se
  estiraba metros al izar (1,7 m con 2 t, 7 m con 60 t) y con 16 queda ≤ 6 cm incluso con 200 t bajo un gancho de 0,4 t;
  < 0,02 ms por paso. Al levantar la caja del suelo, con 1 iteración el cable se estiraba 0,8 m y con 16, 0.
- **Eslinga** = rope de 0,5 m del fondo del gancho al centro de la cara superior de la carga (un punto en física;
  4 ramales solo visuales). Soltar exige carga apoyada (contacto + v < 0,3 m/s), como en la referencia.
- **Pruebas contra la referencia**: `loadReference()` en `reference.ts` ejecuta el código original; `stability.test.ts`
  compara en una malla de largo/ángulo/giro/masa con tolerancia 1e-6 (AT 60 out/tire/move, AT 500-8 con/sin Y-guy y
  lastre, LR 3000 con varios radios de superlift, SK 60 torre, AT 650-8 con plumín, resto). Ampliar el `return` del
  arnés si una fase necesita más funciones de la referencia (por ejemplo `guard`, niveles).
- **Estado de montaje fuera de los datos**: la referencia mutaba `T.mCw`, `T.yOn`, `T.jib`, `T.jibRel`, `T.superlift.r`.
  Aquí va en `CraneConfig` (parámetro `C`), así `CRANES` no se modifica nunca. Lastre montado: `C.mCw = cwBase + ballast.m·avance`.
- **Signo lateral**: la referencia usa y = +sin(slew) en el marco del chasis y nosotros −z = izquierda; el apoyo es
  simétrico, así que no cambia resultados. Si algún día hay apoyos asimétricos, revisarlo.
- **LMI**: masa evaluada = gancho + carga solo si cuelga (`mEval` de la referencia). La capacidad mostrada incluye el
  gancho, como en la referencia. Con poca carga y pluma empinada el LMI puede bajar al bajar la pluma: es el vuelco
  hacia atrás (contrapeso), también en la referencia.
- **AT 60 por delante**: en los datos de la referencia la viga delantera (`out.xf = 1,6`) está detrás del eje delantero
  (`tire.xf = 3,4`), así que con la pluma hacia delante la capacidad con estabilizadores es **menor** que sobre neumáticos.
  No se cambió (dato de la referencia); preguntado a Jesús al cerrar la fase 2.
- **Tecla O bloqueada con `phi > 0`** (no está en la referencia): cambiar el apoyo a mitad del vuelco cambiaría la arista.
- **Conducción cinemática, no el vehicle controller de Rapier** (fase 3): reproduce la referencia (y se prueba contra sus
  fórmulas), y la grúa de pie ya es cinemática con la estabilidad analítica; un chasis dinámico de decenas de toneladas sobre
  raycasts temblaría y volcaría por su cuenta. Los choques se comprueban **antes** de mover (caja del chasis desde 0,35 m de
  altura libre contra obstáculos y cargas sueltas, sin gancho ni carga enganchada): el chasis cinemático empujaría todo.
  La posición avanza en el origen del marco del chasis, como la referencia. El volante vuelve solo al centro (referencia).
- **Marcos tras la conducción**: `gp` (mundo) se pasa al marco del chasis con `worldToCarrier` antes de `dynamicStability`;
  la arista de `edgeAxis` se pasa al mundo con `carrierFrame` antes de `tipOver`.
- **Suspensión** (aproximación visual, no está en la referencia): cabeceo 0,006 rad por m/s² y balanceo 0,009 rad por m/s²
  lateral, resorte ω = 5, ζ = 0,6, tope 1°. Va **en la pose** (también en física) para que el cable salga de la cabeza; las
  ruedas van en un grupo que deshace la suspensión.
- **Chasis de la AT 60 más ancho** (pedido por Jesús): `bodyHalf(T)` = 1,7 m (3,4 m) en vez de `half` = 1,38 de la
  referencia, solo para el dibujo y los choques; `CRANES` no cambia y la estabilidad sigue con `tire`/`out` (ojo: las ruedas quedan más afuera que `tire.hw` = 1,25). Cabina del
  conductor a todo el ancho (el largo y la altura siguen la fórmula de la referencia: el techo queda bajo la pluma tumbada)
  y cabina del operador de 2,5 × 0,9 × 1,85 m y llantas de 0,7 m (aproximación visual).
- **Modelos (fase 4)**: cada grupo rígido (chasis, cabina, superestructura, tramo base, cada tramo interior, cabeza) es
  **una malla por material** (geometrías fusionadas); llantas (neumático, llanta, buje) y estabilizadores con InstancedMesh.
  Las cotas viven en `layout.ts` para poder probarlas. La AT 60 conserva chasis ancho y cabina a todo el ancho; las demás
  usan `half` y la cabina de media anchura de la referencia. La RT 90 no tiene cabina de conductor (referencia): la vista
  de cabina usa la del operador y gira con la superestructura.
- **Ajustes a la referencia para que nada se atraviese** (aproximación visual, la estabilidad no cambia): cola del tramo
  base acortada (√((pivH − corona − 5 cm)² − (alto/2)²), 0,2–1 m) y **ranura en la placa base** bajo el pie; frente del
  contrapeso recortado si la pluma alta lo tocaría (City 25, AT 60); cabrestante **encima** del contrapeso (la referencia lo
  metía dentro); cabina del operador a la izquierda por fuera de los soportes del pie (la referencia la ponía a la derecha);
  equipo de cubierta y apoyo de pluma bajo la pluma tumbada y fuera del radio de cola; sin rotativo en la cabina del
  conductor; escape del chasis horizontal; poleas de la cabeza ≤ 0,45·alto + 3 cm; bastidor y cofres más estrechos si no
  caben entre llantas; cajones de estabilizadores recortados para no tocar los guardabarros.
- **Tramos telescópicos** (aproximación visual): la referencia dibuja 3 tramos de `min − 1,2` m; con plumas largas
  quedaban huecos entre tramos al extenderla (AT 220 a 64 m: casi 4 m). `teleN(T)` = los tramos necesarios para que
  cada uno siga ≥ 1,5 m dentro del anterior: City 25, AT 60 y RT 90 4; AT 220 5; AT 300-6 y AT 450-8 6; AT 500-8 y
  AT 650-8 3. El último tramo queda siempre al 61 % del grosor del base. AT 220 libre: 79 → 86 draw calls.
- **Cilindro de elevación**: posiciones de la referencia (base en `front − 0,9`, al 45 % del tramo base). Con la pluma casi
  tumbada queda metido bajo la pluma (no hay altura entre placa y pluma con los `pivH` de la referencia). Aceptado.
- **Gancho**: colisionador de Rapier escalado en ancho/fondo con `hookScale` (0,55·hb × 0,21·hb); el alto sigue fijo (±0,5 m).
- **Luz con sombras**: se recentra a saltos cada 15 m de recorrido (no cada cuadro) para que las sombras no tiemblen.
- **Montajes (fase 5)**: como la referencia, la masa del lastre crece de forma continua (`mCw = cwBase + m·cw`) y el Y-guy solo
  cuenta tensado al 100 %. **Bloqueo** (pedido en FASES, no está en la referencia para lastre/Y-guy): mientras `cw ≠ cwT` o
  `yg ≠ ygT` se anulan giro, pluma, telescopio y cable. Conducir ya está bloqueado (estabilizadores fuera, y O no los recoge
  con lastre o Y-guy). Medido: el lastre completo no provoca vuelco hacia atrás (LMI ≤ 42 % sin carga en todo el recorrido).
- **Lastre en el dibujo** (aproximación visual): `cwDims(cw)` de la referencia, pero las placas van **detrás** del contrapeso
  base y del cabrestante (las de la referencia, de todo el largo, lo atravesarían); 1 placa nueva cada 25 %. AT 450-8 (y
  AT 650-8, `cwStyle: 'stack'`): torre que crece 4,4 m en placas de 0,42 m. La referencia las dibuja **redondas**; aquí son
  **rectangulares** (pedido de Jesús), con la misma planta (`cwLen` × `cwLen`). El cabrestante va **delante** de la torre. `tailR` se
  calcula con el lastre completo. La AT 500-8 llega a 8,24 m de ancho de lastre (`cwWide` = 4,12 es media anchura en la
  referencia); se dejó así.
- **Orugas (fase 6)**: `track` es a la vez el apoyo y la caja de choques (las orugas no tienen suspensión ni dirección, como
  la referencia). Celosía de la pluma: 2 InstancedMesh (cordones y diagonales) colocados **una vez** en el grupo de la pluma
  (largo fijo). Tejas: 1 InstancedMesh que se recoloca solo si cambia `trackL`/`trackR`; arriba avanzan con la marcha.
  **Ajustes a la referencia** (aproximación visual): pie de pluma que se estrecha hacia el bulón y ranura en la plataforma
  (la caja de la referencia se hundía en ella); cuerpo trasero solo hasta el cabrestante y capó a la derecha (el de la
  referencia lo atravesaba la pluma); cabrestante apoyado sobre la plataforma; cabina del operador a la izquierda.
- **Terreno blando**: solo las reglas de la referencia (no calcula presión al suelo, y no se inventó): nadie entra al agua;
  ruedas no entran al barro salvo `offroad` (RT 90); orugas sí; zapatas no en barro ni agua (margen 0,6 m). Zonas de prueba
  `TEST_SOFT` en `site.ts` detrás de la grúa hasta que lleguen los niveles.
- **LR 3000 (fase 6B)**: derrick fijo a 75° como la referencia (no cambia con el radio del superlift); celosía de 3,2 a 1,6 m
  colocada una vez; tirantes (2 a la cabeza, 1 al contrapeso, 4 a la bandeja) en **un** InstancedMesh que se recoloca cada
  cuadro. Bandeja en el suelo (referencia), grupo hijo de la superestructura en x = −slR, y colisionador en `supBody`.
  **Ajustes** (aproximación visual): los tirantes de la bandeja se atan en su mitad trasera, no en las esquinas (con 15 m
  delante atravesarían el contrapeso); soportes del pie del derrick sobre el cuerpo trasero.
- **Bandeja contra las orugas** (no está en la referencia): con `rMin` = 15 m y 7 × 10 m, entre 15 y 15,8 m de radio la bandeja
  pisa la esquina de las orugas al girar unos 14–55°; se bloquea el giro/radio ("tocaría las orugas"). Por encima de 15,8 m, nunca.
- **Choques de la bandeja**: obstáculos y cargas sueltas de más de 0,2 m (consulta de Rapier con margen 0,2 como `boomHit`);
  también al conducir (la referencia solo miraba el chasis).
- **Cable con cargas pesadas** (fase 6B): con 800 t el cable no se estira (< 6 cm), pero la cadena cabeza–gancho–carga quedaba
  rebotando después del despegue y la tensión medida iba de 200 a 2.000 t al izar. Arreglo: (1) `dampRope`, amortiguamiento
  interno del cable **a lo largo del cable** (quita el 30 % por paso de la velocidad radial que no es la del cabrestante ni la
  de la cabeza; no frena el péndulo); (2) aceleración por segunda diferencia de paso 0,1 s (6 pasos), no de un paso; (3) cable
  "flojo" solo si queda 0,25 m más corto (con 2 cm se perdían pasos al izar); (4) filtro de la tensión de 0,3 s (antes 0,1).
  Resultado: ±15 % al izar 800 t a velocidad plena; en reposo exacto. Las pruebas de tirones de las fases 2–3 siguen pasando.
- **Cable**: largo máximo = max(70 m, altura de la cabeza + 3) como la referencia (punta + 3). Las orugas empiezan con el gancho a
  ~5 m del suelo (referencia: punta − 4); las de ruedas conservan los 4 m de cable de la fase 0.
- **Cámara y sombras por grúa**: `CameraRig(…, size, shadowHalf)`. Encuadre de sombras = max(45, pie + pluma·cos(ángulo mínimo)
  + 6, radio superlift + 9): LR 3000 ±85 m, LR 300 ±51 m, de ruedas hasta ~±60 m (antes ±45 fijo); el sol se aleja en
  proporción y `far` crece. Orugas: `size` = max(1,4; pluma / 36) → LR 3000 ≈ 3 (vista inicial, niebla y `maxDistance`).
- **Colisionador de la superestructura de las orugas**: toda la plataforma (del contrapeso al frente, ancho completo y alto del
  contrapeso), con las cotas de `crawlerLayout`. En el vuelco, alturas de contrapeso y derrick con esas cotas.
- **Y-guy** (`yGuyModel` de la referencia, marco de la pluma): el cable delantero se ata en lo alto de la cabeza (`Lb + 0,1`), no
  1,1 m detrás como la referencia (con la pluma recogida quedaba dentro del tramo base). Sin masa en la estabilidad (referencia).

- **Contrapeso de dos torres (fase 7)**: solo dibujo, dentro de la planta de `cwDims` (la masa no cambia). Hueco central
  = 28 % de la media anchura (0,35–0,6 m); chaflán = 30 % del largo × 40 % del ancho de la torre. Placas instanciadas con una
  geometría unitaria achaflanada (la torre izquierda se gira 180° en x, no se refleja). Las 2 placas de arriba del lastre
  completo en el color de la grúa (lastre básico arriba, como la imagen). `stack` (AT 450-8, AT 650-8): pieza base de 0,4 m +
  placas de 0,42 m; `slab` (AT 300-6, AT 500-8): las torres crecen en largo, ancho y alto detrás del contrapeso base, que
  sigue llevando el cabrestante. `tailR` usa el contorno achaflanado.
- **Choque del contrapeso** (no está en la referencia): las torres (cajas sin chaflán + 0,1 m) contra obstáculos y cargas
  sueltas al girar (`slewBlocked`) y al pulsar B con el lastre completo. No al conducir (con lastre no se conduce).
- **Plumín (fase 7)**: lógica de la referencia (`toggleMount`, avance `jg` en `jibDef.t`, `jibRel` al terminar para dejar la
  punta a 0,7 m, T/G a `spd` con guard, `structCap` ≤ `jib.cap`). Disponible siempre con la AT 650-8 (en la referencia solo en
  el nivel "Sobre la nave"); M en otra grúa avisa. **Añadido**: hace falta sitio en el suelo para armarlo (caja de 42 × 1,8 m
  delante de la cabeza); choque del plumín con el suelo (eje a ≥ 0,5 m) además de obstáculos y cargas (8 cajas de 1,5 m).
  Al montarlo el cable pasa a la punta y el gancho se coloca junto a ella en el suelo con 3 m de cable; al desmontar vuelve a
  la cabeza con 4 m. El plumín empieza en la cabeza (la referencia lo dibuja 0,3 m más adelante) para que dibujo y física
  coincidan. Sin colisionador en Rapier (la carga lo atraviesa, como la pluma).

- **Grúa torre (fase 8)**: geometría, montaje, mandos y capacidad como la referencia (`towerGeom`, `toggleMount`, `guard`,
  `structCap`). El cable cuelga de la punta de la torre (+1 m) mientras no está montada y del carro después; arranca con
  1,5 m de cable y al terminar el montaje queda en ≤ 4 m. **Ajustes de dibujo** (aproximación visual, la física usa
  `towerGeom` tal cual): torre articulada en su cordón inferior (la celosía queda arriba tumbada, detrás de pie); pluma
  plegada del otro lado del eje (debajo de la torre tumbada), así no cruza la torre al desplegarse; con la torre tumbada
  todo se dibuja 0,85 m más alto (se anula al levantarla) y la cabina del conductor baja a `dHi + 0,6`; **contrapluma
  plegada sobre la torre** (en la referencia salía 9 m hacia delante) y articulada 2 m detrás de la punta; tramo interior
  de la torre justo encima del exterior al montarla (con H = 2·H0 no pueden solaparse); la cúspide sale con la pluma.
- **Largo de la pluma al desplegarse (`jlVis`)**: con el de la referencia la punta bajaba a 1 m del suelo y atravesaba la
  cubierta del camión; se alarga cuadrático desde el 25 % del despliegue (punta siempre a más de 4 m). Solo dibujo y choques.
- **Choques de la torre** (`towerHits`): torre desde 3 m, pluma y contrapluma (esta no está en la referencia) contra obstáculos y
  cargas sueltas; montada se deshace el paso (como el plumín), montando se detiene el avance. Plegada sobresale 6 m por delante
  del camión: cuenta en `carrierBlocked` ("La torre plegada toca un obstáculo"; no está en la referencia).
- **Vuelco de la SK 60**: CDG de la torre a media altura, contrapeso y pluma arriba (alturas de `towerGeom`); el cuerpo lleva
  cajas de torre y pluma. Con 2 t a 60 m la estabilidad queda en ~53 %: manda el límite estructural (como la referencia).

- **Contrapesos en placas (fase 8B)**: solo dibujo dentro de la planta de `cwDims` (masa y estabilidad sin cambios). Placas de
  ~0,42 m (`round(alto / 0,42)`), las 2 de arriba del color de la grúa. Dos torres solo si el contrapeso mide ≥ 2,5 m de largo
  (AT 220); las cortas son un bloque de dos mitades que se tocan (`zi` = 0), con el chaflán en las dos esquinas traseras. El
  base de las grúas con lastre de placas va en placas **rectas** (las torres de lastre lo tapan por detrás). Orugas: bastidor
  de todo el alto en el hueco porque ahí se atan los tirantes del caballete y del derrick. Bandeja: amarres de los tirantes
  movidos hacia dentro (`w/2 − 2`) para quedar fuera del chaflán. SK 60: 3 placas en dos mitades, chaflán en el extremo de la
  contrapluma, la del extremo del color de la grúa. Todo instanciado (`PlateMeshes`): no añade draw calls a la AT 650-8.
  `tailR` usa el contorno achaflanado (ruedas sin lastre y orugas).
- **Choque del contrapeso al girar en todas las grúas** (fase 8B; antes solo con lastre): `towerBox` sale de `cwPieces` (ruedas)
  o de `cwBlock` (orugas, calculado una vez); `slewBlocked` en todas salvo la SK 60 (su contrapeso va arriba).

- **Remodelado (fase 8B parte 2)**, aproximación visual guiada por `referencia/imagenes/`: el chasis va gris (como las fotos;
  solo cabina, capó y superestructura en el color de la grúa); llantas grises salvo la RT (la AT 500-8 y las de 6 y 8 ejes
  las tenían amarillas en la referencia). La cabina del operador usa `cabin` = color de la grúa al 94 % (antes naranja fijo;
  la RT y las orugas ocultan su cabina buscando ese material). La sección achaflanada cabe en la caja de la pluma (las
  pruebas de choques siguen con la caja). Las chapas de la cabeza no bajan del fondo de la pluma. La escalerilla del capó
  cuenta en `tailR`. **Sin materiales nuevos por grupo** (franjas blancas en `chrome`, barandillas en `dark`): la AT 650-8
  queda en 145 draw calls. El motón amarrado al parachoques se hizo después como acción
  del jugador (ver "Amarre del gancho"); no cambia el estado inicial.

- **LR 3000 / LR 300, equipos y remolque** (aproximación visual): en la LR 3000 los equipos van a los lados fuera del ancho
  del derrick (|z| ≥ 2,5) y los cabrestantes en el centro detrás de su pie; en la LR 300, detrás de las patas del caballete
  (bajo su tirante) y el cabrestante de la pluma entre el caballete y el principal; todo bajo el alto del contrapeso, así que el colisionador de la
  superestructura ya los cubre. El remolque cabe en la caja de la bandeja (7 × 10 × 3 m, la de la referencia y la de los
  choques): ruedas de 0,6 m con el eje a lo largo de x (ruedan en z, hacia donde avanza la bandeja al girar; al cambiar el
  radio con K/L patinan), bastidor de 1,3 a 1,55 m y 4 placas encima (antes 6 desde 0,5 m). No dirigen ni se mueven solas.

- **Niveles (fase 9)**: datos sin tocar (prueba contra el HTML). La planta de la referencia (84 × 56 m, z hacia abajo) cae igual
  en nuestro mundo visto desde arriba: coordenadas sin conversión, rumbo con el signo cambiado (todos empiezan en 0). Los
  límites de la obra son 0…84 × 0…56 (margen 0,3 m del chasis, como la referencia). Cambiar de nivel o de grúa ya **no recarga
  la página** (fase 14B: se desmonta la partida y se monta la nueva); Repetir vuelve a la ficha. Tras el vuelco, en un nivel sale el
  cartel de nivel fallido.
- **Cargas sin giro vertical** (`enabledRotations(true, false, true)`, todas las cargas): como la referencia, la carga no gira
  sobre sí misma (como guiada con cuerdas). Sin esto, colgada de un punto, la viga de 22 m del nivel 4 (< 1 m de margen) no se
  podría alinear. Sí se inclina.
- **Victoria**: cada 0,25 s, sin nada enganchado, cada carga suelta y quieta (< 5 cm/s) con su envolvente en planta dentro de
  una zona (± 1 cm), su fondo a la altura de la zona (± 0,1 m; la referencia, 6 cm con alturas exactas) e inclinada < 5°. Una
  zona admite varias cargas (palés, contenedores), como la referencia.
- **Reglas de la parte B**: viento `WINDK·v²·área` (t·m/s²) como fuerza de Rapier sobre la carga enganchada (área = lado mayor ×
  alto × 0,75) o, sin carga, sobre el gancho (0,4 m²). `Physics.events` registra cuándo la carga enganchada **empieza** a tocar
  algo (`land`, con la velocidad de bajada del paso anterior; < 0,15 m/s no cuenta) o a tocar algo de costado (`strike`,
  normal de contacto casi horizontal, cuenta si iba a > 0,25 m/s); `main` lo vacía cada paso. Golpes con espera de 1 s como
  la referencia. Líneas: pie de pluma (`boomFoot`) → cabeza → punta → gancho, y la carga como segmento vertical con su
  radio en planta. La franja roja es un cilindro translúcido de radio `clear`.
- **Plumín sin límite de obra** (fase 9): `jibGroundBlocked` ya no mira el borde de la obra, solo obstáculos. El consejo del
  nivel 11 lo arma "al oeste", y desde x = 14 eso queda fuera de la parcela de 84 m (la referencia no comprobaba sitio).
- **Textos 2D**: tres frases de las fichas hablaban de la planta y la vista lateral; `TEXT_3D` en `levelUi.ts` las muestra
  adaptadas (una prueba comprueba que siguen existiendo en `LEVELS`).
- **Plumín** solo en el nivel 11 (`jib: true`, `jibAvail` de la referencia) y en la prueba libre. **X** y **P** solo en la prueba
  libre. Récords: mejores estrellas y mejor tiempo por nivel (clave `gruas-records`).

- **Tándem: reparto de la carga** (fase 10). Rapier no da la fuerza de las juntas: se resuelve la dinámica de la carga
  (m·a, I·α + ω×Iω medidas por posiciones, como la tensión) con las direcciones de las eslingas y las fuerzas normales
  de los contactos (`contactImpulse`); incógnitas: la tensión de cada eslinga y el rozamiento en el centro de los
  contactos; mínimos cuadrados con T ≥ 0 y eslinga floja (5 cm más corta que su largo) = 0. Sin el momento vertical
  (la carga no gira alrededor de la vertical). Cada grúa: tensión del cable = gancho + su eslinga; su "parte" = la fuerza
  de la eslinga proyectada en su cable. El LMI estático de los cortes usa esa parte medida (siempre cuenta, aunque la
  carga se apoye). Cargas sin orejetas: como antes. El contacto gancho–carga entra en la ecuación del gancho (parte B:
  sin él, el gancho de cola apoyado sobre la columna inclinada sumaba cientos de t a su cable y fallaba por sobrecarga);
  la "parte" de cada grúa = tensión del cable − gancho. La orejeta de cabeza sobresale 1,5 m para que el gancho de la
  LR 3000 cuelgue libre.
- **Eslinga a una orejeta**: se engancha con el fondo del gancho a menos de 1,8 m de una orejeta libre; su largo es la
  distancia en ese momento (≥ 0,5 m). Cada orejeta, una grúa; una carga sin orejetas, una sola grúa. Una grúa puede soltar
  mientras otra sostiene la carga. Amortiguadores (`dampRope`, `dampSling`) en la orejeta, con la masa efectiva en ese punto.
- **Doble bloqueo** (fase 10, para todas las grúas): después de cada paso, el gancho no sube más alto que `TWO_BLOCK`
  (1 m) bajo la cabeza (se baja y pierde la velocidad hacia arriba), salvo con la punta casi en el suelo (plumín recién
  montado). Sin esto el gancho de la grúa de cola subía a través de la pluma. Se descartó una distancia mínima en el cable
  (el gancho rodeaba la esfera, y puesta siempre el paso de física tardaba el doble). Aviso en el HUD.
- **Gancho sin giro propio** (fase 10, todas las grúas; pedido de Jesús, "el gancho se pone wiggly" al izar): `lockRotations`.
  Entre el cable y una carga de cientos de t, el gancho liviano giraba solo hasta 12 rad/s (error del solucionador) y la
  tensión saltaba. Efecto secundario: el balanceo del péndulo se amortigua algo menos (prueba del plumín: 0,6 m en vez de 0,5).
- **Cargas con orejetas giran libres sobre la vertical** (fase 10; las demás siguen bloqueadas como en la fase 9). Con el giro
  bloqueado, mover un gancho de costado arrastraba la columna entera (Jesús: "solo se movía de forma vertical"). El
  solucionador del reparto usa entonces también el momento vertical.
- **Cámara libre del tándem** (pedido de Jesús): cuarto modo de V solo con dos grúas (`CameraRig.enableFree`). Entra
  con una vista amplia centrada entre las grúas y después solo la mueve el ratón: no sigue a nadie y Tab no la mueve.
  La orbital sigue saltando a la grúa activa con Tab, como antes.
- **Amarre del gancho al frente** (pedido de Jesús; no está en la referencia), `crane/tiedown.ts`: en las 8 grúas de ruedas,
  Espacio sin carga al alcance amarra el gancho al gancho de remolque delantero si su fondo está a ≤ 4 m en planta y entre
  −1 y +1,5 m de alto (la RT 90 tiene la cabeza 3,4 m por delante del frente). Amarrado, el gancho es **cinemático** y sigue
  la pose del chasis (girado 90°, lado estrecho hacia el camión); `S.cable` = distancia cabeza–gancho cada paso; tensión =
  gancho; sin doble bloqueo. Se bloquean giro, pluma, telescopio, cable y plumín (conducir no); M avisa. Se suelta con
  Espacio, al reiniciar y al volcar. Eslinga dibujada con los 4 ramales de la carga. Pruebas en `crane/tiedown.test.ts`
  (las 8 grúas: conducir 8 s con curvas mueve el gancho < 0,15 m respecto del chasis; sin amarrar, > 0,3 m).
- **Prueba libre del tándem**: sin obstáculos de prueba; las dos grúas empiezan montadas (estabilizadores, lastre, Y-guy) con
  los ganchos junto a sus orejetas; sin plumín. Columna 40 × 5 × 5 m y 400 t (aprobada por Jesús: la del nivel 13 pesa
  1.200 t y la AT 500-8 no llevaría su mitad). Reiniciar vuelve a colocar las dos.
- **Nivel de tándem (parte B)**, datos aprobados por Jesús (columna, 6°, 10°, 120 × 80 m); lo demás es aproximación del
  juego: columna con la cabeza al oeste y el pie junto a la LR 3000 (al ponerla de pie el radio baja de 72 a ~32 m y la
  cimentación queda a 30 m); transportador sin cabina (la cabina chocaba con el gancho de cabeza); la AT 500-8 con 30 m
  de pluma a 67° (con 16 m su cable medía 6,7 m y el límite de 6° obligaba a cambiar de grúa cada segundo; los
  estabilizadores quedan a 2 m del transportador). Tiro lateral solo si esa grúa lleva > 5 t. El doble bloqueo es fallo
  (pasa si la principal sigue subiendo la columna con la cola enganchada: hay que soltarla cuando ya no lleva carga).

- **Draw calls (fase 11)**: `Parts.build` fusiona los colores lisos de un grupo en **una** malla con colores por vértice
  (`VC_MAT`, Lambert compartido; el color de la paleta en espacio lineal). Cabina, cristal y luces conservan su malla
  (la RT y las orugas ocultan la cabina buscando `pal.cabin`/`pal.glass`; las luces son emisivas). Las mallas de color
  **no proyectan**: cada grupo añade una malla solo de sombra (solo posición, sin cristal) en la capa `SHADOW_LAYER` = 1,
  que la cámara principal no ve y la de sombras sí (`sun.shadow.camera.layers.enable(1)`: three 0.187 usa las capas de
  la cámara de sombras si tienen algo más que la 0). Va al final de la lista que devuelve `build` (se oculta con el resto).
  Si se actualiza three, comprobar que `WebGLShadowMap` sigue mirando `shadow.camera.layers`.
- **Calidad**: alto = lo de antes (2048, antialias, escala hasta 1,5); medio = sombras 1024 y escala 1; bajo = sin
  sombras ni antialias y escala 0,75. Por defecto alto. Cambiarla recarga la página (el antialias es del contexto WebGL).
- **Sonido**: todo sintetizado (sin archivos, sin derechos). Motor siempre al ralentí mientras se juega; sube con la marcha
  y los mandos (también montajes en marcha). Alarma del LMI desde el 90 % (como el ámbar del HUD), rápida con corte; la
  del LMI tapa la de la línea eléctrica. Silencio en pausa y con la grúa volcada.
- **Mando**: la tecla manda; sin tecla, el valor del mando (proporcional: `ramp` ya admite mandos parciales). Zona
  muerta 0,15 reescalada. **Táctil no** (decidido con Jesús: en la laptop no hace falta).

- **Bus de eventos (fase 14)**: síncrono, en orden de suscripción. Las reglas no tocan el HUD ni el sonido: emiten
  `say` y `end`; el `Presenter` pone el nombre de la grúa delante de los mensajes de la que no se maneja (tándem) y
  hace los carteles; el sonido escucha `land`/`strike` con los mismos umbrales que las reglas. El `run` del turno vive
  en la `Session` (lo escriben reglas y `afterUnit`, lo leen HUD y sonido). `GameStep` vacía `phys.events` de cada
  grúa cada paso y los emite (antes se vaciaban en `levelRules` o a mano).
- **Pausa automática (fase 14)**: motivos `pestaña` (visibilitychange), `foco` (blur; se quita con focus o un clic) y
  `gráfica` (webglcontextlost/restored). En pausa: no hay pasos de física, se sigue dibujando, las teclas se sueltan y
  se ignoran (`Input.block`), el sonido se calla; al quitar el último motivo se tira el tiempo acumulado. Aviso solo
  con el turno en marcha (en el menú y la ficha no corre nada), salvo el de la gráfica. No hay pausa si la página
  carga ya sin foco (solo con el evento blur): así el panel de la app sigue igual que antes.
- **Contexto WebGL**: three.js ya hace `preventDefault` y vuelve a subir todo al recuperarlo; comprobado con
  `WEBGL_lose_context` (nivel 1: vuelve a dibujar, 69 draw calls, sin errores de GL). Si no vuelve en 6 s, botón Recargar.

- **Rapier con el `.wasm` aparte (fase 14B)**: en el navegador `vite.config.ts` cambia `@dimforge/rapier3d-compat` por
  `@dimforge/rapier3d` (alias) con `vite-plugin-wasm`; vitest no (`process.env.VITEST`) y sigue con el compat. Las dos
  versiones están **fijadas iguales** (0.21.0): al actualizar Rapier, subir las dos. El paquete sin compat no tiene
  `init()` (llega iniciado al importarlo): `initPhysics()` lo llama solo si existe. En desarrollo, Vite lo empaqueta con
  el nombre del compat (`.vite/deps/@dimforge_rapier3d-compat.js`), pero es el otro (mirar `_metadata.json`).
  `build.target` = es2022 (el plugin necesita `await` de nivel superior).
- **Desmontar sin perder memoria (fase 14B)**: se libera todo lo que cuelga de lo que la partida añadió a la escena,
  también los materiales y geometrías compartidos (three.js los vuelve a subir si otra partida los usa). El mundo de
  Rapier se libera con `world.free()` (primero la grúa que lo comparte). **Trampa encontrada**: el material de
  profundidad compartido del pase de sombras de three.js se queda con la última textura que vio y la volvía a subir
  después de liberarla (2 texturas más por cada nivel 1); las cargas con etiqueta usan `customDepthMaterial` sin
  textura (`PLAIN_DEPTH` en `rigging.ts`). Si se añaden mallas con textura que proyecten sombra, hacer lo mismo.
- **Navegación sin recargar**: los enlaces internos del HUD (`a[href]` a la misma página, sin Ctrl/Mayús/clic medio) y
  los `go()` del selector de grúa y de la ficha usan `history.pushState`; Atrás/Adelante (`popstate`) montan la partida
  de la URL. Mientras se arma la nueva, `.switching` tapa la escena. Cambiar la calidad sigue recargando.
- **Shaders precompilados (`warmUp`)**: antes de hacerla actual, se actualizan los modelos (algunos InstancedMesh crean
  `instanceColor` al actualizarse, y eso cambia el shader), se ponen la cámara y el sol sobre la grúa, se hace visible
  todo lo oculto (plumín, torre, lastre, cabina), `compileAsync` y un dibujo con sombras. Comprobado: después no se
  compila ningún programa al dibujar, al cambiar de cámara ni al montar lastre, Y-guy, plumín o torre.

- **Teclas configurables (fase 14)**: por `KeyboardEvent.code` (posición física; con un teclado AZERTY la W sigue
  donde está). Shift/Ctrl/Alt de los dos lados son la misma tecla. Una tecla por acción; asignar una ocupada
  **intercambia** las dos (nunca hay dos en la misma ni una sin tecla). Esc no se asigna (cierra la ayuda y cancela).
  El mando no se configura. Se guarda solo lo que difiere de la tabla por defecto; lo guardado roto o repetido vuelve
  a la tecla por defecto.
- **Textos (fase 14)**: `es.ts` es un objeto con textos y funciones (para números y nombres); otro idioma = otro
  objeto con el tipo `Lang`. `{acción}` dentro de un texto se cambia por la tecla al mostrarlo (`Hud.say`,
  `showTipped`, carteles de nivel, línea de teclas). Los módulos de la grúa devuelven el texto con `{…}`; el HUD lo
  resuelve. **No se movieron** los datos copiados de la referencia (nombres y notas de las grúas, textos de los
  niveles, también el de tándem): tienen teclas fijas como "(B)" y se traducirán con sus datos.
- **Playwright (fase 14)**: prueba el juego compilado con `vite preview` en Chromium con WebGL por software
  (SwiftShader, pedido con `--enable-unsafe-swiftshader`). Los avisos de rendimiento del driver ("GPU stall due to
  ReadPixels") se filtran: son del entorno. Con SwiftShader va a pocos fps, así que las pruebas abren todo con
  `?calidad=bajo` y una ventana de 960 × 540 (de 4 min a 1 min en la acción; 4 en paralelo sin eso no ayudaba) y
  esperan a que pase algo (tecla pulsada hasta que el cable cambie), nunca un tiempo fijo. `warmUp` usa `compile` (no `compileAsync`) si no hay `KHR_parallel_shader_compile`, porque three avisaba
  en la consola.
- **Acción de GitHub y merges** (decidido con Jesús tras la fase 14C, porque el merge tardaba ~10 min): en cada PR a
  main corren las pruebas unitarias, la compilación y Playwright (~1 min; la acción entera ~1,5 min), sin publicar. Al
  llegar a main (push) solo pruebas unitarias, compilación y publicación (< 1 min): Playwright **no** se repite,
  porque el PR ya prueba el código tal como queda tras el merge. Forma de trabajar: abrir el PR, esperar a que su
  acción pase y entonces hacer el merge (con el permiso de Jesús); después comprobar que la publicación terminó bien.

- **Entradas por paso (fase 15)**: el estado depende solo del estado anterior y de `StepInput` (mandos de la grúa
  que se maneja, conducción y acciones de un toque). Las acciones (Espacio, O, B, Y, M, X, P, Tab) ya no se aplican
  al pulsar: se encolan y entran al principio del paso siguiente (≤ 16 ms después), así quedan en la grabación. La
  cámara, el sonido, la ayuda, rebobinar y guardar no son entradas. Nada de la simulación lee la hora ni números al
  azar (el viento es una función del reloj del turno). Es determinista en la misma máquina y versión de Rapier;
  entre máquinas distintas no está garantizado (haría falta `@dimforge/rapier3d-deterministic`): tenerlo en cuenta
  para el reto diario y el editor.
- **Instantáneas (fase 15)**: `World.restoreSnapshot` crea un mundo nuevo; se libera el viejo y cada grúa vuelve a
  enlazar sus cuerpos, colisionadores y juntas **por handle** (los handles se conservan), y las cargas también. Todo
  lo que la física guarda en JavaScript entra en `CrewState` (filtros e historia de la tensión, amortiguadores, carga
  enganchada, amarre, vuelco…): **si se añade un campo con estado a `Physics`, añadirlo ahí** (la prueba de
  determinismo lo detecta). Los parámetros del solucionador se vuelven a poner al restaurar. En JSON, NaN e ±Infinity
  van como `{"$n": …}` (`lineD` es Infinity sin líneas). Tamaño: 10–13 kB; 0,05–0,15 ms por instantánea.
- **Reiniciar** (Reiniciar del cartel de vuelco) restaura la instantánea del principio del turno, sin reconstruir.
  **Rebobinar**: una instantánea por segundo (11 guardadas), vuelve a la que queda 10 s atrás; recorta la grabación.
  Solo prueba libre (en los niveles avisa). **Guardar** (decidido con Jesús): una partida por nivel en localStorage
  con la grúa con la que se jugaba; cuenta para los récords (el reloj sigue donde estaba); se borra al terminar el
  nivel. "Continuar" monta `?nivel=n&grua=…&continuar=1` y quita el parámetro de la URL.
- **Interpolación (fase 15)**: se dibuja la mezcla del paso anterior y el último con `alpha` = tiempo sobrante / paso
  (un paso de retraso, 16 ms). Se mezclan `S` (salvo los objetivos `edge`, `outT`, `cwT`, `ygT`, `jgT`, `erT`), la pose,
  el gancho, el ancla del cable y las cargas; el HUD y la estabilidad usan el último paso. Captura 0,004–0,008 ms por
  paso, mezcla 0,005–0,014 ms por cuadro.
- **Calidad adaptativa (fase 15)**: lento = media > 1/52 s y el cuadro también; 1,5 s lento → escala × 0,85 (mínimo
  0,5); los cuadros buenos descuentan (a 60 Hz sincronizado, 40 fps son cuadros de 16 y 33 ms alternados). Para subir
  prueba un escalón tras 8 s bien; si no aguanta, espera el doble (hasta 120 s). Nunca pasa de la escala de la calidad
  elegida. Solo con el turno en marcha. Apagada con `?pr=` y con `?bench=1`. El contador de fps muestra la resolución
  si es < 100 %.
- **Banco de pruebas** (`?bench=1`, también en la versión publicada): nivel 14, nivel 11 con la AT 650-8, nivel 9,
  LR 3000, AT 650-8 y SK 60 libres; 1,5 s de calentamiento y 6 s medidos girando la superestructura (guion por
  `GameStep.source`). Para medir desde aquí con la GPU de la laptop sin ver el panel: Playwright sin ventana con
  `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` (da la Intel real, 1920×1080, y el tiempo de GPU).

- **Catenaria (fase 15, parte C)**, solo dibujo (en la física el cable es una distancia máxima): cada ramal del cable
  en 16 tramos (InstancedMesh, `nFalls · 16` instancias) y cada ramal de la eslinga en 8 (LineSegments). Holgura del
  cable = `S.cable` − distancia de la cabeza al gancho (cada ramal mide su recta + la holgura); la de la eslinga =
  `slingLength` − distancia del fondo del gancho al punto de enganche. **Solo con el gancho o la carga apoyados**
  (`hookSupported`/`loadSupported`): colgando, al bajar con F el gancho va 2–20 cm detrás del cabrestante (City 25,
  hasta 1,1 m al rebotar) y el cable parpadeaba entre recto y curvo (visto por Jesús). Con menos de 3 cm, recta.
  Cable flojo **simulado** (`render/ropeSim.ts`, `RopeSim`): cada ramal es una cadena de 17 puntos (Verlet a 120 Hz,
  24 pasadas, tramos que no se estiran, suelo = fondo del gancho o 3 cm), así cae por su peso, se amontona donde está
  apoyado el gancho y se mueve al girar (se probaron antes una catenaria fija, que con el gancho debajo de la cabeza
  quedaba en "L" contra el suelo, y unos arcos hacia fuera, que Jesús vio rígidos). Solo dibujo: no toca el
  determinismo. Eslinga: catenaria (`catenary`), sin bajar del punto de enganche (queda sobre la carga). Amarrado, recto.

- **Oclusión ambiental (fase 16)**: horneada al construir cada grupo (sin coste por cuadro): por vértice, un punto
  0,35 m por delante de la cara mira lo cerca que están las cajas de las otras piezas del **mismo grupo** (radio
  1,8 m, hasta −60 %; los cilindros inclinados y los detalles no oscurecen). Entre grupos no hay (la superestructura
  gira sobre el chasis). Construir una grúa pasó de ~22 a ~37 ms (en Node); montar una partida en desarrollo, +25 ms
  (nivel 14, +40–70 ms).
- **Detalles y LOD (fase 16)**: escalerillas, barandillas, rejilla y limpiaparabrisas de las cabinas, pilotos,
  calderines y faldones del chasis, mangueras del tramo base y anemómetro van en una malla `DETAIL` por grupo, **sin
  sombra**, que pasa a la capa 2 (la cámara no la ve) a más de 70 m (35 m en calidad baja) con 1080 líneas. No se usa
  `visible`, que es de la vista de cabina. Suma ~4 draw calls de cerca y quita triángulos al pase de sombras.
- **Material estándar descartado (fase 16)**: `MeshStandardMaterial` con rugosidad y metal por vértice (atributo `rm`)
  y el cielo como mapa de entorno (PMREM) costaba +0,5 a +1,5 ms de GPU en la laptop y no se veía mejor (el suelo
  quedaba gris y el cromo oscuro). Se queda Lambert; `?estandar=1` (calidad alta) lo enciende para comparar.
- **Cámara (fase 16)**: rayo de Rapier desde 2,5 m por delante del punto de mira hacia la cámara (si sale del mismo
  punto, la grúa en la que se mira metía la cámara dentro); excluye gancho, suelo, sensores y lo que contiene el
  origen. Se acerca de golpe y se aleja con ω = 3. OrbitControls trabaja con la posición pedida: antes de cada
  `update` se repone si nadie movió la cámara. Altura mínima 0,4 m. Transición de 0,6 s (suavizado cúbico) al pulsar V.
- **Encuadre de sombras (fase 16)**: escalones de 20, 28, 40, 56, 80 y 112 m de medio lado (hasta el máximo de la grúa
  de siempre, `shadowHalf`): 0,9·distancia de la cámara a lo que mira + 8 (cabina: 15 m), con un 15 % de margen para
  bajar. Centro en lo que se mira, ajustado a los texels del mapa en el plano de la luz (sin temblor): el sol se mueve
  cada cuadro (antes, a saltos de 15 m). `far` y la distancia del sol siguen con el máximo.
- **Efectos (fase 16)**, solo dibujo (Math.random, no tocan el determinismo), apagados en calidad baja: polvo detrás de
  cada rueda (o de la punta trasera de cada oruga) desde 0,8 m/s; 14 bocanadas por zapata cuando `S.out` pasa por 0,5
  (cuando apoya); humo del escape de `carrier.ts` al acelerar y algo con la grúa trabajando (las orugas no echan humo:
  no tienen escape en el modelo). Lluvia: 5.000 trazos en una caja de 60 m que sigue a la cámara, movidos en el
  sombreador; casilla "Lluvia" en el HUD, **solo en la prueba libre** (la referencia no tiene clima; no se inventó para
  los niveles); con lluvia el sol baja al 55 % y la niebla se acerca.
- **Agua (fase 16)**: Phong (brillo del sol, sombras, niebla) con la normal ondulada por 4 trenes de ondas en el
  sombreador de fragmentos; tiempo de `performance.now()` (sigue en pausa). Río del nivel 4 y agua de la prueba libre.
- **Sonido 3D (fase 16)**: `PannerNode` 'equalpower', modelo 'inverse'; motor en el chasis (ref. 25 m), cabrestante en
  el pie de la pluma (18 m), golpes en la carga o el gancho (20 m); oyente = cámara cada cuadro. En el tándem la otra
  grúa suena al ralentí desde su sitio. Alarmas sin posición.

- **Decorado (fase 17)**, aproximación visual (la referencia no tiene): lista por nivel aprobada por Jesús. Todo fuera
  de la obra: valla a 3 m del borde, pasillo libre hasta 5,2 m; en el nivel 11, franja libre al oeste (x −50…0,
  z 22…30) para tender el plumín. **Fusionado en vez de un InstancedMesh por tipo** (habrían sido 20+ draw calls): una
  malla cercana (≤ 55 m de la obra) con su malla solo de sombra, una lejana sin sombra y una de detalles que el
  sombreador saca de pantalla a más de 80 m (40 en calidad baja). Valla de malla con textura y `alphaTest`, sin
  sombra; en la ciudad, paneles con lona. Horizonte y nubes sin niebla.
- **Colisionadores del decorado** (cajas estáticas, solo lo cercano): la carga y el gancho chocan (y cuenta como
  golpe), pero `hitsSomething` (chasis, zapatas, contrapeso, bandeja, plumín, torre) y el rayo de la cámara los
  ignoran: así ningún nivel cambia de dificultad, y la cámara no salta hacia dentro con cada valla o árbol (decidido
  con Jesús). Las instantáneas los llevan: pasan de 10–13 a 26–69 kB (~0,1 ms); `savegame` versión 2.
- **Manga y banderas**: apuntan a sotavento, (cos a, sin a) como `windForce` (`windYaw` = −a), cuelgan sin viento
  y quedan horizontales desde ~8 m/s (`run.wind`). Ondean en el sombreador. Camiones (recorrido por la calle
  perimetral o carretera de paso) y trabajadores: instancias movidas en la CPU, con el tiempo de dibujo (no tocan el
  determinismo; quietos en pausa).

- **Terreno (fase 18)**: los 14 niveles y el tándem siguen sobre el plano y = 0 (sin heightfield: el suelo de Rapier
  es la caja de siempre y las grúas quedan con gy = gb = gc = 0 exactos, así nada cambia). Solo hay heightfield donde
  hay relieve en la zona de juego: la meseta de la prueba libre (`TEST_MESA`, celdas de 1 m, encima del suelo plano;
  ~4.600 alturas). Medido en Rapier: columnas = x, filas = z, por columnas; la diagonal de cada celda une (x0, z1) con
  (x1, z0); `patchHeight` usa esos triángulos (prueba con rayos, 1e-4). `FIX_INTERNAL_EDGES` puesto. El terreno no
  cuenta en las consultas de choques (como el suelo) ni como golpe de costado; el rayo de la cámara sí lo ve.
- **Colinas**: los dos anillos de la fase 17 eran una malla a 350 y 410 m en medio del decorado; ahora son el suelo
  exterior desplazado (`hillHeight`), desde 30 m más allá de lo último del decorado (piezas, calles, caminos, cables;
  ≥ 420 m del centro) hasta +150 m, sin colisionador (nada llega). Se hunden junto al agua grande (puerto, río) para
  que siga hasta el horizonte. Su niebla se limita al 55 % (como el anillo, que no tenía niebla). El suelo exterior
  crece lo necesario (prueba libre 2040 m). En la ciudad quedan las siluetas de edificios.
- **Chasis sobre el terreno** (aproximación del juego; la referencia es plana): alturas bajo cada rueda (cada eje a
  ±`tire.hw`) o en 3 puntos de cada oruga, plano por mínimos cuadrados y subido lo justo para no enterrar ningún
  apoyo; va en `carrierFrame`, así física, cable, cámara y dibujo lo heredan. Solo cambia al moverse. **Límites**
  (valores de ejemplo del plan, aceptados por Jesús al decir "empieza la A"): 15° ruedas, 20° orugas, y 1 m de
  irregularidad (una oruga rígida en la cresta del talud de 18° llega a ~0,7 m). Se deja salir si la pose nueva
  mejora (marcha atrás). La velocidad no cambia con la pendiente.
- **Estabilizadores en pendiente (parte A)**: O no los apoya con más de 1° o suelo irregular (aviso); la nivelación
  es la parte B. La estabilidad (LMI, vuelco) todavía no tiene en cuenta la inclinación: parte B, con el visto bueno
  de Jesús antes de tocar `stability.ts`.

- **Escuela (fase 19)**: una lección no es un nivel: `ses.L` sigue en null (sin estrellas, récords, guardar ni
  cartel de fallo; se puede rebobinar y reponer la carga con X, no puentear el LMI) y la obra va en `ses.site`. Sin
  fallos: si vuelca, el cartel de Reiniciar de la prueba libre. El progreso (`ses.sch`) va en las instantáneas.
  Contar las pulsaciones de V (lección 1) es de la interfaz, no de la simulación (no se graba). Datos de
  aproximación del juego (la referencia no tiene escuela): palé de 2 t, bloque de 15 t (con 60° de lado el LMI pasa
  del 90 % hacia 30 m de pluma y corta hacia 31,5 m; se descartó bajar la pluma con 20 t porque la carga tocaba el
  suelo antes del aviso), caja de vidrio del nivel 6 (0,5 m/s) con viento de 4 m/s y ráfagas de 3. Las zonas llevan
  borde amarillo y postes (el relleno de los niveles casi no se ve de lejos).

- **Tabla de cargas (fase 20)**: cada casilla es `ratedCap` de la referencia en ese punto (incluye el gancho, como el
  HUD). Por defecto **360°** (decidido con Jesús): la peor de 19 giros de 0 a 180° (el apoyo es simétrico; una prueba
  comprueba que entre muestras no baja más de un 1 %); la casilla "giro actual" usa el giro redondeado a 2°. Con el
  modo de apoyo de ese momento (en marcha da la tabla de `move`). El largo que no se puede telescopar ahora (35 m sin
  Y-guy) sale vacío. SK 60: columnas = ángulo de la pluma y el carro da el radio. Calcularla cuesta hasta ~50 ms
  (por eso solo al cambiar la configuración). La capacidad de "Ahora" es la del HUD (giro actual), no la casilla.
- **Plan de izaje (fase 20)**, aproximación del juego (la referencia no lo tiene): para cada carga, el radio y el giro
  desde el fantasma a su centro y al centro de su zona; la mejor capacidad entre los largos de pluma (cada metro) que
  llegan a ese radio con la punta a lo alto de la carga + 3 m (`RIG_H`: eslinga, gancho y doble bloqueo) o más, con la
  grúa montada (estabilizadores o orugas, lastre completo, Y-guy, superlift a r0 o rMax, plumín cada 15° solo en el
  nivel 11). Verde = carga + gancho ≤ 80 % de esa capacidad (decidido con Jesús), ámbar ≤ 100 %, rojo si no. Destino:
  la zona más fácil; con pilas (`stack`), la más difícil. Sitio: chasis y zapatas contra cajas, cargas, borde y
  terreno blando con las medidas de `carrierBlocked`/`padsBlocked` (prueba contra Rapier en 5 niveles; solo difieren
  justo en el borde). **No mira**: lo que hay en el camino (edificios, líneas), el viento, el contrapeso al girar ni la
  bandeja del superlift. Contorno del radio útil: con la altura de la carga y sin plumín (con él tardaba ~0,5 s).
  No hay marca del fantasma en 3D (era opcional; no se hizo).
- **Resumen del turno (fase 20)**: en el momento del LMI máximo con carga colgada se guardan la carga, las t (en el
  tándem, la parte de esa grúa), el radio y la grúa; además el radio máximo con carga y la carga más pesada. Campos
  planos en `Run` (las instantáneas copian `{ ...run }`); al restaurar, `{ ...newRun(), ...s.run }` para partidas
  guardadas antes.

- **Cámara del gancho (fase 21)**: 0,9 m bajo el ancla del cable (cabeza, punta del plumín o carro de la SK 60),
  mirando hacia abajo; arriba de la imagen = hacia donde apunta la pluma (`camera.up` horizontal; al cambiar de modo se
  repone (0, 1, 0), que OrbitControls necesita). Sin rayo de choques ni altura mínima. **Recuadro**: se dibuja en una
  textura de 284 × 212 (sin la escala de la pantalla) uno de cada 2 cuadros, sin rehacer el mapa de sombras, con
  `far` 220 m, y en cada cuadro se copia a la esquina (1 llamada). En la vista del gancho no se dibuja (sería la misma
  imagen). En el tándem, el panel de la otra grúa sube encima del recuadro.
- **Pantalla de la cabina (fase 21)**: pegada a la cámara (abajo en el centro, la esquina derecha es del recuadro),
  `depthTest` apagado y su propia capa (`CAB_LAYER`), así no la tapa nada ni sale en el recuadro ni en las sombras.
  Canvas de 512 × 288 redibujado como mucho 6 veces por segundo y solo si cambia lo que muestra. La vista de cabina
  es la del conductor (la de siempre); en la RT, la del operador.
- **Repetición del fallo (fase 21)**: no vuelve a simular con la grabación de la fase 15 (habría que apartar reglas,
  bus y sonido mientras tanto): guarda lo que se dibuja de cada paso con el turno en marcha (lo mismo que la
  interpolación) en un anillo de 8 s y lo dibuja a ×0,35 (~23 s), mezclando pasos, con una cámara que da vueltas a
  34·`camSize` m de la grúa. Sale antes del cartel de vuelco (prueba libre, escuela) y del de nivel fallido; los dos
  tienen "Ver la repetición". Restaurar una instantánea (reiniciar, rebobinar, continuar) vacía el anillo. Mientras se
  ve, el sonido y la vibración callan; la simulación sigue (con la grúa volcada no hay nada que mover).
- **Vibración (fase 21)**: `dual-rumble` en el primer mando conectado. Desde el 90 % de LMI, cada 0,18 s 220 ms del
  motor débil al 15–70 % (más cerca del corte, más fuerte; con sobrecarga también el fuerte); línea eléctrica: pulsos
  cada 0,5 s; aterrizaje ≥ 0,6 m/s medio, ≥ 1,4 (`HARD_LANDING`) fuerte; golpe de costado > 0,25 m/s; vuelco 0,7 s.
  Solo la grúa que se maneja. **No se probó con un mando de verdad** (no hay mando aquí).
- **Ayudas y modo experto (fase 21)**: ayudas por defecto apagadas; el radio máximo (naranja) es con el largo de pluma
  actual (bajando la pluma; en la SK 60, sacando el carro) y el apoyo actual, en 36 giros, recalculado como mucho cada
  0,3 s si cambia algo. Experto: sin fila del LMI, sin "cerca del límite" ni capacidad en el HUD y en la pantalla de
  la cabina; quedan el corte (cartel CORTE LMI) y las alarmas de sonido; sin ayudas. La tabla de cargas (C) sigue
  (es una herramienta real del operador).
- **Estado del LMI con forma y texto (fase 21)**: ● normal, ▲ cerca del límite (≥ 90 %), ■ sobrecarga (≥ 100 %), con el
  texto debajo de la barra, en el panel de la otra grúa y en la pantalla de la cabina.

- **Suavidad (fase 22)**: medalla **aparte** de las estrellas (decidido con Jesús): `gruas-records` no cambia y los
  récords de la 1.0 siguen igual. Se mide solo con carga colgada (y 0,25 s después de despegar): balanceo = ángulo
  del cable con la vertical (media en el tiempo), tirón = peor tensión/estática − 1 (la tensión ya va filtrada 0,3 s;
  en el tándem no se mide, porque la parte de cada grúa sale de la misma tensión), frenazos = aceleración horizontal
  de la carga con la velocidad filtrada 0,1 s (media). Nota = 100 − 6·(balanceo − 1,5°) − 1,2·(tirón − 6 %) −
  4·(frenazos − 0,15 m/s², en décimas); sin nota con menos de 5 s colgada. Oro ≥ 85, plata ≥ 70, bronce ≥ 50.
  **Umbrales provisionales**, sacados de los alumnos de guion: lección 4 a fondo 75 (balanceo 1,5°, tirón 23 %,
  0,26 m/s²), lección 5 a fondo 52 (2,3°, 34 %, 0,40), lección 6 con Shift 88 (1,9°, 11 %, 0,22). Se fijarán con
  partidas de Jesús. Va en el turno (las instantáneas lo copian; no toca la simulación).
- **Estadísticas y logros (fase 22)**: cuentan lo que hizo el jugador de verdad: van fuera de las instantáneas, así
  que rebobinar o reiniciar no resta. Con un guion (`GameStep.source`: banco, pruebas) no cuentan. Se guardan al
  terminar el turno, cada 30 s, al desmontar la partida y al esconder o cerrar la pestaña. Izaje = la carga cuelga y
  después deja de colgar; cuenta la mayor masa mientras colgó (tándem: la parte de esa grúa); racha sin golpe = izajes
  seguidos sin golpe (de la carga o del chasis, plumín o torre) mientras colgaba. Horas por grúa: la que se maneja.
  Con dos pestañas abiertas gana la última que guarda. Logros (27, lista aprobada en el plan con pocos cambios): se
  miran al terminar un izaje, al ganar un nivel, al volcar, al terminar una lección y cada 5 s.

- **Reto diario (fase 22)**: la fecha en UTC (el mismo reto en todo el mundo a la vez). La obra se genera solo con
  `rng` (mulberry32) y aritmética básica; se acepta si el plan de izaje dice que la grúa recomendada, desde donde
  empieza, tiene sitio y llega con cada carga a alguna zona (verde o ámbar); si no, prueba la siguiente (hasta 60).
  El plan usa trigonometría: dos navegadores solo podrían diferir en una obra justo en el límite (la prueba fija una
  fecha con una instantánea). Grúas: City 25, AT 60, AT 220, AT 300-6 y AT 500-8 (las permitidas = las que también
  pueden desde el mismo sitio), 1–3 cargas a 8–22 m, 2–5 obstáculos. Sin guardar a mitad; la suavidad no se guarda
  (es por nivel fijo); cuenta para estadísticas y logros. El tiempo del enlace no se puede comprobar (se dice).
- **Licencias (fase 22)**: ruedas, orugas y torre con examen (AT 60, LR 300, SK 60: un izaje completo; ruedas con
  estabilizadores, torre con montaje); la escuela completa da ruedas. **Tándem sin examen**: se da con ruedas + orugas
  + el nivel 13 (un examen con dos grúas no cabía en la escuela). Nivel cerrado si ninguna grúa permitida tiene
  licencia (el 14 pide tándem); si la grúa pedida no tiene licencia y otra permitida sí, se cambia a esa. El reto
  diario pide ruedas. La prueba libre y la escuela nunca se cierran. Quien ya tenía récords recibe las familias de
  las grúas permitidas de cada nivel que terminó (los récords no guardan la grúa). Por defecto **cerrado** (un
  jugador nuevo empieza por la escuela o los exámenes); "Todo desbloqueado" en Opciones.
- **Examen de torre**: zona de 9 × 9 m. Con 35 m de cable la carga queda girando en cono y casi no se amortigua
  (el guion de la prueba no consiguió calmarla en 5 min): con una zona de 5 m solo un experto lo aprobaría.

- **Señalero (fase 23)**: solo interfaz (no se graba). Orden: si se lleva la carga apoyada fuera de la zona, sube;
  si hay que pasar por encima de algo (cajas en la línea recta hacia el destino + 1,5 m; la caja sobre la que está
  el destino, solo su altura de apoyo) y no basta el cable, sube la pluma (o saca pluma si ya está arriba); después
  gira, después radio (saca pluma si no sobra altura y el LMI lo permite, si no baja la pluma; para acercar, sube la
  pluma; en la torre, el carro), después baja y despacio al final. Guía la **punta** (donde quedará el gancho
  quieto), no el gancho: guiando el gancho, su balanceo lo hacía corregir de un lado a otro sin fin. Antes de bajar
  espera a que se calme (velocidad o distancia de la carga a la punta). Parada si hay alguien junto a la carga o en
  los próximos 4 m del camino. Para enganchar pide 0,4 m de precisión; para dejar, 0,6. **Señales elegidas por el
  juego** (la fase pedía pasarlas a Jesús antes de animarlas; se hizo sin esperar): sube, baja, despacio, gira
  izquierda/derecha, sube/baja la pluma, saca/mete pluma, carro afuera/adentro, para, espera (hay gente), engancha,
  suelta. Lista en `game/signals.ts`.
- **Trabajadores (fase 23)**: solo en los niveles nuevos (los 14 no cambian de dificultad). Caminan por rutas fijas
  (función del reloj del turno: deterministas). Carga en el aire a menos de 2,5 m + su radio de alguien: aviso,
  alarma y cuenta como falta; más de 3 s seguidos, falla (como la línea eléctrica). Rutas apartadas de recogida y
  destino (con una ruta que cruzaba, ni el guion ni un jugador podían evitarlo).
- **Lista de chequeo (fase 23)**: niveles 15–17. Tres puntos automáticos (grúa apoyada, nadie a menos de 3 m de la
  carga, viento < 9 m/s) y dos que marca el jugador (peso, eslinga). "Lista hecha" entra como acción del paso (se
  graba); vale para el siguiente izaje. Despegar sin ella: falta (resta la estrella de golpes); en modo experto,
  falla. Se pide otra después de soltar.
- **Cesta (fase 23)**: con la cesta enganchada los mandos van en fino y además al 60 % (cable) y 40 % (giro, pluma,
  telescopio); falla con más de 1 s fuera de: LMI 50 %, balanceo 5°, subida o bajada 0,6 m/s (la velocidad
  horizontal no: el balanceo ya tiene su límite) o viento 9 m/s. Plataforma a 18 m (con 22 m y la AT 60 el
  LMI quedaba justo en el 50 %). Límites del juego, no de una norma: revisar con Jesús.
- **A ciegas**: `CameraRig.restrict(['cabina', 'gancho'])`. El plan de izaje da por montados lastre e Y-guy: los
  niveles lo dicen en la ficha.

- **Carga por eje (fase 24)**: masa con la pluma recogida (`craneMasses`, datos de la referencia) repartida por
  igual entre los ejes: City 25 10,9 t, AT 60 15,0, AT 220 21,3, AT 300-6 11,5, AT 500-8 20,2. El reparto por igual
  es aproximación (la referencia no trae cargas por eje). **El límite del puente (12 t por eje) lo puso el juego**:
  la fase pedía preguntar los límites antes de inventarlos y Jesús pidió hacerlo sin esperar. Revisar con él.
- **Cable bajo (fase 24)**: es una `PowerLine` a 6,5 m (las reglas de las líneas: alarma y fallo). La AT 60 empieza
  con la pluma a 40° (como siempre): hay que bajarla antes de salir.
- **Camiones (fase 24)**: las cargas de los camiones que llegan después esperan fuera de la obra con el cuerpo
  desactivado (`setEnabled(false)`, no chocan); al llegar su hora y con el muelle libre (ninguna carga sobre la caja)
  pasan a la caja. Mientras el muelle está ocupado cuenta el retraso; más de 20 s en total = falta. Los camiones
  dibujados son las cajas fijas del muelle (no se mueven).
- **Grúa auxiliar (fase 24)**: `Level.crew` (dos grúas que no son tándem, cada una en su sitio). Las placas de lastre
  son 4 × 9 t (aproximación: el lastre real de la AT 300-6 son 86 t). Montaje con grúa auxiliar de la LR 3000: no se
  hizo (la fase pedía preguntar qué datos faltan; harían falta piezas del montaje que la referencia no trae).

- **Clima y averías (fase 24 B)**, valores del juego: todo es función del reloj del turno (sin estado; va en las
  instantáneas sin hacer nada). Ráfaga = + v m/s con forma sin² durante dur s, anunciada 10 s antes si el anemómetro
  funciona. Tormenta: 20 s de margen y después pluma < 30° y nada colgando (si no, "Rayo"); lluvia y rayos (solo
  dibujo, `Math.random`). Niebla: solo dibujo. Fuga: la pluma de la grúa que se maneja baja 0,35°/s; con la carga
  colgada más de 45 s desde que empieza, falla. Cable dañado: capacidad al 50 % en los cortes del LMI (`mEval /
  capK`; `stability.ts` no se tocó), el HUD sigue mostrando el LMI normal (el aviso lo dice).

- **Equilibrio de la carrera (fase 25)**, valores del juego: empiezas con 15 000 € y la City 25. Alquiler por
  contrato R = 400 + 15 · carga máxima (t) redondeado a 50 € (City 25 800, AT 60 1 300, AT 220 3 700, AT 300-6 4 900,
  AT 500-8 7 150); compra 30 · R (AT 60 39 000 €); venta al 60 % menos el desgaste. Pago = 1 200 + 25 · toneladas
  + 1,5 · R de la recomendada, × (0,7 + 0,1 · estrellas), + 5/10/15 % con medalla. Multas: golpe y aterrizaje duro
  300, alarma de línea 1 000, carga sobre personas 800, izaje sin lista 500, retraso 20 €/s; fallar 1 500 y sin
  pago; volcar, 25 % del precio (propia) o 5 000 de franquicia (alquilada). Desgaste +10 por contrato en la propia;
  mantener cuesta 0,06 % del precio por punto; con 60 o más, una avería en el contrato (fuga o cable), con 90, dos.
  Simulado (8 contratos de unos 4 min, 2 estrellas, un golpe, uno fallado): de 15 000 a ~43 000 € y se puede comprar
  la AT 60. Contratos: 2 niveles fijos (sin el tándem ni el de grúa auxiliar) y 2 obras generadas por día, todas
  posibles con una grúa de una familia con licencia (la carrera da siempre la de ruedas). Abandonar un contrato no lo
  cobra ni lo gasta.

- **Choque de la carga con la pluma (fase 26)**: la pluma (del pie a 1,5 m de la cabeza, caja de `boom.w` × 1,2·`w`)
  y el plumín (de la cabeza a 1,5 m de la punta) son colisionadores de `supBody` que solo chocan con las cargas (ni
  con el gancho, que cuelga bajo la cabeza, ni con el suelo); se recolocan cuando cambian ángulo, largo o plumín. La
  grúa torre no (su carga cuelga del carro). Tocar la pluma cuenta como golpe por donde sea y **no** sostiene la carga
  para la tensión ni el LMI (si no, apoyarla en la pluma bajaría el LMI). El rayo de la cámara no la ve. El señalero
  no pide subir la pluma de 70° con carga (`LUFF_MAX`) y deja cable para que no toque la pluma (`boomClearCable`).
- **Aparejo (fase 26)**, aproximación del juego: sin orejetas, 4 ramales del fondo del gancho a puntos de la cara de
  arriba metidos un 20 % (como mucho 0,25 m) desde las esquinas, a 45° (el gancho queda sobre la carga a la distancia
  de los puntos, mínimo 0,5 m; antes siempre 0,5 m). Si los puntos quedan a más de 2,6 m del centro (contenedores,
  vigas, piezas de 6 × 6 m), **balancín** a lo largo del lado mayor: ramal de 0,5 m del gancho a su centro y dos
  ramales desde cada extremo a las esquinas, de 1 m de alto. El balancín pesa 2 % de la carga (0,2–3 t), cuelga del
  cable (la tensión lo cuenta; el LMI de los cortes, no), choca con todo menos el gancho y empieza apoyado sobre la
  carga. Con orejetas (tándem), la eslinga de siempre.
- **Cuerdas guía (fase 26)**: la carga ya no tiene bloqueado el giro alrededor de la vertical. Colgada (no apoyada),
  sin orejetas, cada paso se corrige el 12 % de la diferencia entre su giro y el pedido (Z/U: ±0,15 rad/s; sin tecla,
  0): no gira sola y se orienta con las teclas. Entra en la grabación (`CraneInput.guide`). El mando no las tiene.
- **Nivel 23 (fase 26)**, datos del juego: depósito de 16 × 3,5 × 3,5 m y 35 t sobre dos cunas de 1 m, obra de
  90 × 64 m, AT 500-8 (34 m a 64°) en la cabeza y AT 220 (20 m a 60°) en el pie, cimentación a ~12 m de la principal.
  Orejeta del pie **arriba sobre un poste de 1,2 m**: a ras del depósito el gancho de cola se apoyaba en él a mitad
  del giro, y en el costado (muñón) lo ladeaba. Cómo se hace (y cómo lo hace el guion de la prueba): la principal iza
  en vertical sobre la cabeza y la de cola lleva el pie hacia debajo de la cabeza sin dejar que toque las cunas;
  de pie, la de cola baja hasta no llevar nada y suelta. Reglas del tándem de siempre (LMI, 6°, 10°, doble bloqueo).

- **Escenarios (fase 27)**, todo aproximación del juego (la fase pedía preguntar medidas y pesos; Jesús pidió no
  esperar): aerogenerador con tramos de 15 m × Ø 4,2 m de 42 y 36 t, góndola de 8 × 3,6 × 3,6 m y 40 t, buje de
  18 t y palas de 28 m y 6 t; AT 450-8 (o AT 650-8, LR 3000). El rotor no se monta arriba: buje y palas van a la zona
  de premontaje en el suelo (montarlo arriba pediría piezas que no son cajas). Viento 5 m/s con ráfagas anunciadas de
  +7 m/s durante 70 s cada 4 min; con la góndola, el buje o una pala colgando y más de 10 m/s, aviso y a los 3 s falla.
  Barco: casco de 64 × 12 m (caja fija), agua como terreno blando, cuatro contenedores de 18–26 t, cuatro huecos en
  el muelle; AT 500-8. Azotea: enfriadora de 12 t a +26 m, AT 220 o AT 300-6, señalero, lista y gente en la acera.
- **Loma**: solo decorado. Desde lo último del decorado el suelo baja 45 m en 260 m (`Hills.ridge`); la obra sigue
  plana y en y = 0.
- **Atardecer y noche**: sigue habiendo una luz con sombras (sol bajo y anaranjado; de noche, luna azulada al 16 %).
  Focos = `PointLight` sin sombra (como mucho 3) con poste y cabezal que brilla. Cielo, niebla y fondo del color del
  horizonte. Se restaura todo al desmontar la partida. Solo en los niveles 25 (noche) y 26 (atardecer).
- **Señalero (fase 27)**: lleva la carga a la zona libre más cercana (una zona con otra carga dentro no cuenta).

- **Obras en el enlace (fase 28)**: sin servidor. JSON → deflate (`CompressionStream`, sin dependencias) → base64
  para URL; una obra del editor ocupa ~0,4–2 kB. Todo lo que llega por el enlace pasa por `sanitizeLevel` (campos
  conocidos, números dentro de rango, listas con máximo, grúas de `EDITOR_CRANES`); sin cargas, zonas o grúa, nada.
  Récord por obra (`obra-` + hash). El editor no trae líneas eléctricas, trabajadores ni terreno.
- **Idiomas (fase 29)**: cambiar de idioma recarga la página (como la calidad), así `t` no cambia en marcha. Por
  defecto, español si el navegador empieza por "es"; si no, inglés. Los **datos** (niveles, cargas, zonas, notas de
  las grúas) siguen en español en el código (la referencia, y la lógica usa etiquetas como nombres: zona del lastre,
  carga "VIDRIO"): se traducen al mostrarlos con `dtext()`, por su texto completo (las etiquetas numeradas, "PALÉ 2",
  por el prefijo). **Si se añade o cambia un texto de datos, añadir su traducción a `data.en.ts`** (la prueba avisa).
  Las teclas fijas de esos textos ("(B)", "W") siguen siendo las de por defecto en los dos idiomas. Lo que escribe el
  jugador en el editor no se traduce. Los nombres de las grúas no cambian. Playwright corre en `es-ES`.
- **Tándem para dos (fase 30)**, decisiones del juego: con un solo mando, el mando es del jugador 2 y el 1 usa el
  teclado; con dos, el primero es del 1 y el segundo del 2 (sin teclado para el 2). Tab no hace nada (cada uno su
  grúa). Pantalla dividida a lo ancho (izquierda / derecha), la escena dos veces por cuadro; la mitad del jugador 2
  no rehace el mapa de sombras (usa el encuadrado para el 1: lejos de él, sin sombras) y no hay recuadro del gancho.
  Su cámara: seguimiento detrás de la superestructura, cabina o gancho (Y de su mando). Señalero: solo con la
  carga enganchada; si el cable de una grúa se aparta más de 2° de la vertical, le pide girar o mover la pluma hacia
  donde está el gancho (el tiro lateral falla a 6°); con el LMI ≥ 95 %, "para". Solo interfaz (no se graba). La
  grabación lleva las entradas de los dos (las repeticiones del cooperativo salen iguales). Las estadísticas son del jugador 1;
  la vibración se apaga (con un solo mando, el mando es del jugador 2).
- **Celular (fase 32)**, decisiones del juego: los mandos táctiles salen solos con pantalla táctil **sin** ratón ni
  panel táctil (`(pointer: coarse)` y no `(any-pointer: fine)`: una laptop con pantalla táctil sigue con el teclado),
  solo con el turno en marcha. Palanca izquierda giro/pluma (o marcha/dirección con 🚚), derecha cable/telescopio;
  botones: gancho, estabilizadores, cámara, fino (se queda puesto), "Más" (lastre, Y-guy, montaje, tabla de cargas,
  cambiar de grúa, ayuda). Sin plumín, superlift ni cuerdas guía en táctil. La línea de teclas se oculta y el HUD se
  achica (×0,78) en pantallas pequeñas. Calidad baja por defecto en móvil (si no hay ajustes guardados).
  **Sin internet**: el service worker guarda todos los archivos de `dist/` al instalarse y después sirve primero la
  caché (las páginas, con cualquier consulta, son `index.html`; `ignoreVary` porque los módulos llevan `Origin`).
  Una versión nueva se instala en la visita siguiente y se ve al recargar. Playwright bloquea el service worker
  salvo en la prueba sin red. Iconos hechos por el juego (grúa sobre ruedas), pasados a PNG con Playwright.
- **Accesorios (fase 33)**, decisiones y datos del juego (la fase pedía preguntar masas y medidas; Jesús pidió no
  esperar): bola 3 t (Ø 1,2 m, esfera en la física), almeja 2,4 t con 4 t por cucharada, imán 1,8 t que levanta 5 t,
  pinza 1,2 t (8 t), vibrohincador 3,5 t (12 t). Un accesorio es una **carga** (kind = su tipo): se engancha con
  Espacio con una eslinga corta de 0,3 m y se suelta apoyado, así cambiarlos es dejar uno en el suelo y enganchar otro.
  Lo recogido va con **juntas fijas** al accesorio (en la posición del momento); su masa y la del material suman en
  el LMI (`loadOnHook`) y en la tensión medida. El imán recoge mientras está encendido lo que tenga debajo a ≤ 0,5 m;
  la pinza y el vibrohincador, al cerrar. **Muro**: bloques unidos con juntas fijas a sus vecinos y la fila de abajo
  al suelo, con 2 cm de holgura de lado (tocándose, el rozamiento con los vecinos todavía unidos frenaba los bloques
  sueltos y la bola rebotaba); antes de cada paso, la bola a más de 1,2 m/s que va a tocar un bloque rompe las juntas
  de los bloques a ≤ 1,3 m y los empuja con el 60 % de su velocidad (con el contacto solo rebotaba); lo que se queda sin
  camino de juntas al suelo se suelta entero. Gana con todos los bloques por debajo de 1,5 m; un bloque fuera de la
  zona vallada, falla. **Almeja**: material como volumen (montón cónico que baja con la raíz de lo que queda, sin
  esferas: no cuesta nada); cerrar dentro del montón (fondo a ≤ 0,6 m de su superficie) la llena; abrir sobre la caja
  del camión carga, sobre el montón lo devuelve, en otro sitio lo derrama (falla con más de 4 t). **Pilotes**: vibrando
  con la punta en su marca, el pilote deja de chocar con el suelo (grupo propio del suelo), baja como mucho a
  0,35 m/s y una guía lo endereza un 8 % por paso; al apagar, si está hincado queda fijo (cuerpo `Fixed`). Gana
  hincado a su profundidad, en su marca y con menos de 3°. La bola no cuenta golpes; las cargas de las zonas
  "sueltas" (`loose`: contenedor, estante) valen a cualquier altura y giro. La tecla del accesorio es la I (era la
  única letra libre; la prueba de teclas de Playwright usa el 7).
- **Cargas difíciles (fase 34)**, datos y límites del juego (la fase no traía medidas): **centro de gravedad**
  descentrado con `setMassProperties` (inercia de la caja entera); los puntos marcados se enganchan con una cadena
  de `PICK_LEN` = 1,2 m al punto más cercano al gancho (≤ 0,9 m en planta). Ladeada > 5°, aviso; > 10° colgando más
  de 4 s, falla. **Albarán**: `declared` es lo que usan el LMI de los cortes, la etiqueta, el plan de izaje y el aviso
  de enganche; la tensión mide `mass`. LMI dinámico ≥ 100 % colgando: falta (una por izaje) y a los 3 s, falla.
  **Líquido**: masa aparte (9 de las 12 t de agua) unida al depósito por un resorte con su posición y velocidad
  (ω del primer modo de oleaje, ζ = 0,04, pared a 0,15·largo); el cuerpo de Rapier lleva el resto (`Load.dry`, que
  usan los amortiguadores del cable y las cuerdas guía) y recibe el peso y la reacción del líquido en el punto donde
  está. Se descartó derivar la aceleración del depósito (colgando del cable se realimentaba). **Trampa de Rapier**:
  `resetForces` no borra los pares, y `addForceAtPoint` suma un par: hay que llamar a `resetTorques` (lo hace
  `sloshStep`). Rebosa con 0,08 m de desplazamiento (girar a fondo y parar en seco da ~0,12; en fino, ~0,03): cada
  vez, falta; más de 4, falla. **Tubería**: tramos de 7 m unidos por juntas de revolución alrededor de z con motor de
  posición (rigidez 90, amortiguamiento 60, ±0,35 rad; colgada de un tramo se dobla ~10°); doblada > 7° más de 1,5 s,
  falla. El balancín (1,5 t, 15 m) cuelga con un cable cada tramo que tenga bajo sus tres puntos (tecla I); la masa de
  los tramos que cuelgan de las juntas cuenta en el LMI y la tensión (`groupExtra`). **Barcaza**: carga cinemática
  (detrás de las cargas del nivel en `phys.loads`) movida con el reloj de la física (sube ±0,35 m, cabecea 0,02 y
  balancea 0,025 rad, 7 s); empieza nivelada (si no, el primer paso lanzaba los contenedores). Descargar, no cargar
  (una zona que se mueve con la barcaza no existe).
- **Ramales del cable (fase 34, punto 6)**: tiro por ramal de hojas técnicas públicas de grúas parecidas, buscado por
  Claude y aprobado por Jesús (`LINE_PULL`; City 25, AT 500-8 y AT 650-8 estimados; LR 3000 y SK 60 sin cambio).
  Ramales máximos = los que hacen falta para la capacidad estructural máxima + gancho (AT 60: 14). **Por defecto, los
  máximos** (`C.falls` sin poner): capacidad y velocidad de siempre, así ningún nivel cambia. Con menos ramales,
  `structCap` = mín(la de siempre, tiro × ramales) (lo usan los cortes, la tabla de cargas y `ratedCap`) y el
  cabrestante va máximos/ramales veces más rápido, como mucho ×2,5 (`StepLimits.hoistK`). La tecla 8 baja de dos en
  dos (…, 4, 2, 1) y vuelve a los máximos; tarda 20 s (`S.rv`/`S.rvF`, la grúa quieta), con el gancho apoyado y sin
  carga. La masa del gancho no cambia (no se encontró el peso de cada motón). Se dibujan como mucho 8 ramales.
- **Trabajos especiales (fase 35)**, datos del juego: camión de 8 × 3 × 2,5 m y 12 t tumbado (caja con `y` vertical;
  de pie = `z` hacia arriba), centro de gravedad 0,35 m hacia las ruedas y dos puntos en el canto de arriba: del canto
  del techo gira sobre el de las ruedas, sube colgando ~36° y al bajarlo termina sobre las ruedas; del otro canto
  vuelve a quedar tumbado. Daño = apoyarlo a más de 0,8 m/s (`fragile` con su propio cartel). Coche de 1,4 t en un
  río con la superficie a 1 m (`SoftZone.y`): sumergido, freno de 2/s por fracción sumergida y se llena hasta 0,8 de
  su masa en agua (0,6 t/s); fuera escurre a 0,06 t/s; el agua pesa lo que no compensa el empuje y cuenta en el LMI y
  la tensión (`groupExtra`). Grúa torre: base 4 × 4 × 1,5 m y 10 t sobre un pedestal, tramos de 2 × 2 × 5 m y 3 t,
  cabeza 4 t, pluma de 24 m y 5 t, contrapluma de 8 m y 3 t, contrapeso de 6 t. **Atornillar**: la pieza en la zona
  con su nombre (con la tolerancia de `inZone` y zonas 0,4 m más grandes que la pieza), a menos de 0,15 m/s y con
  las anteriores ya fijas pasa a cuerpo `Fixed` (también colgando del gancho: la pluma y la contrapluma no apoyan en
  nada). **Trepado**: la parte de arriba es cinemática y sube 5 m a 0,25 m/s; el tramo nuevo, de pie en el carril
  (una plataforma cinemática al lado de la torre, a la altura del hueco), entra de lado en 4 s y queda fijo; el carril
  sube al siguiente hueco. El tramo no puede entrar desde arriba (la parte de arriba lo tapa): por eso el carril.
- **Ambiente (fase 37)**, valores del juego: con hielo (agarre 0,3) acelerar va al 30 % y frenar o soltar al 15 %
  (frenar la AT 60 desde su máxima pasa de ~4 m a más de 20 m); el hielo solo en los niveles con `ice` (entra en la
  simulación); la nieve que cae es dibujo (también en la prueba libre). Palés de 2 t con 0,4 t de hielo (`declared`:
  la regla del peso desconocido vale también). Radio: canciones de 8 compases (bajo, acordes y melodía sobre una
  progresión, 84–108 pulsos por minuto, mulberry32), una nueva cada vuelta; en la cabina suena entera y fuera más baja
  y apagada; calla en pausa, con la grúa volcada y con N. Modo foto: solo interfaz (no se graba); la cámara queda en
  `libre` donde estaba, con desplazamiento; la foto es el lienzo dibujado otra vez sin HUD ni recuadro.
- **Repeticiones (fase 28)**: son la grabación de la fase 15 desde el principio del turno + la URL de la partida;
  al abrirla se monta la misma partida y se vuelve a simular. Van detrás de `#` (pueden ser largas y no se mandan al
  servidor). Seguir una partida guardada o rebobinar deja el turno sin repetición (`cleanRun`). Mientras se ve no
  cuenta nada: récords, carrera, estadísticas. Determinista en el mismo navegador; entre máquinas no está garantizado
  (se avisa en el cartel).

- **Partidas por guion (fase 44)**: el operador juega como un jugador que sabe hacerlo (conoce el punto bueno de la
  carga descentrada, acerca la grúa antes de trabajar en el 29 y el 30, monta la pluma larga para la contrapluma
  del 38), no como uno que descubre el nivel. Sus tiempos son una cota baja para el par. Si se cambia un nivel o el
  control de las grúas, sus pruebas avisan.
- **Muro del 27 (fase 44, a revisar con Jesús)**: un bloque todavía unido cuenta como derribado si lo más alto de él
  queda bajo 1,5 m; uno suelto, si su centro queda bajo 1,5 m. Antes contaba centro + medio alto sin girar, y un
  bloque caído de canto (mide 1,6 m) o recostado contra la fila de abajo no bajaba nunca: el guion tardaba 50 min en
  dejar los últimos. Uno tumbado encima de la fila de abajo (centro a ~1,6 m) sigue contando como en pie.
- **Bola de demolición (fase 44)**: tampoco cuenta aterrizajes (ya no contaba golpes): golpear el suelo o los
  escombros es su trabajo.
- **Soltar una pieza atornillada (fase 44)**: atornillada es un cuerpo fijo, que para Rapier no toca nada, así que
  `isResting` daba falso y no se podía soltar el gancho. Ahora se suelta si la carga no es dinámica.

### Plan y riesgos conocidos
- **Relación de masas gancho/carga**: resuelto con las iteraciones del solver (ver Decisiones). Volver a medir con las
  grúas grandes (fases 4–6): cabeza cinemática, izado a velocidad plena, estiramiento máximo del cable.
- **Vuelco con otras grúas**: las alturas de las masas en `tipOver` son de la AT 60 (portador, superestructura, contrapeso,
  pluma); las masas extra (plumín, derrick) usan `pivH`. Revisar en las fases 6–7.
- Medir rendimiento **en cada fase** (fps, peor cuadro, draw calls, triángulos del peor caso) y anotarlo aquí.
  Meta orientativa: menos de unas 150 draw calls.

### Rendimiento medido
- Fase 0: 57 draw calls, ~3.000 triángulos, física 0,27 ms y render CPU 1,1 ms por cuadro (panel integrado de la app,
  limitado a 30 fps; **pendiente medir fps reales en la laptop**).
- Fase 1: 60 fps, 56 draw calls, ~3.050 triángulos, física 0,16 ms, render CPU 0,6 ms (panel de la app). El LMI y
  `ratedCap` (26 iteraciones) se calculan cada cuadro sin costo apreciable.
- Fase 2: 61 draw calls de pie / 68 con estabilizadores fuera / 69 volcada; 4.730 triángulos; física ~0,2 ms y render CPU
  ~1,1 ms por cuadro (panel de la app, oculto durante las pruebas: **fps reales pendientes de medir en la laptop**).
- Fase 3: 72 draw calls y ~4.700 triángulos en la vista de seguimiento (46 / 3.900 en cabina); física ~0,2 ms, render CPU
  ~1,1 ms; 60 fps en el panel de la app. **En la laptop de Jesús: 60 fps estables** (con el chasis ancho y las
  cabinas nuevas, ~90 draw calls). (Capturas sueltas con 12–27 fps no reflejan el uso normal.)
- Fase 4 (AT 500-8, la más pesada): 113–123 draw calls (sombras incluidas) y ~17.200 triángulos; ~1 ms por cuadro de física +
  render CPU (con `gl.finish`) en el panel de la app; 60 fps con el panel visible. AT 60: ~115 draw calls, ~10.800 triángulos.
  **En la laptop de Jesús: 60 fps con la AT 500-8.**
- Fase 5 (AT 500-8 con lastre y Y-guy montados, pluma de 50 m): 120 draw calls y ~17.600 triángulos (vista de seguimiento,
  sombras incluidas). Lastre: 1 InstancedMesh; Y-guy: 4 InstancedMesh, recolocados solo cuando cambian. **En la laptop de
  Jesús: 60 fps.**

- Fase 6A (LR 300): 63 draw calls y ~11.600 triángulos (75 con la carga colgada); física ~0,2 ms, render CPU ~1 ms; 60 fps en
  el panel de la app. **Pendiente medir en la laptop.**
- Fase 6B (LR 3000, vista inicial, sombras incluidas): 86 draw calls y ~21.000 triángulos; render CPU ~1,8 ms; 60 fps en el panel
  de la app (con el panel visible). **En la laptop de Jesús: 60 fps.**

- Fase 7 (AT 650-8 con lastre, Y-guy y plumín montados, pluma de 24 m a 46°): **146 draw calls** y ~30.600 triángulos
  (sombras incluidas), al límite de la meta de 150; render CPU ~3,4 ms con `gl.finish` en el panel de la app; física
  0,18 ms por paso. AT 450-8 con lastre: 118. **En la laptop de Jesús: 60 fps.**

- Fase 8 (SK 60 montada con 2,3 t en el gancho, vista general, sombras incluidas): **92 draw calls** y ~28.400 triángulos;
  render ~2,4 ms con `gl.finish` en el panel de la app. **En la laptop de Jesús: 60 fps.**

- Fase 8B parte 1 (vista inicial o de cerca, sombras incluidas): City 25 120 draw calls (~10.300 triángulos), AT 220 119,
  AT 500-8 con lastre 129, LR 300 74, LR 3000 86 (~22.200 triángulos, igual que antes), SK 60 montada 64 de cerca. La AT 650-8
  no cambia de camino de dibujo (146). **En la laptop de Jesús: 60 fps** (City 25, LR 3000, SK 60).

- Fase 8B parte 2 (vistas de prueba en el panel de la app, sombras incluidas): AT 650-8 montada 145 draw calls y ~31.900
  triángulos (antes 146 / 30.600); AT 500-8 con la pluma tumbada 134 / ~20.000 (antes 136 / 18.700); AT 60 128; RT 90 117;
  LR 300 75; LR 3000 86 / ~23.200; SK 60 plegada 95. **En la laptop de Jesús: 60 fps.**
  LR 3000 con equipos y remolque: 96 draw calls y ~28.600 triángulos (vista inicial); LR 300 con equipos: 75 y ~15.200.
  Con los detalles del resto (sin materiales nuevos por grupo): AT 650-8 montada sigue en 145 (~33.200 triángulos), AT 500-8
  134 (~21.500), SK 60 plegada 91 de cerca (~24.100). **En la laptop de Jesús: 60 fps** con todos los detalles.

- Fase 9 parte A (vista inicial de cada nivel con la grúa recomendada, sombras incluidas, panel de la app): el escenario suma
  unos 6 draw calls (cajas y depósitos instanciados, zonas, borde, cables). Máximo: nivel 11 con la AT 650-8, **138** (~22.200
  triángulos, sin montar); AT 500-8 en 9 y 10, 134–135; LR 3000 en 13, 96 (~28.800). **En la laptop de Jesús: 60 fps.**
- Fase 9 parte B: la franja de las líneas suma 1 draw call (AT 220 en el nivel 3: 129). Nivel 11 con la AT 650-8 con lastre,
  Y-guy y plumín montados: **144** draw calls y ~33.200 triángulos. **En la laptop de Jesús: 60 fps.**

- Fase 10 parte A (`?tandem=1`, LR 3000 + AT 500-8 + columna, sombras incluidas, panel de la app): **195 draw calls**
  (~48.000 triángulos), por encima de la meta de 150; 60 fps y render CPU ~7 ms en el panel. Jesús lo probó en la laptop y
  le fue bien (sin cifra de fps). Parte B (nivel 14, vista general): **~222 draw calls**, ~50.000 triángulos, 60 fps en el
  panel. Si en la laptop no da 60 fps: sombras solo de la grúa activa, o menos detalle en la lejana.

- Fase 11 (panel de la app, que es la laptop de Jesús: Intel Graphics de la Core Ultra 5; 1080p, sombras incluidas):
  nivel 14 **134 draw calls** (antes 220), ~50.000 triángulos; render ~1–1,4 ms con `gl.finish` (antes ~2); con calidad
  baja 79. Nivel 11 con la AT 650-8 sin montar 78 (antes 138), nivel 9 77, SK 60 libre 58. El pase de sombras era ~2/3
  del render; la física, 0,11 ms por paso con dos grúas. **Pendiente: fps con el panel visible en uso normal.**

- Fase 13: bundle 5.096.697 → 5.104.708 bytes (+8 kB; ~1,89 MB con gzip), CSS 5,0 → 6,0 kB. Con `vite preview` en local
  (con caché): JS en ~0,1 s y primer cuadro (`gruas-listo`) a ~0,6 s en la LR 3000. **Desde GitHub Pages** (nivel 1, sin
  caché, conexión de la laptop): JS 1,84 MB comprimido en 1,6 s y primer cuadro a 2,4 s. **Pendiente**: fps con el panel
  visible. Avisos de la acción (no fallan todavía): las acciones v4 usan Node 20 (obsoleto) y `ubuntu-latest` pasa a Ubuntu 26.

- Fase 14A: bundle 5.110.160 bytes (+5 kB), CSS 6,4 kB. Draw calls sin cambios (nivel 14: 134; nivel 11: 78; SK 60: 58).
  Menú, 14 niveles, 11 pruebas libres y tándem sin errores ni avisos en consola (recorrido en iframes con `advance`).

- Fase 14B (`vite preview` en local, panel oculto: sin cuadros, así que se mide la partida lista, no el primer cuadro):
  JS 778 kB (182 kB comprimido; antes 5,10 MB / 1,89 MB) + wasm 3,08 MB (1,19 MB comprimido) + modelos aparte (ruedas
  24 kB, orugas 11 kB). Partida lista con los shaders compilados: menú 0,67 s, nivel 1 0,70 s, LR 3000 0,75 s, nivel 14
  0,82 s (antes, primer cuadro a 0,71–1,49 s, con un cuadro de 220–460 ms compilando shaders). Cambiar de partida:
  0,18–0,27 s (modo desarrollo). **Pendiente**: medir el primer cuadro con el panel visible y la carga desde GitHub
  Pages (ver si sirve el .wasm comprimido).

- Fase 15 A+B (`?bench=1` con Chromium sin ventana sobre la Intel Graphics de la laptop por ANGLE/D3D11, 1920×1080,
  calidad alta; antes = `main` con solo el banco añadido). Los 6 casos a 60 fps, peor cuadro 16,8 ms, draw calls
  iguales (nivel 14: 134; nivel 11 AT 650-8: 78; nivel 9: 77; LR 3000: 66; AT 650-8: 79; SK 60: 58). GPU por cuadro,
  antes → después: nivel 14 8,8–9,0 → 8,7–9,0 ms; nivel 11 7,7–8,2 → 7,8–7,9; nivel 9 7,9–8,1 → 7,7–8,1; LR 3000
  7,4–7,6 → 7,4–7,8; AT 650-8 7,4–7,5 → 6,8–7,4; SK 60 8,0–8,2 → 8,2. Render CPU 2,1–4,4 ms en los dos. Física por
  paso (todo el `tick`, sin ventana) 0,48–0,87 → 0,56–0,93 ms: dentro del ruido entre pasadas de la misma versión
  (±0,1). Bundle: `app.js` 778 → 787 kB (185,6 kB comprimido); el banco va en un trozo aparte.
  **Pendiente**: `?bench=1` con el panel visible en uso normal y mirar la interpolación en una pantalla de 120/144 Hz.
- Fase 15 C (mismo banco): draw calls iguales, 60 fps, GPU 6,7–7,8 ms; triángulos +3.800 a +7.700 (los tramos de
  los ramales, también en el pase de sombras): nivel 14 50.000 → 57.700, LR 3000 28.700 → 32.500.

- Fase 16 (`?bench=1`, Chromium sin ventana sobre la Intel de la laptop, 1920×1080; GPU = sombras + escena; antes →
  después, calidad alta): nivel 14 7,5–7,6 → 6,5–7,7 ms (sombras 2,1–2,4, escena 5,2); nivel 11 8,7–8,8 → 7,4–8,2;
  nivel 9 8,7–8,8 → 7,4–8,0; LR 3000 7,7–8,0 → 6,4–7,0; AT 650-8 8,2–8,3 → 6,4–7,5; SK 60 8,5–9,5 → 8,0–8,3. Todos a
  60 fps. Draw calls: nivel 14 134 (igual), de ruedas +4 (nivel 11 78 → 82, nivel 9 77 → 82, AT 650-8 79 → 83), LR 3000
  66 y SK 60 58 iguales; triángulos +1.000 a +2.200 (caras partidas para la oclusión). Pase de sombras ~2,7–3,2 ms y
  escena ~3,5–5,5 ms; HUD (DOM) 0,5–1 ms de CPU por cuadro. Calidad baja: mismas draw calls que antes (79, 46, 46, 39,
  47, 36), todo a 60 fps. **Ojo**: con poca carga la gráfica integrada baja su frecuencia y los ms de GPU suben (en
  calidad baja salen más ms que la escena de calidad alta; en la misma página, sin cambiar nada, 7,9 y 10,8 ms): para
  comparar, mirar draw calls, triángulos y fps, o medir con la GPU cargada. Bundle: `app.js` 790 → 804 kB (192 kB
  comprimido).

- Fase 17 (`?bench=1`, Chromium sin ventana sobre la Intel, 1920×1080, calidad alta; antes → después): nivel 14
  134 → 146 draw calls, 59.900 → 109.600 triángulos, GPU 5,5 → 8,0 ms (escena 3,6 → 6,3); nivel 11 82 → 93,
  27.400 → 59.400, GPU 6,2 → 7,8; nivel 9 82 → 94; LR 3000 libre 66 → 77; AT 650-8 libre 83 → 94; SK 60 58 → 69.
  Todos a 60 fps; sombras igual (~1,7–2,4 ms); física por paso +0,05–0,1 ms. Calidad baja, nivel 6: 53 draw calls.
  Bundle `app.js` 804 → 843 kB (207 kB comprimido).

- Fase 18 parte A (`?bench=1`, Chromium sin ventana sobre la Intel, 1920×1080, calidad alta; antes → después): todos
  a 60 fps; draw calls nivel 14 146 → 145, nivel 11 93 → 92, nivel 9 94 → 93 (sin la malla del horizonte), LR 3000
  libre 77 → 78, AT 650-8 libre 94 → 95, SK 60 69 → 70 (la meseta); triángulos de los niveles +260, de la prueba libre
  +18.400 (suelo exterior más grande y la meseta con su sombra). GPU 11,3–12,1 → 11,5–12,1 ms (la gráfica a baja
  frecuencia: ver la nota de la fase 16); física por paso igual (0,67–1,09 → 0,70–0,98). Nivel 11: un cuadro de
  33 ms en una pasada (59,5 fps). Bundle `app.js` 843 → 848 kB (209 kB comprimido).

- Fase 19 (capturas de Chromium sin ventana sobre la Intel, 1280×720): lecciones a 60 fps con 81–84 draw calls y
  ~52.000 triángulos (la AT 60 en la obra de 84 × 56 con el decorado). Sin banco nuevo (Jesús pidió no seguir
  revisando en el navegador).

- Fase 20: sin cambios en draw calls (todo es DOM y un lienzo 2D en la ficha). Plan de izaje: ≤ 6 ms por recálculo
  al mover el fantasma (nivel 11 con el plumín), contorno ≤ ~70 ms al elegir carga (en Node). Bundle `app.js` 875 kB
  (219 kB comprimido).

- Fase 21 (`?bench=1`, Chromium sin ventana sobre la Intel, 1920×1080, calidad alta): sin recuadro, todo igual que
  antes (60 fps, peor cuadro 16,8 ms; nivel 14 145 draw calls, nivel 11 92, nivel 9 93, LR 3000 78, AT 650-8 95,
  SK 60 70; render CPU 0,9–1,4 ms). Con el recuadro: los 6 a 60 fps y peor cuadro 16,8 ms; en los cuadros en que se
  redibuja, nivel 14 223 draw calls, nivel 11 144, nivel 9 144, LR 3000 127, AT 650-8 148, SK 60 104; render CPU
  +0,3 ms (1,0–1,7). El tiempo de GPU del banco no vale con el recuadro (el temporizador sale en 2,3–2,7 ms, menos
  que sin él: no mide bien con el pase a la textura). La pantalla de la cabina suma 2 draw calls; las ayudas, 4.

- Fase 22 parte A: sin cambios en draw calls (todo es DOM). Bundle sin medir.

- Fase 26 (medidas del cable con `physics/sling.test.ts`: enganchar bajo la cabeza e izar a fondo hasta 6 m;
  estiramiento, tensión al izar y en reposo, en % de carga + gancho). Antes → después: AT 60 con 2 t 0,0 → 0,0 cm,
  99–101 → 99–101 %; AT 60 con 15 t 0,0 → 0,0 cm, 100 → 100 %; AT 500-8 con 60 t 0,0 → 0,0 cm, 96–104 → 96–104 %;
  LR 3000 con 800 t 0,0 → 0,0 cm, 93–105 → 100–100 %, en reposo 100 → 100,4 % (el balancín de 3 t); viga de 22 m con
  la AT 220 0,0 → 0,0 cm, 97–104 → 101–103 %, en reposo 100 → 101,8 % (balancín). Nivel 23 en el panel: 157 draw
  calls, 60 fps. El aterrizaje de la prueba de las reglas sale algo más lento con los ramales (se baja a 2,4 m/s).

- Fase 27 (`?bench=1`, Chromium sin ventana sobre la Intel, 1920×1080, calidad alta): los 9 casos a 60 fps y peor
  cuadro 16,8 ms; nivel 24 104 draw calls (GPU 9,6 ms), nivel 25 de noche 101 (10,9 ms), nivel 26 al atardecer 90
  (10,8 ms); los de antes, iguales (nivel 14 145, nivel 11 92, nivel 9 93, LR 3000 78, AT 650-8 95, SK 60 70). GPU con
  la gráfica a baja frecuencia (ver la nota de la fase 16). Bundle `app.js` 963 kB (251 kB comprimido).

- Fase 28: sin cambios en draw calls (el editor es un lienzo 2D sobre el menú). Bundle `app.js` 963 → 986 kB (256 kB comprimido).
- Fase 29: sin cambios en el dibujo. Los textos van en un trozo aparte, `i18n` (108 kB), que comparten la pantalla
  de carga y el juego.
- Fase 30 (`?bench=1`, Chromium sin ventana sobre la Intel, 1920×1080, calidad alta): caso nuevo "Nivel 14 · dos
  jugadores": 60 fps, peor cuadro 16,8 ms, 232 draw calls (145 con un jugador), ~178.000 triángulos (110.000),
  render CPU 4,5 ms (2,4). El tiempo de GPU del banco no vale con la pantalla dividida (como con el recuadro). Los
  demás casos, iguales que en la fase 27.
- Fase 33 (`?bench=1`, Chromium sin ventana sobre la Intel, 1920×1080, calidad alta): caso nuevo "Nivel 27 ·
  demolición" (LR 300 y el muro de 40 bloques con física, una malla instanciada): 60 fps, peor cuadro 16,8 ms,
  61 draw calls, física 0,46 ms por paso. Mide el muro de pie (el banco gira la superestructura), no el derrumbe. Los
  demás casos, iguales.

- Fase 44 (`?bench=1` con la versión compilada, Chromium sin ventana sobre la Intel, 1920×1080, calidad alta): los
  14 casos a 60 fps y peor cuadro 16,8 ms; los de antes, iguales. Nuevos: nivel 27 derribo (el muro entero suelto
  cayendo desde que empieza la medida) 61 draw calls, física 0,37 ms por paso, GPU 7,2 ms; nivel 38 102 draw
  calls, 0,36 ms; nivel 39 107 draw calls, 0,33 ms. Bundle `app.js` 1.054 kB (282 kB comprimido).

### Pendientes
- **Bloque C hecho** (salvo lo que necesita a Jesús) y en main (PR #38 = fase 32, PR #39 = bloque C):
  33, 34 (con los ramales), 35, 37, 38 y 39. Faltan sus decisiones o datos:
  36 (medidas y tablas de cargas de las máquinas nuevas), 40 (gafas VR y medir fps), 41 (servidor de señalización y
  cuenta), Tauri/Steam (instalar Rust, firma, cuenta de Steamworks) y crear la cuenta y la página de itch.io (guía en
  `docs/DISTRIBUCION.md`). Revisar con él: guion de la historia, medidas de la grúa torre y valores del juego de las
  fases 33–37 (ver Decisiones).
- **Fase 44, par de los niveles 27–40 (propuesta sin aplicar, para Jesús)**. Tiempo del guion → par actual:
  27 1206 s → 600 (corto: proponer 1200); 28 384 → 720; 29 685 → 600 (corto: 900); 30 711 → 900; 31 173 → 540
  (holgado: 360); 32 198 → 600 (holgado: 360); 33 255 → 420; 34 109 → 600 (muy holgado: 300); 35 419 → 660; 36 95
  → 300 (holgado: 180); 37 147 → 240 (límite 360); 38 1164 → 1200 (justo: 1500); 39 312 → 900 (muy holgado: 480);
  40 396 → 600. Otros hallazgos: en el 32 la falta del bulto pesado solo se evita acercando la grúa antes (a 13 m el
  LMI llega al 114 %); en el 30 el guion da dos golpes al dejar el tercer tubo junto a los otros; en el 34 se puede
  soltar la tubería desde el aire (1,4 m) sin falta; el 27 es largo: en 6 min cae el 85 % y lo que cuesta es lo último.
- **Siguiente paso (3.0)**: plan en `FASES-3.md` (aprobado por Jesús como lista de ideas, sin elegir orden): bloque D
  (42 mando completo, 43 que se vea lo que pasa, 44 partidas completas por guion de los niveles 27–40, 45 motor IV),
  bloque E (46–50: contenido con lo que ya existe) y bloque F (51–55 grúas nuevas: **piden datos a Jesús antes de
  modelar**; 56–59 con lo que ya hay). Jesús dejó **el mando para después** (pidió ideas de contenido primero). La 44 está
  hecha (PR de la rama `fase-44`); preguntar por cuál seguir.
- Si el uso de Claude se acerca al límite en una tanda larga, Jesús pidió parar y programar seguir de madrugada (~4:00).
- Rapier: si una versión nueva da las fuerzas de las juntas, cambiar la tensión medida por la real (comparando antes).
- Posible mejora de carga: el `.wasm` empieza a bajar cuando ya llegó `app.js` (no se puede precargar desde
  `index.html` porque su nombre lleva hash).
- Textos de datos con teclas fijas ("(B)", "T sube el plumín…") en `LEVELS`, el nivel de tándem y las notas de las
  grúas: si el jugador cambia una tecla, la ficha sigue diciendo la de por defecto. Se resolverá al traducir esos datos.
- Playwright: en local una prueba falló una vez y no se repitió (3 vueltas); en la acción hay 1 reintento. Local:
  `npm run e2e` (~2 min). Tras el merge de la 14C falló en la acción la prueba libre de la LR 3000 (bajar el cable con
  F no lo alarga: el gancho empieza cerca del suelo); ahora sube con R (#27).
- Si la acción del PR sigue lenta: recorrer los niveles en una sola página cambiando de partida sin recargar (no
  cargar el wasm 30 veces).
- `tower.test.ts` "el gancho sigue a la punta…": 0,7 s sola, pero con toda la batería en paralelo pasó una vez de 5 s;
  ahora tiene 20 s de margen.
- Tándem: Jesús jugó el nivel 14 a mano y le pareció bien (el guion de prueba cambia de grúa ~13 veces al ponerla de
  pie). Si algún día resulta muy difícil, lo primero a revisar son la pluma de la cola y los tiempos de `SIDE_T`/`OVER_T`.
  En la prueba libre, girar (A/D) mueve las cabezas a lo largo de la columna; de costado se mueve con la pluma (W/S). Si la principal sigue izando con la cola enganchada, la cola
  queda en doble bloqueo y termina volcando (correcto, pero sin aviso claro todavía).
- SK 60: el lastre es el de la referencia (3 bloques en la contrapluma); su forma va en la fase 8B. Se puede plegar con el
  cable largo (referencia): el gancho queda en el suelo y se arrastra al conducir. La pluma y la torre no tienen colisionador
  (la carga las atraviesa, como la pluma de las otras grúas).
- Pruebas en el navegador con el panel oculto: no dibuja; para ver capturas se envió el canvas (`toDataURL`) a un servidor
  temporal en el scratchpad (no está en el proyecto).
- Al volcar la LR 3000, la bandeja del superlift se dibuja girando con la grúa (en física desaparece); debería quedarse en el suelo.
- El superlift no cambia el ángulo del derrick (referencia); la bandeja no se puede desmontar (la LR 3000 "ya está montada").
- `dampRope` y el filtro de 0,3 s afectan a todas las grúas: si un tirón se nota menos que antes, revisar `ROPE_DAMP`/`TENSION_TAU`.
- Colisión de la carga con la pluma y el plumín (no existe todavía). La pluma principal no choca con obstáculos (el plumín sí).
- AT 650-8: sin lastre, al subir el plumín apoyado con la pluma el LMI llega a ~90 % (modelo de la referencia).
- Vidrio (nivel 6): bajar con Shift a fondo da ~0,47–0,62 m/s, casi en el límite de 0,5 (en la referencia, 0,3 × 2,1 = 0,63):
  hay que soltar F antes de tocar. Es la dificultad prevista por la referencia; si molesta, preguntar antes de cambiarla.
- Jesús probó algunos niveles a mano (no todos de principio a fin).

- Prueba libre: límite ±150 m con el terreno blando de prueba.
- `CLEARANCE` y la suspensión siguen siendo los de la AT 60; el colisionador de la superestructura (`supBox`) no cubre la
  cabina del operador. Revisar si molesta con otras grúas.
- La caja despedida 45 m de la fase 1 no se reprodujo con el nuevo ajuste del solver; si vuelve a pasar, anotar cómo.
- Pruebas en el navegador: no teletransportar la pluma (`S.slew = …` de golpe) con el gancho colgado: el salto da un
  tirón enorme en el cable y vuelca la grúa. Usar las teclas con `__gruas.advance`.
- **Referencias visuales** de Jesús en `referencia/imagenes/` (ver `NOTAS.md`). Orden acordado: 6B → 7 → 8 → 8B
  remodelado y pulido de los vehículos, con el contrapeso de cada grúa → niveles.
  No pulir modelos antes.
- Fase 16: Jesús no ha visto todavía en la laptop la lluvia, el polvo, el humo, el agua ni el sonido 3D (las capturas
  son de Chromium sin ventana). Las vistas generales casi no cambian: lo que se nota es de cerca y los efectos. Si se
  quiere más, lo siguiente sería oclusión entre grupos (chasis bajo la superestructura) o un sol más bajo y de frente.
- Fase 17: Jesús no lo ha visto todavía en la laptop. Playwright: 31 de 32 la primera vez (falló "nivel 6: consola
  limpia", sin ver el mensaje; sola pasó); la segunda vuelta se cortó a pedido de Jesús. En el nivel 11 los camiones
  de la calle oeste cruzan la franja del plumín (lo atraviesan si está tendido en el suelo).
- Fase 18: sobre la meseta no se ajustan al terreno el apoyo del plumín (`jibGroundBlocked`, eje ≥ 0,5 m sobre
  y = 0), `placeHook`, el suelo del cable flojo (`ropeSim`, 3 cm) ni el polvo y las bocanadas (y = 0). El chasis es
  rígido: en una cresta, alguna rueda queda en el aire. Las cargas apoyadas en la rampa resbalan (rozamiento 0,8).
  Jesús no lo ha visto todavía en la laptop.
- Playwright en local (fase 18): "guardar a mitad y continuar" falla siempre, también en `main` (el reloj tras
  Continuar queda 1 s antes del que se leyó al guardar); en la acción del PR #32 pasó. Revisar si el guardado toma el
  estado de un paso anterior al que muestra el reloj, o si la prueba compara mal el redondeo.
- Escuela: nadie la ha jugado todavía a mano. El alumno de guion tarda 11–172 s por lección; la 6 es lenta (girar
  con Mayús y esperar a que el viento calme el balanceo). Si a una persona se le hace larga, lo primero: zonas más
  grandes o menos viento.
- Plan de izaje: en el nivel 2 solo hay sitio para la City 25 justo en el centro de la calle (z = 25); el nivel 7 (pick
  & carry) sale en rojo desde cualquier sitio fijo, porque se recoge en un sitio y se deja en otro. Jesús no ha
  probado la tabla ni el plan en la laptop.
- Fase 21: la vibración no se probó con un mando de verdad; Jesús no ha visto la cámara del gancho, el recuadro, la
  pantalla de la cabina ni la repetición en la laptop. La repetición de los fallos del tándem muestra la grúa que se
  manejaba (la cámara gira alrededor de ella).
- Fase 22: fijar los umbrales de la suavidad con partidas de Jesús (el cartel de nivel completado muestra la nota
  y las tres medidas). Revisar si la carga de la grúa torre con cable largo debería amortiguarse más (gira en cono).
  Jesús no ha probado el reto diario, los exámenes ni el bloqueo en la laptop.
- Fase 23: Jesús no ha revisado la lista de señales ni sus posturas, ni los límites de la cesta. La voz depende de
  las voces en español que tenga el sistema (sin comprobar en la laptop). Los trabajadores atraviesan las cargas
  apoyadas (no tienen colisionador) y no esquivan a nadie.
- Fase 25: Jesús no ha revisado el equilibrio de dinero (la fase pedía enseñárselo antes). Un contrato abandonado a
  mitad sigue en la lista; repetir no está (el cartel solo vuelve a la carrera). Las obras generadas de los contratos
  usan el mismo generador que el reto diario.
- `crane/loadChart.test.ts` "se calcula rápido": con toda la batería en paralelo pasó una vez de su límite de
  tiempo (sola, bien).
- Fase 26: el volteo solo lo jugó el guion (en Node). El balancín no se interpola (se dibuja donde está respecto de
  la carga en el último paso). Las cuerdas guía no van en el mando. Con la pluma muy empinada y poco cable la carga
  ahora toca la pluma: algún nivel podría pedir más cable que antes (los guiones de los niveles 15–22 pasan).
- Fase 27: el aerogenerador no lo terminó ningún guion (solo la victoria con las piezas puestas a mano y el plan de
  izaje); los guiones del 25 y el 26 tardan bastante más que el par (el operador de guion obedece señales con
  movimientos finos). Jesús no ha revisado los pesos, el límite de viento ni la luz en la laptop.
- Fase 33: los niveles 27–30 no los terminó ningún guion (las pruebas manejan cada accesorio por separado, a veces
  teletransportando piezas); falta comprobar que se pueden jugar enteros y su dificultad. La almeja no se dibuja
  abierta o cerrada (solo el aviso); el imán no se ve encendido. Los mandos del mando (gamepad) no tienen la tecla de
  accesorio (en táctil está en "Más"). El banco mide el muro de pie, no el derrumbe.
- Fase 38: el guion lo escribió el juego (falta que Jesús lo apruebe); los capítulos son niveles que ya existían (sin
  misiones nuevas propias de la historia); la cabecera de los trabajos dice "viento … par" en español también en inglés
  (`jobHead`, de antes).
- Fase 37: la radio y la nieve no se han oído ni visto en la laptop; el nivel 40 no lo terminó ningún guion (la
  prueba mide el frenado y el plan desde los dos lados). Los copos son pequeños (1–6 px).
- Fase 35: los guiones de las pruebas enderezan el camión y hacen el trepado y el montaje (este, poniendo las piezas
  en su sitio a mano); nadie los jugó con los mandos. Las piezas de la grúa torre son cajas (sin celosía). Los
  rescates tienen tiempo límite (8 y 6 min). Revisar con Jesús las medidas de la grúa torre.
- Fase 34: ningún guion terminó los niveles 31–35 enteros (las pruebas manejan cada carga por separado); falta
  comprobar su dificultad a mano. El depósito no dibuja el agua moviéndose (solo empuja y avisa al rebosar); los
  cables del balancín se dibujan rectos con el último paso. Al reponer cargas con X, la barcaza salta a su sitio.
- Fase 32: no se probó en un celular de verdad (solo Chromium con el celular emulado); falta ver el rendimiento en
  un móvil y si la instalación como app funciona en Android e iOS desde GitHub Pages. El nivel 1 no se terminó con
  los mandos táctiles (la prueba mueve la palanca y baja el gancho).
- Playwright en local (fase 32): con toda la batería, "nivel 6: consola limpia" falló una vez por un error del
  dispositivo de audio de Chromium ("The AudioContext encountered an error from the audio device…"), no del juego;
  sola pasó 3 de 3. Si se repite en la acción, filtrarlo como el ruido del driver.
- Fase 30: nadie lo ha jugado con dos personas ni con dos mandos de verdad (las pruebas simulan el mando). El
  jugador 2 no puede usar las cuerdas guía (el mando no las tiene) ni cambiar teclas. Repetir el nivel desde el
  cartel vuelve sin `coop`.
- Fase 29: el inglés lo escribió el juego (sin revisión de alguien nativo); la voz del señalero
  usa las voces del sistema del idioma elegido (sin comprobar en la laptop). Las cifras dentro de los textos de datos
  ("7,2 m") van traducidas a mano en `data.en.ts`.
- Fase 28: el editor no tiene deshacer ni pilas de cargas; las repeticiones solo se probaron con niveles de una grúa (tándem y grúa
  auxiliar, sin probar). Jesús no ha probado el editor ni las
  repeticiones en la laptop.
- Vite avisaría que `app.js` pasa de 500 kB (three.js y el juego, ~780 kB): `chunkSizeWarningLimit` = 1200.
