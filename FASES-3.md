# Simulador de grúas 3.0: fases (prompts para Claude Code)

La 2.0 (fases 13–41 en `FASES-2.md`) está casi completa: quedan la 36 (máquinas nuevas), la 40 (realidad virtual) y la
41 (tándem en red), que esperan datos, gafas o un servidor. Este archivo sigue la misma forma:
- Una fase a la vez, con `/clear` antes, y pega el prompt.
- Al terminar: prueba en `npm run dev`, revisa la lista "Para revisar" y di **"haz commit"**.
- Medir antes y después en las fases que tocan el dibujo o la física (fps, draw calls, ms de física) y anotarlo en
  CLAUDE.md. La estabilidad no cambia: las pruebas contra la referencia siguen pasando.

**La idea de la 3.0:** primero **dejar sólido lo que ya hay** (bloque D: mando completo, que se vea lo que pasa, partidas
enteras probadas por guion), después **más contenido con lo que ya existe** (bloque E: niveles que mezclan mecánicas,
misiones largas, una segunda temporada de la historia) y por último **más grúas y más cosas que hacer con ellas**
(bloque F). Las grúas nuevas necesitan datos de verdad: ninguna fase del bloque F inventa especificaciones.

Orden recomendado: **42 → 45**, **46 → 50**, y del bloque F primero la **56** y la **57** (usan grúas que ya tienen
datos); las demás, cuando haya datos.

---

# Bloque D: dejar sólido lo que ya hay

## Fase 42: Mando completo

```
Lee CLAUDE.md. Fase 42: que el mando (API Gamepad) maneje todo lo que ya manejan las teclas.

1. Lo que falta: accesorio del gancho (I), ramales del cable (8), cuerdas guía (Z/U), lista de chequeo (J), tabla de
   cargas (C), modo foto (9), rebobinar.
2. Propuesta: cruceta ←/→ = cuerdas guía (en la LR 3000 sigue siendo el superlift); cruceta ↑/↓ = accesorio y ramales
   en las grúas sin plumín (con plumín sigue siendo T/G); el resto con View o Menu mantenidos como "segunda capa".
   Enséñame el mapa antes de programarlo.
3. Que el jugador 2 del cooperativo (fase 30) tenga lo mismo.
4. El mapa del mando en la ayuda (H), dibujado, no solo en texto.
```

Para revisar: los niveles 27–40 se pueden jugar enteros solo con el mando.

---

## Fase 43: Que se vea lo que pasa

```
Lee CLAUDE.md. Fase 43: el estado de los accesorios y de las cargas, a la vista (hoy solo lo dicen los avisos).

1. Almeja: se abre y se cierra (dos valvas que giran), con material dentro cuando va llena.
2. Electroimán: encendido se ve (brillo o chispas), y la chatarra pegada tiembla un poco al soltarla.
3. Depósito con líquido (nivel 33): una ventana o la tapa abierta con la superficie del agua inclinada según el oleaje.
4. Pinza y vibrohincador: abierta/cerrada y vibrando.
5. Grúa torre por piezas (38–39): celosía en los tramos y la pluma en vez de cajas.
6. Cable dañado y fuga hidráulica (fase 24): algo visible (hilos sueltos, mancha de aceite).

Todo solo dibujo (no toca la simulación ni el determinismo). Mide las draw calls.
```

Para revisar: sin leer los avisos se entiende qué hace cada accesorio.

---

## Fase 44: Partidas completas por guion

```
Lee CLAUDE.md. Fase 44: un "operador de guion" que termine de principio a fin cada nivel de las fases 27–40 en la
simulación de verdad (como el del nivel 18 y el señalero de la fase 23), sin teletransportar nada.

1. Guiones para los niveles 27–40 (en Node, con vitest): que ganen, con su tiempo.
2. Con esos tiempos, revisar el par (tercera estrella) de cada nivel y avisarme de los que parezcan imposibles o
   demasiado fáciles.
3. Casos nuevos en el banco (`?bench=1`) para los niveles con muchas piezas: 27 (derribo), 38 y 39 (grúa torre).
```

Para revisar: cada nivel nuevo tiene una partida ganada por guion y un par razonable.

---

## Fase 45: Motor IV (arranque y determinismo)

```
Lee CLAUDE.md. Fase 45: arranque más rápido y repeticiones fiables entre ordenadores.

1. Precargar el .wasm de Rapier mientras baja app.js (hoy empieza después); medir el primer cuadro desde itch.io y
   desde GitHub Pages, antes y después.
2. Probar @dimforge/rapier3d-deterministic: ¿cuánto más lento es? Si compensa, las repeticiones, el reto diario y las
   obras del editor salen iguales en cualquier máquina (y la fase 41 lo necesita). Dime el coste antes de cambiarlo.
3. La cabecera de los trabajos (`jobHead`) todavía dice "viento … par" en español también en inglés: arreglarlo.
```

Para revisar: el juego arranca antes; una repetición hecha en otro ordenador se reproduce igual (si se cambia Rapier).

---

# Bloque E: más contenido con lo que ya existe

## Fase 46: Niveles que mezclan mecánicas

```
Lee CLAUDE.md. Fase 46: seis niveles que combinan lo que ya existe (valores del juego, en CLAUDE.md para revisarlos).

1. Puerto en invierno: barcaza con oleaje (34) + hielo y nieve (37).
2. Fábrica de prefabricados: paneles con el centro de gravedad descentrado y albaranes equivocados (34).
3. Tormenta en la refinería: depósito con líquido (34) + ráfagas anunciadas y tormenta (24 B).
4. Rescate nocturno en el río: el coche del río (35) de noche con focos (27) y con tiempo.
5. Desguace a contrarreloj: electroimán (33) + camiones con horario (24 A).
6. Demolición en la ciudad: bola de demolición (33) con trabajadores y zona de exclusión (23).

Cada uno con plan de izaje posible, consola limpia, traducción al inglés y un guion que lo gane (fase 44).
```

Para revisar: cada nivel se siente distinto de los dos que combina.

---

## Fase 47: Misiones largas

```
Lee CLAUDE.md. Fase 47: obras de varios pasos en el mismo nivel, con objetivos que se abren uno detrás de otro.

1. Nave industrial: hincar pilotes con el vibrohincador, poner los pilares encima (piezas que se atornillan, como la
   grúa torre de la fase 35) y las vigas de cubierta con el balancín.
2. Aerogenerador completo: con el trepado de la fase 35, montar el rotor arriba (en la fase 27 quedó en el suelo).
3. Puente por tramos: pilas, vigas y tubería, cada tramo en orden, con el río debajo.

Cambiar de accesorio o de grúa a mitad (grúa auxiliar, fase 24) donde haga falta. Panel de objetivos con lo hecho y
lo que falta. Guardar a mitad (fase 15) tiene que funcionar en estas misiones.
```

Para revisar: una misión larga se puede guardar, continuar y terminar.

---

## Fase 48: Historia, temporada 2

```
Lee CLAUDE.md. Fase 48: continuación del modo historia (fase 38, Grúas del Valle).

8–10 capítulos nuevos con los niveles de las fases 46 y 47: la empresa crece, aparece una empresa rival que se lleva
un contrato, Pablo trae un encargo enorme y Lucía propone el puente. Escríbeme primero el guion para aprobarlo
(personajes nuevos incluidos). Aprovechar para revisar el guion de la temporada 1.
```

Para revisar: la temporada 2 se juega entera después de la 1; el texto se puede saltar.

---

## Fase 49: Carrera y retos

```
Lee CLAUDE.md. Fase 49: más variedad en la carrera (fase 25) y en los retos (fase 22).

1. Contratos especiales: rescates y montajes que solo aparecen a veces, con plazo y mejor pago.
2. Retos semanales: como el diario pero más largos, con una mecánica difícil distinta cada semana y su récord.
3. Logros nuevos para las mecánicas de las fases 33–37 (enderezar el camión sin daño, trepar sin parar, obra nevada
   sin golpes, depósito sin derrames…).
4. Galería (fase 39): una obra de ejemplo por mecánica, que sirve de tutorial.

Enséñame el equilibrio de dinero de los contratos especiales antes de dejarlo fijo.
```

Para revisar: en una semana de carrera aparecen contratos especiales y se pueden hacer.

---

## Fase 50: Pistas, estadísticas y sonido

```
Lee CLAUDE.md. Fase 50: pulido de presentación.

1. Pistas la primera vez que aparece una mecánica (centro de gravedad, albarán, hielo, líquido, trepado…): un cartel
   corto con una imagen, que no vuelve a salir.
2. Estadísticas de la historia: tiempo total, estrellas y medallas por capítulo.
3. Sonidos nuevos: agua al sacar el coche, viento con nieve, tornillos al atornillar, la jaula de trepado, el
   vibrohincador, el imán.
```

Para revisar: alguien que no conoce una mecánica la entiende con la pista.

---

# Bloque F: más grúas y más cosas que hacer con ellas

Regla del bloque: **los datos de cada grúa nueva (medidas, masas, tabla de cargas o fórmula, velocidades) los pasa
Jesús**; Claude pregunta antes de modelar. Cada grúa nueva con su modelo, su estabilidad (pruebas como las de
`stability.test.ts` con esos datos), sus mandos, al menos un nivel y su sitio en la carrera y en las licencias.
(Sigue pendiente la fase 36 de `FASES-2.md`: grúa articulada sobre camión, manipulador telescópico, grúa pórtico de
puerto y puente grúa.)

## Fase 51: Grúa torre fija manejable

```
Lee CLAUDE.md. Fase 51: la grúa torre que se monta en la fase 35 se puede manejar después (y otras grúas torre fijas
en niveles nuevos).

Pregúntame: alto bajo gancho, largo de pluma, curva de capacidad (carga en punta y máxima), contrapeso, velocidades
de giro, carro y cable, y el límite de viento. Mandos como la SK 60 (carro con Q/E). Cabina arriba, en la torre.
Nivel: obra en la ciudad servida solo con la grúa torre recién montada.
```

Para revisar: la grúa montada en el nivel 38 se maneja y respeta su curva de capacidad.

---

## Fase 52: Grúa flotante

```
Lee CLAUDE.md. Fase 52: grúa sobre una barcaza (pontón grúa), con la barcaza que se mueve con las olas (fase 34).

La carga y la pluma escoran la barcaza: la estabilidad es la del pontón (escora máxima), no la de un polígono de
apoyo. Pregúntame medidas del pontón, calado, masas y la tabla de cargas. Niveles: descargar un barco desde el agua y
poner una pila de puente en el río.
```

Para revisar: con carga a mucho radio la barcaza escora y el LMI lo tiene en cuenta.

---

## Fase 53: Minigrúa araña

```
Lee CLAUDE.md. Fase 53: minigrúa sobre orugas con estabilizadores en araña (para interiores y sitios estrechos).

Estabilizadores que se abren en ángulo (polígono de apoyo que no es un rectángulo: revisar `supportRect`), mando a
distancia (cámara a pie del operario) y paso por puertas. Pregúntame medidas, masas y tabla de cargas. Niveles: cristal
en un patio interior, maquinaria dentro de una nave.
```

Para revisar: los apoyos en araña dan la estabilidad correcta en cada dirección (pruebas con sus datos).

---

## Fase 54: Grúa torre de pluma abatible (luffing)

```
Lee CLAUDE.md. Fase 54: grúa torre con la pluma que sube y baja (sin carro), para ciudades con edificios al lado.

El radio cambia con el ángulo de la pluma y el giro no puede invadir los solares vecinos (zonas prohibidas en el
aire). Pregúntame los datos. Nivel: rascacielos entre dos edificios.
```

Para revisar: la pluma nunca entra en las zonas prohibidas; el LMI sigue la curva de la grúa.

---

## Fase 55: Grúa móvil de puerto

```
Lee CLAUDE.md. Fase 55: grúa móvil portuaria (sobre neumáticos, con torre y pluma alta) para contenedores y graneles.

Spreader de contenedores que se engancha solo a las esquinas (sin eslingas), cuchara para granel (con la almeja de la
fase 33). Pregúntame los datos. Niveles: descarga de un barco contra reloj, granel a una tolva.
```

Para revisar: el spreader engancha los contenedores sin eslingas y se gira con las cuerdas guía o un rotador.

---

## Fase 56: Más configuraciones de las grúas actuales

```
Lee CLAUDE.md. Fase 56: sacar más de las once grúas que ya tienen datos.

1. Plumín en más grúas (hoy solo la AT 650-8) y extensiones de pluma de celosía en las orugas.
2. Lastre parcial: elegir cuántas placas montar (hoy todo o nada), con su tabla de cargas.
3. Superlift en la LR 300 y radio variable del contrapeso.

Todo lo que no esté en la referencia (crane-v20.html) me lo preguntas antes: largos, masas y capacidades de cada
configuración. La tabla de cargas (C) y el plan de izaje tienen que entender cada configuración.
```

Para revisar: cada configuración nueva cambia la tabla de cargas como dicen sus datos.

---

## Fase 57: Llevar y montar las grúas grandes

```
Lee CLAUDE.md. Fase 57: las grúas grandes llegan por piezas.

1. Montaje de la LR 300 con una grúa auxiliar: orugas, superestructura, pluma por tramos y contrapeso (quedó pendiente
   en la fase 24).
2. Desmontaje al terminar y carga de las piezas en camiones (orden, pesos por camión, amarre).
3. Convoy por carretera: escolta, curvas cerradas y peso por eje (fase 24) con la grúa plegada.

Pregúntame las piezas de cada grúa (masas y medidas) que no estén en la referencia.
```

Para revisar: la LR 300 se monta pieza a pieza y queda lista para trabajar.

---

## Fase 58: Tu empresa y tu flota

```
Lee CLAUDE.md. Fase 58: que la flota sea tuya.

1. Pintura y nombre de la empresa en las grúas (colores, logotipo sencillo hecho en el juego).
2. Inspección antes del turno: neumáticos, cable, aceite, luces; lo que no se revisa puede fallar (averías de la
   fase 24).
3. Desgaste visible (fase 25): óxido, cable gastado, golpes en la chapa; el taller lo arregla.
4. Garaje: ver y comparar las grúas de la flota con su tabla de cargas.
```

Para revisar: una grúa propia con su pintura sale así en todos los niveles de la carrera.

---

## Fase 59: Formas de manejar

```
Lee CLAUDE.md. Fase 59: otras formas de manejar las grúas que ya existen.

1. Mando a distancia (radiocontrol): el operario a pie junto a la carga, con la cámara a su altura; se mueve por la
   obra con el teclado mientras maneja la grúa.
2. Doble mando en la cabina: palancas dibujadas que se mueven con los mandos (vista de cabina, fase 21).
3. Señales con las manos del jugador al señalero de otra grúa (en el tándem para dos, fase 30).
```

Para revisar: con el radiocontrol se termina un nivel sin subir a la cabina.

---

## Descartado (por ahora)

- **Grúas inventadas sin datos**: el bloque F espera los datos de Jesús.
- **Multijugador de más de dos**: hasta que la fase 41 (tándem en red) funcione.
