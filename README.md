# Reyes Tramposos

Ajedrez de uno contra uno, en el navegador, contra jefes que hacen trampa. Cada jefe tiene su propio poder
y lo usa cuando le conviene, no al azar.

- El escenario es el retrato en pixel art del jefe, que se mueve un poco.
- El tablero y las piezas van en 3D sobre la mesa.
- Hay cinco niveles de dificultad.

## Cómo jugar

En Windows, doble clic en `jugar.bat` (necesita Python instalado e internet). Se abre en el navegador.

De otra forma: sirve esta carpeta con cualquier servidor web local y abre `index.html`.

## Qué hay en cada carpeta

- `js/motor.js`: las reglas del ajedrez y el rival.
- `js/jefes.js`: los jefes, sus trampas y los niveles.
- `js/juego.js`: lo que se ve y cómo transcurre la partida.
- `arte/`: los retratos de los jefes. `arte/LEEME.md` explica cómo debe ser cada imagen.
- `pruebas/`: comprobaciones de las reglas y de las trampas (`node pruebas/motor.prueba.js`).

## Estado

Prototipo. Jefe jugable: Capitán del Mar. Rey de Piedra y Rey Cuervo están programados pero bloqueados
hasta tener su retrato.
