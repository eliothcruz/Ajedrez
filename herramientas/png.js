/* Leer y escribir PNG con lo que trae Node, sin librerías. Solo 8 bits por canal, RGB o RGBA, sin entrelazado. */
const fs = require('fs'), zlib = require('zlib');

function leer(archivo) {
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
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      px[o] = lin[x * n]; px[o + 1] = lin[x * n + 1]; px[o + 2] = lin[x * n + 2]; px[o + 3] = n === 4 ? lin[x * n + 3] : 255;
    }
    ant = lin;
  }
  return { W, H, px, conAlfa: n === 4 };
}

function escribir(archivo, W, H, px, conAlfa) {
  const trozo = (nombre, datos) => {
    const cab = Buffer.alloc(8); cab.writeUInt32BE(datos.length, 0); cab.write(nombre, 4, 'ascii');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([cab.subarray(4), datos])) >>> 0, 0);
    return Buffer.concat([cab, datos, crc]);
  };
  const n = conAlfa ? 4 : 3, ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = conAlfa ? 6 : 2;
  const crudo = Buffer.alloc(H * (W * n + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.copy(crudo, y * (W * n + 1) + 1 + x * n, (y * W + x) * 4, (y * W + x) * 4 + n);
  fs.writeFileSync(archivo, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(crudo, { level: 9 })), trozo('IEND', Buffer.alloc(0))]));
}

module.exports = { leer, escribir };
