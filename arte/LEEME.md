# Retratos de los jefes

- `arte/original/` guarda los retratos grandes tal como salieron (unos 1173 × 1341).
- `arte/*.png` son los que usa el juego: el mismo dibujo a su tamaño real de pixel art (unas 99 × 109 celdas,
  20 KB cada uno). Se ven igual y cargan rápido en el celular.

## Añadir o cambiar un retrato

1. Guarda la imagen grande en `arte/original/` con el nombre del jefe, por ejemplo `rey-topo.png`.
2. Corre `node herramientas/reducir.js rey-topo`. Mide sola la rejilla del dibujo y crea `arte/rey-topo.png`.
3. En `js/jefes.js`, el jefe apunta a ese archivo con `retrato: 'arte/rey-topo.png'`.

## Cómo debe ser la imagen

- Vertical, proporción 7:8, a sangre, sin texto ni marco.
- El jefe de frente, con la cara en la mitad superior. El tercio de abajo queda tapado por la mesa y el tablero.
- Pixel art grueso, con todos los cuadros del mismo tamaño: la herramienta necesita una rejilla regular.

## Qué más necesita un jefe para poder jugarse

En `js/jefes.js`, además del retrato:

- `ambiente`: qué zonas del retrato se mecen (`ondas`), sus luces, dónde destellan los ojos y qué partículas tiene
  (chispas, lluvia, luciérnagas, arena, burbujas). Todo va en fracciones de la imagen, de 0 a 1.
- `opciones` y `umbral`: su trampa y cuándo le conviene usarla.
- `tema`: los colores de su tablero, de sus piezas y de la mesa.

Y en `js/juego.js`, el efecto con que se ve su trampa.

## Cuerpos completos

`arte/cuerpos/<jefe>.png`: el jefe de pie, 256 x 256, fondo transparente y sin sombra ni piso. Los pies van en el
punto (128, 244). El juego lo anima solo (respira, se mece, ondea), así que basta una pose quieta. En la partida se muestra de la
cintura para arriba, sentado tras la mesa; cuánto se ve de cada jefe se ajusta en `CORTES` (`js/jefes.js`).
Falta el del Capitán del Mar: mientras no exista `arte/cuerpos/capitan.png`, se ve su retrato.

## Piezas del jugador

Las piezas con que empieza el jugador se modelan por código (marfil, oro y gema azul) al tamaño promedio de las de
los jefes. Si se prefiere un juego dibujado, debe seguir el mismo acomodo que las hojas de `arte/piezas/`.
