/* Convierte los retratos grandes (arte/original/*.png, ~1173x1341) a su tamaño real de pixel art (~99x109),
   un pixel por celda. El juego usa los pequeños: se ven igual y pesan cientos de veces menos.

   Uso:  node herramientas/reducir.js            (todos)
         node herramientas/reducir.js conde      (solo ese)

   Cómo funciona: mide la rejilla del dibujo (cada cuántos pixeles cambia el color) y toma el color del centro
   de cada celda. No usa librerías: lee y escribe PNG con lo que trae Node. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ORIGEN = path.join(__dirname, '..', 'arte', 'original'), DESTINO = path.join(__dirname, '..', 'arte');

function leerPNG(archivo) {
  const b = fs.readFileSync(archivo);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error('no es PNG');
  let p = 8, W = 0, H = 0, tipo = 0, bits = 0, entrelazado = 0;
  const idat = [];
  while (p < b.length) {
    const largo = b.readUInt32BE(p), nombre = b.toString('ascii', p + 4, p + 8), datos = b.subarray(p + 8, p + 8 + largo);
    if (nombre === 'IHDR') { W = datos.readUInt32BE(0); H = datos.readUInt32BE(4); bits = datos[8]; tipo = datos[9]; entrelazado = datos[12]; }
    else if (nombre === 'IDAT') idat.push(datos);
    else if (nombre === 'IEND') break;
    p += 12 + largo;
  }
  if (bits !== 8 || entrelazado || (tipo !== 2 && tipo !== 6)) throw new Error('formato de PNG no soportado (bits ' + bits + ', tipo ' + tipo + ')');
  const n = tipo === 6 ? 4 : 3, fila = W * n, crudo = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(W * H * 4);
  let ant = Buffer.alloc(fila);
  for (let y = 0; y < H; y++) {
    const f = crudo[y * (fila + 1)], lin = Buffer.from(crudo.subarray(y * (fila + 1) + 1, (y + 1) * (fila + 1)));
    for (let i = 0; i < fila; i++) {
      const a = i >= n ? lin[i - n] : 0, bb = ant[i], c = i >= n ? ant[i - n] : 0;
      let v = lin[i];
      if (f === 1) v += a;
      else if (f === 2) v += bb;
      else if (f === 3) v += (a + bb) >> 1;
      else if (f === 4) { const q = a + bb - c, pa = Math.abs(q - a), pb = Math.abs(q - bb), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? bb : c; }
      lin[i] = v & 255;
    }
    for (let x = 0; x < W; x++) { px[(y * W + x) * 4] = lin[x * n]; px[(y * W + x) * 4 + 1] = lin[x * n + 1]; px[(y * W + x) * 4 + 2] = lin[x * n + 2]; px[(y * W + x) * 4 + 3] = 255; }
    ant = lin;
  }
  return { W, H, px };
}

function escribirPNG(archivo, W, H, px) {
  const trozo = (nombre, datos) => {
    const cab = Buffer.alloc(8); cab.writeUInt32BE(datos.length, 0); cab.write(nombre, 4, 'ascii');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([cab.subarray(4), datos])) >>> 0, 0);
    return Buffer.concat([cab, datos, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const crudo = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.copy(crudo, y * (W * 3 + 1) + 1 + x * 3, (y * W + x) * 4, (y * W + x) * 4 + 3);
  fs.writeFileSync(archivo, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(crudo, { level: 9 })), trozo('IEND', Buffer.alloc(0))]));
}

/* Tamaño de celda y dónde empieza la rejilla, en cada dirección: el periodo que mejor explica dónde cambian los colores. */
function medir({ W, H, px }) {
  const ex = new Float64Array(W), ey = new Float64Array(H);
  const dif = (a, b) => Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]);
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W - 1; x++) ex[x] += dif((y * W + x) * 4, (y * W + x + 1) * 4);
  for (let x = 0; x < W; x += 2) for (let y = 0; y < H - 1; y++) ey[y] += dif((y * W + x) * 4, ((y + 1) * W + x) * 4);
  const periodo = e => {
    let mejor = [0, 12, 0];
    for (let p = 9; p <= 16; p += 0.005) {
      let re = 0, im = 0;
      for (let i = 0; i < e.length; i++) { const a = 2 * Math.PI * i / p; re += e[i] * Math.cos(a); im += e[i] * Math.sin(a); }
      const m = Math.hypot(re, im);
      if (m > mejor[0]) mejor = [m, p, ((Math.atan2(im, re) / (2 * Math.PI)) * p + p) % p];
    }
    return mejor;
  };
  const [, pX, fX] = periodo(ex), [, pY, fY] = periodo(ey);
  return { pX, fX: fX + 0.5, pY, fY: fY + 0.5 };       // el cambio de color queda medio pixel después del índice
}

function reducir(nombre) {
  const img = leerPNG(path.join(ORIGEN, nombre + '.png')), g = medir(img);
  /* centros de celda: los bordes parciales entran solo si se ve al menos un tercio de la celda */
  const centros = (f, p, largo) => {
    const out = [];
    for (let c = f - p / 2; c - p / 2 < largo; c += p) { if (c + p / 2 > 0) out.push(c); }
    for (let c = f - 1.5 * p; c + p / 2 > 0; c -= p) out.unshift(c);
    return out.filter(c => Math.min(c + p / 2, largo) - Math.max(c - p / 2, 0) >= p / 3);
  };
  const xs = centros(g.fX, g.pX, img.W), ys = centros(g.fY, g.pY, img.H), W = xs.length, H = ys.length, px = Buffer.alloc(W * H * 4);
  const lim = (v, m) => Math.min(m - 1, Math.max(0, Math.round(v)));
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      let R = 0, G = 0, B = 0;
      for (const [ox, oy] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]]) {
        const a = (lim(ys[r] + oy, img.H) * img.W + lim(xs[c] + ox, img.W)) * 4;
        R += img.px[a]; G += img.px[a + 1]; B += img.px[a + 2];
      }
      const o = (r * W + c) * 4; px[o] = R / 5; px[o + 1] = G / 5; px[o + 2] = B / 5; px[o + 3] = 255;
    }
  const salida = path.join(DESTINO, nombre + '.png');
  escribirPNG(salida, W, H, px);
  console.log(nombre.padEnd(18) + (W + 'x' + H).padEnd(9) + 'celda ' + g.pX.toFixed(2) + ' x ' + g.pY.toFixed(2) + '   ' + (fs.statSync(salida).size / 1024).toFixed(1) + ' KB');
}

const pedidos = process.argv.slice(2);
const todos = fs.readdirSync(ORIGEN).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4));
for (const n of pedidos.length ? pedidos : todos) {
  try { reducir(n); } catch (e) { console.log(n.padEnd(18) + 'ERROR: ' + e.message); process.exitCode = 1; }
}
