# Reyes Tramposos

Ajedrez de uno contra uno, en el navegador, contra jefes que hacen trampa. Cada jefe tiene su propio poder
y lo usa cuando le conviene, no al azar. Pensado para celular en vertical.

Se juega en: https://eliothcruz.github.io/Ajedrez/

- El escenario es el retrato en pixel art del jefe, que se mueve: tentáculos, llamas, lluvia, luciérnagas.
- El tablero y las piezas van en 3D sobre la mesa.
- Los efectos de las trampas se dibujan con la misma rejilla de pixeles que el retrato.
- Hay cinco niveles de dificultad.

## Jefes que ya se pueden jugar

| Jefe | Trampa |
|---|---|
| Capitán del Mar | Un tentáculo cambia uno de sus peones por un alfil |
| Diablo de Arena | Una tormenta esconde sus piezas en medio tablero |
| Rey de Piedra | Convierte en piedra una pieza tuya |
| El Conde | Sus murciélagos se llevan un peón tuyo a su bando |
| Rey Cuervo | Sus cuervos mueven una pieza extra |
| Rey del Bosque | Hace crecer raíces que cierran el paso |
| Rey del Inframundo | Revive una pieza capturada |
| El Relojero | Deshace tu última jugada |
| Bruja del Pantano | Intercambia dos piezas tuyas |
| La Sirena | Su canto arrastra una pieza tuya hacia ella |

Los otros quince ya tienen retrato y piezas, y aparecen como "Próximamente".

## La arena

En la partida el jefe está sentado al otro lado del tablero, como un rival de verdad: se le ve de la cintura para
arriba y la mesa le tapa el resto. Respira, se mece, le ondea la ropa, se sacude cuando le comes una pieza y se
inclina sobre el tablero cuando hace trampa. Detrás va su lugar, no su retrato: el desierto, la ciudadela, el castillo, el bosque…
(`js/fondos.js` los pinta pixel a pixel). El jefe y su fondo ocupan un cuadro del ancho de la pantalla y el tablero
queda debajo. El Capitán aún no tiene cuerpo completo y se sigue viendo en retrato.

Cada jefe tiene su suelo (tablones, arena, losas, alfombra, musgo, placas de metal, lodo), cosas regadas alrededor
del tablero y partículas en el aire. Todo eso se define en `ARENAS`, dentro de `js/jefes.js`.

## Recompensas

Cada jefe juega con sus propias piezas. Tú empiezas con unas básicas y, al vencerlo, te llevas:

| Le ganas en | Te llevas |
|---|---|
| Muy fácil | Nada: es para practicar |
| Fácil | Sus piezas |
| Normal | Sus piezas y su poder |
| Difícil o Complicadísimo | Lo anterior, y ese poder carga más rápido |

Antes de cada partida eliges qué piezas y qué poder llevas (uno). El poder se carga con tus turnos y se usa
con el botón que aparece bajo el tablero. El avance se guarda en el navegador de cada aparato.

## Cómo abrirlo en la compu

En Windows, doble clic en `jugar.bat` (necesita Python instalado e internet).

## Qué hay en cada carpeta

- `js/motor.js`: las reglas del ajedrez y el rival.
- `js/jefes.js`: los jefes, su ambiente, sus trampas y los niveles.
- `js/juego.js`: lo que se ve y cómo transcurre la partida.
- `arte/`: los retratos. `arte/LEEME.md` explica cómo añadir uno.
- `arte/piezas/`: una hoja de piezas por jefe (claras arriba, oscuras abajo).
- `arte/cuerpos/`: el jefe de cuerpo completo (256 x 256, fondo transparente, pies en el punto 0.5, 0.953).
- `herramientas/reducir.js`: pasa un retrato grande a su tamaño real de pixel art.
- `herramientas/piezas.js`: prepara las hojas de piezas para el juego.
- `pruebas/`: comprobaciones de las reglas y de las trampas (`node pruebas/jefes.prueba.js`).
