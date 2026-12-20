/* Prepara las piezas de cada jefe para el juego.

   Entrada:  arte/original/piezas/<jefe>.png   hoja de 1536 x 512: 6 columnas (rey, reina, alfil, caballo, torre, peón)
                                               y 2 filas (claras arriba, oscuras abajo), celdas de 256, fondo transparente.
   Salida:   arte/piezas/<jefe>.png            la misma hoja a la mitad (768 x 256): en el celular cada pieza mide
                                               unos 60 pixeles, así que carga más rápido y se ve igual.

   Uso:  node herramientas/piezas.js            (todas)
         node herramientas/piezas.js conde      (solo esa) */
const fs = require('fs'), path = require('path'), png = require('./png.js');
const ORIGEN = path.join(__dirname, '..', 'arte', 'original', 'piezas'), DESTINO = path.join(__dirname, '..', 'arte', 'piezas');

function mitad(nombre) {
  const img = png.leer(path.join(ORIGEN, nombre + '.png'));
  if (!img.conAlfa) throw new Error('la hoja no tiene fondo transparente');
  if (img.W !== 1536 || img.H !== 512) throw new Error('se esperaba 1536 x 512 y mide ' + img.W + ' x ' + img.H);
  const W = img.W / 2, H = img.H / 2, px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {           // promedio de 2 x 2, pesado por la transparencia
        const o = ((y * 2 + dy) * img.W + x * 2 + dx) * 4, al = img.px[o + 3];
        r += img.px[o] * al; g += img.px[o + 1] * al; b += img.px[o + 2] * al; a += al;
      }
      const o = (y * W + x) * 4;
      if (a) { px[o] = r / a; px[o + 1] = g / a; px[o + 2] = b / a; }
      px[o + 3] = a / 4;
    }
  fs.mkdirSync(DESTINO, { recursive: true });
  const salida = path.join(DESTINO, nombre + '.png');
  png.escribir(salida, W, H, px, true);
  console.log(nombre.padEnd(18) + W + 'x' + H + '   ' + (fs.statSync(salida).size / 1024).toFixed(0) + ' KB');
}

const pedidos = process.argv.slice(2);
const todos = fs.readdirSync(ORIGEN).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4));
for (const n of pedidos.length ? pedidos : todos) {
  try { mitad(n); } catch (e) { console.log(n.padEnd(18) + 'ERROR: ' + e.message); process.exitCode = 1; }
}
