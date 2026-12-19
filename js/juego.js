/* Reyes Tramposos: lo que se ve y cómo transcurre la partida.

   - El escenario es vertical y llena la pantalla (pensado para celular). Arriba, el retrato del jefe en pixel art,
     que se mueve; abajo, la mesa con el tablero y las piezas en 3D.
   - Todo lo que es pixel art (retrato, partículas, efectos de las trampas) se dibuja sobre la MISMA rejilla de
     celdas que el retrato, para que nada desentone.
   - El 3D se dibuja a baja resolución y se amplía sin suavizar. */
(function () {
  'use strict';
  const M = window.Motor, J = window.Jefes;
  const $ = id => document.getElementById(id);
  const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
  const ANCHO_LOGICO = 440;                 // pixeles de ancho con que se dibuja el 3D
  const ASPECTO = 0.7;                      // encuadre base de la cámara (ancho / alto); lo que sobra de alto es más mesa

  let T, renderer, scene, camera, rayo, luzCalida;
  let st = null, jefe = null, carga = 0, espera = 0, bloqueado = true, terminado = false, partida = 0;
  let nivel = 1, elegido = null;
  let sel = -1, movsSel = [];
  let niebla = null, caidas = [], antes = null, vetada = null;      // estado de las trampas
  let agitacion = 0, enojoHasta = 0;
  const piezas = new Array(64).fill(null);
  const geos = {}, mats = {};
  let marcas = [], marcaSel, marcasUlt = [];
  const anims = [];

  /* ---------- utilidades ---------- */
  const px = sq => (sq & 7) - 3.5;
  const pz = sq => 3.5 - (sq >> 3);
  const suave = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const terna = s => s.split(',').map(Number);
  const azar = (a, b) => a + Math.random() * (b - a);
  let lento = 1;                                  // solo para pruebas: alarga las animaciones
  function anim(ms, fn) { return new Promise(res => anims.push({ t0: performance.now(), ms: ms * lento, fn, res })); }
  const pausa = ms => anim(ms, () => {});
  const enojar = ms => { enojoHasta = performance.now() + ms; };

  /* =====================================================================
     EL RETRATO: una imagen pequeña, un pixel por celda. Cada fotograma se
     vuelve a pintar moviendo unas celdas en las zonas que se mecen y
     añadiendo partículas y destellos.
     ===================================================================== */
  let ret = null;
  const motas = [];

  function cargarRetrato(j) {
    ret = null; motas.length = 0;
    const fondo = $('fondo');
    fondo.querySelectorAll('.luz').forEach(e => e.remove());
    const lr = $('retrato');
    lr.getContext('2d').clearRect(0, 0, lr.width, lr.height);
    return new Promise(resolver => {
      const im = new Image();
      im.onload = () => {
        if (jefe !== j) { resolver(); return; }
        const cols = im.naturalWidth, rows = im.naturalHeight;
        lr.width = cols; lr.height = rows;
        Object.assign(lr.style, { left: '0', top: '0', width: '100%', height: '100%' });
        const ctx = lr.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(im, 0, 0);
        const base = new Uint8ClampedArray(ctx.getImageData(0, 0, cols, rows).data);
        const a = j.ambiente || {};
        ret = {
          de: j.id, cols, rows, base, ctx, img: ctx.createImageData(cols, rows), ultimo: 0, fase: 0,
          ondas: (a.ondas || []).map(o => ({ cx: o.x * cols, cy: o.y * rows, rx: o.rx * cols, ry: o.ry * rows, ax: o.ax, ay: o.ay, vel: o.vel, fase: o.fase })),
          ojos: (a.ojos || []).map(o => ({ x0: Math.floor(o.x * cols), y0: Math.floor(o.y * rows), x1: Math.ceil((o.x + o.w) * cols), y1: Math.ceil((o.y + o.h) * rows) })),
          emisores: (a.emisores || []).map(e => Object.assign({}, e, { x: e.x * cols, y: e.y * rows, w: e.w * cols, h: e.h * rows, colores: e.colores.map(terna) }))
        };
        for (const l of a.luces || []) {
          const d = document.createElement('div');
          d.className = 'luz ' + l.ritmo;
          Object.assign(d.style, { left: l.x * 100 + '%', top: l.y * 100 + '%', width: l.tam * 100 + '%',
            background: 'radial-gradient(circle, rgba(' + l.color + ',.5) 0%, rgba(' + l.color + ',.16) 40%, transparent 70%)' });
          fondo.appendChild(d);
        }
        ajustarGarra();
        pintarRetrato(performance.now(), true);
        resolver();
      };
      im.onerror = () => resolver();
      im.src = j.retrato;
    });
  }

  /* El lienzo de los efectos cubre todo el escenario con la misma rejilla del retrato. */
  function ajustarGarra() {
    if (!ret) return;
    const r = $('escenario').getBoundingClientRect();
    if (!r.width) return;
    const altoFondo = r.width * 8 / 7, filas = Math.ceil(ret.rows * r.height / altoFondo), lg = $('garra');
    if (lg.width !== ret.cols || lg.height !== filas) { lg.width = ret.cols; lg.height = filas; }
    Object.assign(lg.style, { left: '0', top: '0', width: '100%', height: (filas / ret.rows) * altoFondo + 'px' });
    ret.filasGarra = filas; ret.ctxGarra = lg.getContext('2d'); ret.imgGarra = ret.ctxGarra.createImageData(ret.cols, filas);
    ret.porFila = altoFondo / ret.rows / r.height;         // fracción del alto del escenario que ocupa una fila
  }

  function pintarRetrato(ahora, forzar) {
    if (!ret || (!forzar && ahora - ret.ultimo < 120)) return;      // unos 8 dibujos por segundo, como animación de pixel art
    const dt = Math.min(0.3, (ahora - ret.ultimo) / 1000) || 0.12;
    ret.ultimo = ahora;
    const enojado = ahora < enojoHasta, ag = Math.max(agitacion, enojado ? 1 : 0);
    ret.fase += dt * (1 + 1.6 * ag);
    const { cols, rows, base } = ret, out = ret.img.data, t = ret.fase, fuerza = 1 + 0.6 * ag;
    out.set(base);
    for (const o of ret.ondas) {
      const x0 = Math.max(0, Math.floor(o.cx - o.rx)), x1 = Math.min(cols - 1, Math.ceil(o.cx + o.rx));
      const y0 = Math.max(0, Math.floor(o.cy - o.ry)), y1 = Math.min(rows - 1, Math.ceil(o.cy + o.ry));
      for (let r = y0; r <= y1; r++)
        for (let c = x0; c <= x1; c++) {
          const u = (c + .5 - o.cx) / o.rx, v = (r + .5 - o.cy) / o.ry, w = 1 - u * u - v * v;      // 1 en el centro, 0 en el borde
          if (w <= 0) continue;
          const f = o.vel * t + o.fase + r * 0.22 - c * 0.1;
          const dx = Math.round(o.ax * fuerza * w * Math.sin(f)), dy = Math.round(o.ay * fuerza * w * Math.cos(f * 0.8 + 1));
          if (!dx && !dy) continue;
          const sc = Math.min(cols - 1, Math.max(0, c - dx)), sr = Math.min(rows - 1, Math.max(0, r - dy));
          const s = (sr * cols + sc) * 4, q = (r * cols + c) * 4;
          out[q] = base[s]; out[q + 1] = base[s + 1]; out[q + 2] = base[s + 2];
        }
    }
    /* partículas de un pixel */
    for (const e of ret.emisores) {
      let n = e.ritmo * (1 + ag);
      n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      while (n-- > 0) {
        const p = { x: e.x + Math.random() * e.w, y: e.y + Math.random() * e.h, vida: azar(e.vida[0], e.vida[1]), col: e.colores, tipo: e.tipo, s: Math.random() * 6 };
        p.vida0 = p.vida;
        if (e.tipo === 'sube') { p.vx = azar(-.15, .15); p.vy = e.lento ? azar(-.3, -.12) : azar(-.85, -.4); }
        else if (e.tipo === 'cae') { p.vx = e.vx; p.vy = e.vy * azar(.8, 1.2); }
        else if (e.tipo === 'viento') { p.vx = e.vx * azar(.7, 1.4); p.vy = azar(-.1, .1); }
        else { p.vx = azar(-.12, .12); p.vy = azar(-.1, .06); }
        motas.push(p);
      }
    }
    for (let i = motas.length - 1; i >= 0; i--) {
      const p = motas[i];
      p.x += p.vx + (p.tipo === 'sube' || p.tipo === 'viento' ? Math.sin(t * 3 + p.s) * .25 : 0); p.y += p.vy; p.vida--;
      const c = Math.round(p.x), r = Math.round(p.y);
      if (p.vida <= 0 || c < 0 || r < 0 || c >= cols || r >= rows) { motas.splice(i, 1); continue; }
      if (p.tipo === 'flota' && ((p.vida + p.s) | 0) % 5 === 0) continue;                       // parpadea
      const col = p.col[Math.min(p.col.length - 1, Math.floor((1 - p.vida / p.vida0) * p.col.length))], q = (r * cols + c) * 4;
      out[q] = col[0]; out[q + 1] = col[1]; out[q + 2] = col[2];
      if (p.tipo === 'cae' && r > 0) { const q2 = q - cols * 4; out[q2] = (out[q2] + col[0]) >> 1; out[q2 + 1] = (out[q2 + 1] + col[1]) >> 1; out[q2 + 2] = (out[q2 + 2] + col[2]) >> 1; }
    }
    /* los ojos (y lo que brille en esas zonas) destellan de vez en cuando, y siempre que el jefe está por hacer trampa */
    if (ag > 0.4 || Math.sin(t * 2.3) > 0.8)
      for (const o of ret.ojos)
        for (let r = o.y0; r < o.y1; r++)
          for (let c = o.x0; c < o.x1; c++) {
            const q = (r * cols + c) * 4;
            if (Math.max(out[q], out[q + 1], out[q + 2]) < 150) continue;
            out[q] += (255 - out[q]) * .6; out[q + 1] += (255 - out[q + 1]) * .6; out[q + 2] += (255 - out[q + 2]) * .6;
          }
    ret.ctx.putImageData(ret.img, 0, 0);
    if (luzCalida) luzCalida.intensity = 24 + Math.random() * 9 + ag * 10;
  }

  /* =====================================================================
     EFECTOS EN PIXEL ART sobre todo el escenario (misma rejilla del retrato)
     ===================================================================== */
  const capas = [];
  function agregarCapa(fn) { capas.push(fn); return () => { const i = capas.indexOf(fn); if (i >= 0) capas.splice(i, 1); }; }

  function pintarGarra(ahora) {
    if (!ret || !ret.ctxGarra) return;
    if (!capas.length) { if (ret.sucia) { ret.ctxGarra.clearRect(0, 0, ret.cols, ret.filasGarra); ret.sucia = false; } return; }
    const cols = ret.cols, rows = ret.filasGarra, o = ret.imgGarra.data;
    o.fill(0);
    const pix = (q, r, c) => {
      q = Math.floor(q); r = Math.floor(r);
      if (q < 0 || r < 0 || q >= cols || r >= rows) return;
      const i = (r * cols + q) * 4; o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = 255;
    };
    for (const capa of capas.slice()) capa(pix, ahora / 1000, cols, rows);
    ret.ctxGarra.putImageData(ret.imgGarra, 0, 0);
    ret.sucia = true;
  }

  /* Un punto del tablero 3D, o una fracción del retrato, pasados a celdas. */
  function celdaDe(x, y, z) {
    const v = new T.Vector3(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * ret.cols, y: ((1 - v.y) / 2) / ret.porFila };
  }
  const celdaCasilla = (sq, alto) => celdaDe(px(sq), alto === undefined ? 0.7 : alto, pz(sq));
  const celdaRetrato = (fx, fy) => ({ x: fx * ret.cols, y: fy * ret.rows });

  /* Un puñado de partículas que salen de un punto y se apagan solas. */
  function rafaga(cx, cy, n, colores, o) {
    o = o || {};
    const ps = [];
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, v = azar(o.vmin || .2, o.vmax || 1);
      ps.push({ x: cx + azar(-1, 1) * (o.radio || 1), y: cy + azar(-1, 1) * (o.radio || 1), vx: Math.cos(ang) * v + (o.vx || 0), vy: Math.sin(ang) * v + (o.vy || 0), vida: azar(o.vida || 10, (o.vida || 10) * 2) });
      ps[i].vida0 = ps[i].vida;
    }
    let ultimo = 0;
    const quitar = agregarCapa((pix, t) => {
      const paso = t - ultimo > 0.05;
      if (paso) ultimo = t;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        if (paso) { p.x += p.vx; p.y += p.vy; p.vy += o.gravedad || 0; p.vida--; }
        if (p.vida <= 0) { ps.splice(i, 1); continue; }
        pix(p.x, p.y, colores[Math.min(colores.length - 1, Math.floor((1 - p.vida / p.vida0) * colores.length))]);
      }
      if (!ps.length) quitar();
    });
  }

  /* Un ave o murciélago de 5x3 celdas, con dos posturas de aleteo. */
  const AVE = [['#...#', '.###.', '..#..'], ['.....', '.###.', '#.#.#']];
  function ave(pix, x, y, postura, color, ojo) {
    AVE[postura & 1].forEach((fila, j) => [...fila].forEach((ch, i) => { if (ch === '#') pix(x - 2 + i, y - 1 + j, color); }));
    if (ojo) pix(x, y, ojo);
  }

  function rellenar(pts, fn) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    for (let r = Math.floor(y0); r <= y1; r++) {
      const cortes = [], cy = r + .5;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[i], b = pts[j];
        if ((a.y > cy) !== (b.y > cy)) cortes.push(a.x + (cy - a.y) * (b.x - a.x) / (b.y - a.y));
      }
      cortes.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cortes.length; k += 2) for (let q = Math.floor(cortes[k]); q < cortes[k + 1]; q++) fn(q, r);
    }
  }

  /* El tentáculo del Capitán, con los colores y el trazo de los de su retrato. k = cuánto ha salido (0 a 1). */
  function capaTentaculo(dat) {
    return (pix, t, cols, rows) => {
      const k = dat.k;
      if (k <= 0.03) return;
      const pal = dat.pal, N = 110, n = Math.max(3, Math.round(N * k));
      const quien = new Int16Array(cols * rows).fill(-1), cerca = new Float32Array(cols * rows).fill(9), pts = [];
      for (let s = 0; s < n; s++) {
        const u = s / (N - 1), v = 1 - u;
        let x = v * v * dat.a.x + 2 * u * v * dat.c.x + u * u * dat.b.x, y = v * v * dat.a.y + 2 * u * v * dat.c.y + u * u * dat.b.y;
        let tx = 2 * v * (dat.c.x - dat.a.x) + 2 * u * (dat.b.x - dat.c.x), ty = 2 * v * (dat.c.y - dat.a.y) + 2 * u * (dat.b.y - dat.c.y);
        const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const onda = Math.sin(u * 9 - t * 7) * 1.3 * Math.sin(Math.PI * u);
        x += -ty * onda; y += tx * onda;
        pts.push({ x, y, r: 6 - 3.6 * u, nx: -ty, ny: tx });
      }
      pts.forEach((p, s) => {
        for (let r = Math.floor(p.y - p.r); r <= p.y + p.r; r++)
          for (let q = Math.floor(p.x - p.r); q <= p.x + p.r; q++) {
            if (q < 0 || r < 0 || q >= cols || r >= rows) continue;
            const d = Math.hypot(q + .5 - p.x, r + .5 - p.y) / p.r;
            if (d <= 1 && d < cerca[r * cols + q]) { cerca[r * cols + q] = d; quien[r * cols + q] = s; }
          }
      });
      const fuera = (q, r) => q < 0 || r < 0 || q >= cols || r >= rows || quien[r * cols + q] < 0;
      const borde = (q, r) => fuera(q + 1, r) || fuera(q - 1, r) || fuera(q, r + 1) || fuera(q, r - 1);
      for (let r = 0; r < rows; r++)
        for (let q = 0; q < cols; q++) {
          const s = quien[r * cols + q];
          if (s < 0) continue;
          if (borde(q, r)) { pix(q, r, pal.contorno); continue; }
          const p = pts[s], luz = ((q + .5 - p.x) * 0.45 + (r + .5 - p.y) * 0.8) / p.r;
          pix(q, r, luz > 0.38 ? pal.sombra : luz < -0.5 ? pal.luz : pal.cuerpo);
        }
      let tramo = 0;
      for (let s = 1; s < n; s++) {
        const p = pts[s];
        tramo += Math.hypot(p.x - pts[s - 1].x, p.y - pts[s - 1].y);
        if (tramo < p.r * 1.25 + 1.6) continue;
        tramo = 0;
        const lado = p.ny >= 0 ? 1 : -1, cx = p.x + p.nx * lado * p.r * 0.18, cy = p.y + p.ny * lado * p.r * 0.18, rs = Math.max(0.8, p.r * 0.42);
        for (let r = Math.floor(cy - rs); r <= cy + rs; r++)
          for (let q = Math.floor(cx - rs); q <= cx + rs; q++) {
            if (fuera(q, r) || borde(q, r)) continue;
            const d = Math.hypot(q + .5 - cx, r + .5 - cy);
            if (d <= rs) pix(q, r, d < rs * 0.42 && rs > 1.3 ? pal.ventosaCentro : pal.ventosa);
          }
      }
    };
  }

  /* La tormenta del Diablo de Arena: nubes de arena sobre medio tablero. */
  const ARENA = [[226, 190, 120], [186, 146, 84], [140, 104, 58]];
  const enNiebla = sq => !!niebla && (niebla.zona === 'izq' ? (sq & 7) < 4 : (sq & 7) >= 4);
  function ponerNiebla() {
    if (!ret || !niebla || niebla.quitar) return;
    const z = niebla;
    z.quitar = agregarCapa((pix, t) => {
      const x0 = z.zona === 'izq' ? -4.1 : 0, x1 = z.zona === 'izq' ? 0 : 4.1;
      const pts = [celdaDe(x0, 0, 4.1), celdaDe(x1, 0, 4.1), celdaDe(x1, 1.5, -4.1), celdaDe(x0, 1.5, -4.1)];
      rellenar(pts, (q, r) => {
        const v = Math.sin(q * 0.5 + t * 2.2 + Math.sin(r * 0.35 + t)) * 0.5 + Math.sin(r * 0.7 - t * 1.4 + q * 0.15) * 0.5;
        if (((q + r + Math.floor(t * 4)) & 1) === 0 && v < -0.1) return;        // huecos por donde se entrevén tus piezas
        pix(q, r, v > 0.35 ? ARENA[0] : v > -0.2 ? ARENA[1] : ARENA[2]);
      });
    });
  }
  function quitarNiebla() { if (niebla && niebla.quitar) niebla.quitar(); niebla = null; }

  /* =====================================================================
     EL TABLERO Y LAS PIEZAS EN 3D
     ===================================================================== */
  const PERFIL = {
    peon: [[0, 0], [.33, 0], [.34, .07], [.27, .12], [.15, .20], [.12, .37], [.19, .42], [.12, .47], [.21, .57], [.23, .67], [.19, .78], [.09, .85], [0, .87]],
    torre: [[0, 0], [.37, 0], [.37, .09], [.28, .14], [.22, .22], [.20, .54], [.28, .59], [.29, .85], [.22, .85], [.22, .75], [0, .75]],
    alfil: [[0, 0], [.36, 0], [.37, .08], [.28, .14], [.16, .24], [.12, .57], [.21, .62], [.13, .68], [.19, .79], [.21, .91], [.15, 1.04], [.05, 1.13], [.09, 1.18], [.05, 1.23], [0, 1.24]],
    dama: [[0, 0], [.39, 0], [.39, .09], [.30, .15], [.18, .28], [.13, .73], [.23, .79], [.14, .84], [.20, .98], [.26, 1.16], [.19, 1.19], [.12, 1.14], [.07, 1.25], [.10, 1.31], [.06, 1.37], [0, 1.38]],
    rey: [[0, 0], [.39, 0], [.39, .09], [.30, .15], [.19, .28], [.14, .79], [.24, .85], [.15, .90], [.20, 1.03], [.25, 1.22], [.16, 1.25], [0, 1.25]],
    baseCaballo: [[0, 0], [.37, 0], [.37, .09], [.29, .14], [.23, .22], [.23, .28], [0, .28]],
    cabezaCaballo: [[-.18, .26], [-.23, .55], [-.14, .86], [-.03, 1.04], [.05, 1.12], [.07, 1.01], [.22, .88], [.31, .72], [.27, .64], [.11, .68], [.05, .62], [.18, .44], [.20, .26]]
  };
  const torno = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 24);

  function crearGeometrias() {
    geos[M.P] = [torno(PERFIL.peon)];
    geos[M.R] = [torno(PERFIL.torre)];
    geos[M.B] = [torno(PERFIL.alfil)];
    geos[M.Q] = [torno(PERFIL.dama)];
    const c1 = new T.BoxGeometry(.09, .30, .09); c1.translate(0, 1.39, 0);
    const c2 = new T.BoxGeometry(.25, .09, .09); c2.translate(0, 1.42, 0);
    geos[M.K] = [torno(PERFIL.rey), c1, c2];
    const forma = new T.Shape();
    PERFIL.cabezaCaballo.forEach((p, i) => (i ? forma.lineTo(p[0], p[1]) : forma.moveTo(p[0], p[1])));
    const cabeza = new T.ExtrudeGeometry(forma, { depth: .22, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 1 });
    cabeza.translate(0, 0, -.11);
    geos[M.N] = [torno(PERFIL.baseCaballo), cabeza];
    /* raíces del Rey del Bosque: tres brotes torcidos y un montón de tierra */
    const brote = (r, h, giroZ, giroY, x, z) => { const g = new T.ConeGeometry(r, h, 6); g.translate(0, h / 2, 0); g.rotateZ(giroZ); g.rotateY(giroY); g.translate(x, 0, z); return g; };
    const monton = new T.SphereGeometry(.34, 7, 5); monton.scale(1.2, .35, 1.2); monton.translate(0, .06, 0);
    geos.raiz = [brote(.17, .85, .32, 0, -.12, .05), brote(.14, .66, -.5, 1, .15, -.1), brote(.12, .52, .45, 2.4, .02, .2), monton];
    geos.moneda = new T.CylinderGeometry(.3, .3, .1, 10);
  }

  function conContorno(g, geo, mat) {
    const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m);
    const b = new T.Mesh(geo, mats.contorno); b.userData.contorno = true; g.add(b);
  }

  function crearPieza(code, sq) {
    const g = new T.Group();
    if (code === M.OBST) {
      geos.raiz.forEach(geo => conContorno(g, geo, mats.raiz));
      g.rotation.y = (sq * 1.7) % 6.28;
    } else {
      const t = M.tipo(code), c = M.color(code);
      for (const geo of geos[t]) conContorno(g, geo, c === 0 ? mats.jugador : mats.jefe);
      if (t === M.N) g.rotation.y = c === 0 ? 0.5 : Math.PI + 0.5;      // de perfil, girado un poco hacia el rival
    }
    g.userData = { code, piedra: false, sq };
    g.position.set(px(sq), 0, pz(sq));
    scene.add(g);
    return g;
  }

  function ponerPiedra(g, si) {
    if (g.userData.code === M.OBST || g.userData.piedra === si) return;
    g.userData.piedra = si;
    const mat = si ? mats.piedra : (M.color(g.userData.code) === 0 ? mats.jugador : mats.jefe);
    g.children.forEach(ch => { if (!ch.userData.contorno) ch.material = mat; });
  }

  /* Deja las piezas 3D exactamente como dice el estado de la partida. */
  function sincronizar() {
    for (let sq = 0; sq < 64; sq++) {
      const code = st.b[sq];
      let g = piezas[sq];
      if (g && g.userData.code !== code) { scene.remove(g); piezas[sq] = g = null; }
      if (code && !g) g = piezas[sq] = crearPieza(code, sq);
      if (g) {
        g.userData.sq = sq;
        g.position.set(px(sq), 0, pz(sq));
        g.scale.set(1, 1, 1);
        ponerPiedra(g, st.stone[sq] > 0);
        g.visible = !(code !== M.OBST && M.color(code) === 1 && enNiebla(sq));       // la tormenta esconde las piezas del jefe
      }
    }
    marcasUlt.forEach(m => { if (m.visible && enNiebla(m.userData.sq)) m.visible = false; });
  }

  function texturaPixel(ancho, alto, pintar, repX, repY) {
    const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
    pintar(c.getContext('2d'), ancho, alto);
    const t = new T.CanvasTexture(c);
    t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace;
    if (repX) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repX, repY); }
    return t;
  }

  function crearEscena() {
    renderer = new T.WebGLRenderer({ canvas: $('escena'), antialias: false, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(50, ASPECTO, 0.1, 100);
    camera.position.set(0, 11.5, 13.2);
    camera.lookAt(0, 4.15, 0.1);
    camera.updateMatrixWorld();
    rayo = new T.Raycaster();

    scene.add(new T.HemisphereLight(0xbcd2ff, 0x1a2238, 0.85));
    const sol = new T.DirectionalLight(0xfff1dc, 1.25);
    sol.position.set(-5, 11, 7);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -9, near: 1, far: 34 });
    sol.shadow.bias = -0.001;
    scene.add(sol);
    luzCalida = new T.PointLight(0xffa040, 30, 16, 1.6);     // la luz propia del lugar de cada jefe
    luzCalida.position.set(-6, 3, -4.5);
    scene.add(luzCalida);

    /* sombreado en seis tonos: ni liso como dibujo animado ni brillante como plástico */
    const pasos = new T.DataTexture(new Uint8Array([60, 100, 140, 180, 220, 255]), 6, 1, T.RedFormat);
    pasos.minFilter = pasos.magFilter = T.NearestFilter; pasos.needsUpdate = true;
    const toon = extra => new T.MeshToonMaterial(Object.assign({ gradientMap: pasos }, extra));
    mats.jugador = toon(); mats.jefe = toon(); mats.piedra = toon({ color: '#8d939c' });
    mats.clara = toon(); mats.oscura = toon(); mats.marco = toon(); mats.filete = toon();
    mats.raiz = toon({ color: '#6b4426' }); mats.oro = toon({ color: '#e8b23a' });
    mats.contorno = new T.MeshBasicMaterial({ color: '#0a0c14', side: T.BackSide });
    mats.contorno.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed += normalize( normal ) * 0.028;');
    };

    const casilla = new T.BoxGeometry(1, .16, 1);
    for (let sq = 0; sq < 64; sq++) {
      const m = new T.Mesh(casilla, ((sq & 7) + (sq >> 3)) % 2 === 0 ? mats.oscura : mats.clara);
      m.position.set(px(sq), -.08, pz(sq));
      m.receiveShadow = true;
      scene.add(m);
    }
    const filete = new T.Mesh(new T.BoxGeometry(8.3, .15, 8.3), mats.filete);
    filete.position.y = -.09; scene.add(filete);
    const marco = new T.Mesh(new T.BoxGeometry(9.1, .34, 9.1), mats.marco);
    marco.position.y = -.2; marco.receiveShadow = true; marco.castShadow = true;
    scene.add(marco);

    /* la mesa: tablones de madera pintados pixel a pixel */
    const madera = texturaPixel(64, 32, (c, w) => {
      const base = ['#4a3345', '#52394a', '#443040', '#4d3648'];
      for (let f = 0; f < 4; f++) {
        c.fillStyle = base[f]; c.fillRect(0, f * 8, w, 8);
        c.fillStyle = '#2a1c2a'; c.fillRect(0, f * 8 + 7, w, 1);
        const corte = (f * 23 + 9) % w;
        c.fillRect(corte, f * 8, 1, 7);
        for (let i = 0; i < 9; i++) {
          const x = (i * 37 + f * 13) % w, y = f * 8 + 1 + (i * 5 + f) % 5, largo = 3 + (i * 7 + f) % 6;
          c.fillStyle = i % 3 ? '#5d4354' : '#3b2838'; c.fillRect(x, y, largo, 1);
        }
        c.fillStyle = '#1c121c'; c.fillRect((corte + 2) % w, f * 8 + 2, 1, 1); c.fillRect((corte + w - 3) % w, f * 8 + 2, 1, 1);
      }
    }, 6, 10);
    mats.mesa = toon({ map: madera });
    const mesa = new T.Mesh(new T.PlaneGeometry(48, 40), mats.mesa);
    mesa.rotation.x = -Math.PI / 2; mesa.position.set(0, -.37, 14.5); mesa.receiveShadow = true;
    scene.add(mesa);
    const canto = new T.Mesh(new T.BoxGeometry(48, .5, .3), toon({ color: '#241824' }));
    canto.position.set(0, -.6, -5.55); scene.add(canto);

    /* marcas sobre el tablero */
    const plano = new T.PlaneGeometry(1, 1); plano.rotateX(-Math.PI / 2);
    marcaSel = new T.Mesh(plano, new T.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .6, depthWrite: false }));
    marcaSel.position.y = .006; marcaSel.visible = false; scene.add(marcaSel);
    const matUlt = new T.MeshBasicMaterial({ color: '#7fe9f5', transparent: true, opacity: .3, depthWrite: false });
    for (let i = 0; i < 2; i++) { const m = new T.Mesh(plano, matUlt); m.position.y = .004; m.visible = false; m.userData.sq = 0; scene.add(m); marcasUlt.push(m); }
    const punto = new T.CircleGeometry(.2, 8); punto.rotateX(-Math.PI / 2);
    const aro = new T.RingGeometry(.36, .48, 12); aro.rotateX(-Math.PI / 2);
    const matMarca = new T.MeshBasicMaterial({ color: '#ffd166', depthWrite: false });
    const matCap = new T.MeshBasicMaterial({ color: '#ff5a5a', depthWrite: false });
    for (let i = 0; i < 28; i++) {
      const p = new T.Mesh(punto, matMarca), a = new T.Mesh(aro, matCap);
      p.position.y = a.position.y = .012; p.visible = a.visible = false;
      scene.add(p); scene.add(a);
      marcas.push({ p, a });
    }

    new ResizeObserver(encuadrar).observe($('escenario'));
    $('escena').addEventListener('pointerdown', alTocar);
  }

  /* La cámara siempre encuadra igual el ancho; si el escenario es más alto que el encuadre base, se ve más mesa abajo. */
  function encuadrar() {
    const r = $('escenario').getBoundingClientRect();
    if (!r.width || !r.height) return;
    document.documentElement.style.setProperty('--w', r.width + 'px');
    const alto = Math.round(ANCHO_LOGICO * r.height / r.width), base = Math.round(ANCHO_LOGICO / ASPECTO);
    renderer.setSize(ANCHO_LOGICO, alto, false);
    camera.aspect = ASPECTO;
    camera.setViewOffset(ANCHO_LOGICO, base, 0, 0, ANCHO_LOGICO, alto);
    ajustarGarra();
  }

  function aplicarTema(j) {
    const t = j.tema;
    mats.clara.color.set(t.claro); mats.oscura.color.set(t.oscuro);
    mats.marco.color.set(t.marco); mats.filete.color.set(t.filete);
    mats.jugador.color.set(t.piezaJugador); mats.jefe.color.set(t.piezaJefe);
    mats.mesa.color.set(t.mesa).multiplyScalar(2.2);
    const raiz = document.documentElement.style;
    raiz.setProperty('--acento', t.acento); raiz.setProperty('--calido', t.calido);
    luzCalida.color.set((j.ambiente && j.ambiente.luz3d) || '#ffa040');
  }

  /* ---------- el botín del Capitán: monedas que van y vienen según quién captura ---------- */
  const VALOR = [0, 1, 3, 3, 5, 9, 0];
  const COLUMNAS = [[0, 0], [.66, .12], [-.62, .2], [.3, .62], [-.35, .68], [.98, .7], [1.3, .1], [-1.0, .75]];
  const PILA = { x: -3.5, z: 6.0 }, MESA_Y = -.37;
  let monedas = [], adornos = [];
  const hayBotin = () => !!(jefe && jefe.ambiente && jefe.ambiente.botin);
  function moneda(x, y, z) {
    const g = new T.Group();
    conContorno(g, geos.moneda, mats.oro);
    g.position.set(x, y, z);
    scene.add(g);
    return g;
  }
  const sitio = i => { const c = COLUMNAS[Math.floor(i / 5) % COLUMNAS.length]; return new T.Vector3(PILA.x + c[0], MESA_Y + .05 + (i % 5) * .1, PILA.z + c[1]); };
  function prepararBotin() {
    monedas.concat(adornos).forEach(m => scene.remove(m));
    monedas = []; adornos = [];
    if (!hayBotin()) return;
    for (const lado of [-1, 1])           // los montones del propio capitán, al fondo de la mesa
      [[0, 0, 5], [.62, .18, 3], [.2, .6, 4]].forEach(([dx, dz, n]) => { for (let k = 0; k < n; k++) adornos.push(moneda(lado * 5.5 + dx * lado, MESA_Y + .05 + k * .1, -4.4 + dz)); });
  }
  function volar(g, a, b, ms) {
    return anim(ms, k => { const e = suave(k); g.position.lerpVectors(a, b, e); g.position.y += Math.sin(Math.PI * e) * 3; g.rotation.x = k * 9; }).then(() => { g.rotation.x = 0; });
  }
  function pagar(n, id) {                 // el capitán te paga lo que vale la pieza que le comiste
    for (let k = 0; k < n; k++) {
      const destino = sitio(monedas.length), lado = k % 2 ? 1 : -1, origen = new T.Vector3(lado * 5.5, 0.6, -4.4), g = moneda(origen.x, origen.y, origen.z);
      monedas.push(g); g.visible = false;
      pausa(k * 70).then(() => { if (id !== partida) return; g.visible = true; return volar(g, origen, destino, 460); });
    }
  }
  function cobrar(n, id) {                // y se cobra cuando te come una a ti
    for (let k = 0; k < n && monedas.length; k++) {
      const g = monedas.pop(), origen = g.position.clone(), destino = new T.Vector3((k % 2 ? 1 : -1) * 5.5, 0.6, -4.4);
      pausa(k * 70).then(() => (id === partida ? volar(g, origen, destino, 460) : null)).then(() => scene.remove(g));
    }
  }

  /* ---------- lo que se ve encima del escenario ---------- */
  let relojBurbuja = 0;
  function decir(texto, ms) {
    const b = $('burbuja');
    b.textContent = texto; b.hidden = false;
    clearTimeout(relojBurbuja);
    relojBurbuja = setTimeout(() => { b.hidden = true; }, ms || 2600);
  }
  function estado(texto, alerta) { const e = $('estado'); e.textContent = texto; e.classList.toggle('alerta', !!alerta); }
  function temblar() { const e = $('escenario'); e.classList.remove('temblor'); void e.offsetWidth; e.classList.add('temblor'); }
  const recarga = () => jefe.recarga + J.niveles[nivel].extra;
  /* Aviso sin letreros: cuando la trampa está a un turno, el lugar se agita (luces, ojos, lo que se mece). */
  function actualizarAviso() {
    const lista = carga >= recarga() - 1;
    agitacion = lista ? 0.7 : 0;
    $('fondo').classList.toggle('lista', lista);
  }
  function limpiarMarcas() {
    sel = -1; movsSel = [];
    marcaSel.visible = false;
    marcas.forEach(m => { m.p.visible = m.a.visible = false; });
  }
  function marcarUltima(a, b) {
    [a, b].forEach((sq, i) => { const m = marcasUlt[i]; m.userData.sq = sq; m.visible = !enNiebla(sq); m.position.set(px(sq), .004, pz(sq)); });
  }
  const mismaJugada = (a, b) => !!a && !!b && a.from === b.from && a.to === b.to;
  function seleccionar(sq) {
    limpiarMarcas();
    const ms = M.legales(st).filter(m => m.from === sq && !mismaJugada(m, vetada));
    if (!ms.length) return;
    sel = sq; movsSel = ms;
    marcaSel.visible = true; marcaSel.position.set(px(sq), .006, pz(sq));
    ms.forEach((m, i) => {
      if (i >= marcas.length) return;
      const o = m.cap && !enNiebla(m.to) ? marcas[i].a : marcas[i].p;        // en la tormenta no se sabe qué hay
      o.visible = true; o.position.set(px(m.to), .012, pz(m.to));
    });
  }

  function casillaEn(ev) {
    const r = $('escena').getBoundingClientRect();
    const v = new T.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(v, camera);
    const hits = rayo.intersectObjects(piezas.filter(g => g && g.visible), true);
    if (hits.length) return hits[0].object.parent.userData.sq;
    const p = new T.Vector3();
    if (!rayo.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), p)) return -1;
    const f = Math.floor(p.x + 4), rr = Math.floor(4 - p.z);
    return f >= 0 && f < 8 && rr >= 0 && rr < 8 ? rr * 8 + f : -1;
  }

  function alTocar(ev) {
    if (!$('opciones').hidden) { $('opciones').hidden = true; return; }
    if (bloqueado || terminado || !st || st.turn !== 0) return;
    const sq = casillaEn(ev);
    if (sq < 0) { limpiarMarcas(); return; }
    const m = movsSel.find(x => x.to === sq);
    if (sel >= 0 && m) { jugar(m); return; }
    const p = st.b[sq];
    if (p === M.OBST) { limpiarMarcas(); estado('Ahí hay raíces: no se pasa', true); return; }
    if (p && M.color(p) === 0) {
      if (st.stone[sq]) { limpiarMarcas(); estado('Es de piedra: ' + st.stone[sq] + ' turno(s) más', true); return; }
      seleccionar(sq);
    } else limpiarMarcas();
  }

  /* ---------- animaciones de jugadas ---------- */
  function deslizar(g, sq, ms, alto) {
    const ax = g.position.x, az = g.position.z, bx = px(sq), bz = pz(sq);
    return anim(ms, k => { const e = suave(k); g.position.set(ax + (bx - ax) * e, Math.sin(Math.PI * e) * (alto === undefined ? .5 : alto), az + (bz - az) * e); });
  }
  function desaparecer(g, ms) {
    return anim(ms, k => { const s = Math.max(.001, 1 - k); g.scale.set(s, s, s); }).then(() => scene.remove(g));
  }
  function brotar(g, ms) {
    if (!g) return Promise.resolve();
    return anim(ms || 260, k => { const s = .3 + .7 * suave(k) + Math.sin(Math.PI * k) * .2; g.scale.set(s, s, s); }).then(() => g.scale.set(1, 1, 1));
  }
  async function animarJugada(m) {
    const ms = 380, g = piezas[m.from], tareas = [];
    const capSq = m.flag === 1 ? (m.from >> 3) * 8 + (m.to & 7) : m.to;
    if (m.cap && piezas[capSq]) {
      const v = piezas[capSq]; piezas[capSq] = null;
      tareas.push(pausa(ms * .55).then(() => desaparecer(v, 160)));
    }
    piezas[m.from] = null; piezas[m.to] = g; g.userData.sq = m.to;
    tareas.push(deslizar(g, m.to, ms));
    if (m.flag === 2 || m.flag === 3) {
      const r0 = m.from - 4, de = m.flag === 2 ? r0 + 7 : r0, a = m.flag === 2 ? r0 + 5 : r0 + 3, t = piezas[de];
      piezas[de] = null; piezas[a] = t; t.userData.sq = a;
      tareas.push(deslizar(t, a, ms, 1.0));
    }
    await Promise.all(tareas);
    marcarUltima(m.from, m.to);
  }

  /* =====================================================================
     LAS TRAMPAS: cada una cambia la partida (op.estado) y lo muestra a su manera
     ===================================================================== */
  const aplicar = op => { st = op.estado; sincronizar(); };

  async function trampaCapitan(op) {
    const sq = op.sq, cambiar = async () => {
      const vieja = piezas[sq]; piezas[sq] = null;
      await desaparecer(vieja, 150);
      aplicar(op);
      await brotar(piezas[sq]);
    };
    const cfg = ret && jefe.ambiente.tentaculo;
    if (!cfg) { await cambiar(); return; }
    /* El tentáculo sale de debajo de los del retrato, por el lado más cercano, y baja sobre el peón. */
    const meta = celdaCasilla(sq, 0.75), lado = meta.x < ret.cols / 2 ? -1 : 1, o = lado < 0 ? cfg.izq : cfg.der, ini = celdaRetrato(o[0], o[1]);
    const pal = {};
    for (const k of ['cuerpo', 'sombra', 'luz', 'contorno', 'ventosa', 'ventosaCentro']) pal[k] = rgb(cfg[k]);
    const dat = { a: ini, b: meta, c: { x: meta.x + lado * 13, y: Math.min(ini.y, meta.y) - 26 }, pal, k: 0 };
    const quitar = agregarCapa(capaTentaculo(dat));
    await anim(680, k => { dat.k = suave(k); });
    const quieto = pausa(600);
    await cambiar();
    await quieto;
    await anim(520, k => { dat.k = 1 - suave(k); });
    quitar();
  }

  async function trampaArena(op) {
    niebla = { zona: op.zona, turnos: op.turnos };
    if (ret) {
      const c = celdaDe(op.zona === 'izq' ? -2 : 2, .6, 0);
      rafaga(c.x - 30, c.y, 70, ARENA, { vx: 2.6, vmin: .2, vmax: 1.2, radio: 16, vida: 9 });
    }
    await pausa(280);
    ponerNiebla();
    sincronizar();
    await pausa(450);
  }

  async function trampaPiedra(op) {
    const g = piezas[op.sq], x0 = g.position.x;
    await anim(480, k => { g.position.x = x0 + Math.sin(k * 42) * .06 * (1 - k); });
    aplicar(op);
    if (ret) { const c = celdaCasilla(op.sq); rafaga(c.x, c.y, 22, [[180, 190, 200], [110, 120, 132], [95, 227, 154]], { vmin: .3, vmax: 1.1, gravedad: .12, vida: 8 }); }
    await anim(240, k => { const s = 1 + Math.sin(Math.PI * k) * .16; g.scale.set(s, s, s); });
    g.scale.set(1, 1, 1);
  }

  /* Bandada: n aves que van de un punto a otro girando alrededor. pos(k) dice dónde está el centro. */
  function bandada(n, color, ojo) {
    const b = { n, x: 0, y: 0, radio: 8, giro: 0, quitar: null };
    b.quitar = agregarCapa((pix, t) => {
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + b.giro + t * 3;
        ave(pix, b.x + Math.cos(ang) * b.radio, b.y + Math.sin(ang) * b.radio * .55, Math.floor(t * 9 + i), color, ojo);
      }
    });
    return b;
  }

  async function trampaConde(op) {
    if (!ret) { aplicar(op); return; }
    const ini = celdaRetrato(.5, .42), fin = celdaCasilla(op.sq, .9), b = bandada(6, [26, 10, 22], [255, 70, 80]);
    await anim(700, k => { const e = suave(k); b.x = ini.x + (fin.x - ini.x) * e; b.y = ini.y + (fin.y - ini.y) * e - Math.sin(Math.PI * e) * 12; b.radio = 9 - 5 * e; });
    await anim(420, k => { b.radio = 4 - 2 * Math.sin(Math.PI * k); });
    aplicar(op);
    rafaga(fin.x, fin.y, 18, [[255, 70, 90], [170, 20, 40], [90, 10, 24]], { vmin: .3, vmax: 1, vida: 8 });
    brotar(piezas[op.sq]);
    await anim(650, k => { const e = suave(k); b.y = fin.y - e * 70; b.x = fin.x + Math.sin(k * 6) * 6; b.radio = 4 + 10 * e; });
    b.quitar();
  }

  async function trampaCuervo(op) {
    const m = op.mov, g = piezas[m.from];
    const sobre = () => celdaDe(g.position.x, g.position.y + 1.7, g.position.z);
    let b = null;
    if (ret) {
      const ini = celdaRetrato(.5, .3), fin = sobre();
      b = bandada(4, [14, 12, 26], [255, 190, 60]);
      await anim(600, k => { const e = suave(k); b.x = ini.x + (fin.x - ini.x) * e; b.y = ini.y + (fin.y - ini.y) * e; b.radio = 9 - 6 * e; });
    }
    const ax = g.position.x, az = g.position.z, bx = px(m.to), bz = pz(m.to);
    piezas[m.from] = null; piezas[m.to] = g; g.userData.sq = m.to;
    await anim(720, k => {
      const e = suave(k);
      g.position.set(ax + (bx - ax) * e, Math.sin(Math.PI * e) * 1.2, az + (bz - az) * e);
      if (b) { const c = sobre(); b.x = c.x; b.y = c.y; b.radio = 3; }
    });
    aplicar(op); marcarUltima(m.from, m.to);
    if (b) {
      const c = sobre();
      await anim(520, k => { b.y = c.y - suave(k) * 70; b.radio = 3 + 12 * k; });
      b.quitar();
    }
  }

  async function trampaBosque(op) {
    aplicar(op);
    const gs = op.casillas.map(c => piezas[c]).filter(Boolean);
    if (ret) for (const c of op.casillas) { const p = celdaCasilla(c, .3); rafaga(p.x, p.y, 12, [[150, 220, 90], [80, 150, 60], [107, 68, 38]], { vy: -.5, vmin: .2, vmax: .8, gravedad: .1, vida: 9 }); }
    await anim(560, k => { const s = suave(k); gs.forEach(g => g.scale.set(Math.max(.05, s), Math.max(.05, s * (1 + .25 * Math.sin(Math.PI * k))), Math.max(.05, s))); });
    gs.forEach(g => g.scale.set(1, 1, 1));
  }

  async function trampaInframundo(op) {
    if (ret) {
      const c = celdaCasilla(op.sq, .2);
      for (let i = 0; i < 3; i++) { rafaga(c.x, c.y, 12, [[160, 250, 255], [63, 224, 232], [30, 110, 130]], { vy: -1.1, vmin: .1, vmax: .5, radio: 2, vida: 12 }); await pausa(150); }
    }
    aplicar(op);
    const i = caidas.indexOf(op.pieza);
    if (i >= 0) caidas.splice(i, 1);
    await brotar(piezas[op.sq], 340);
  }

  async function trampaRelojero(op) {
    const m = op.vetada, g = piezas[m.to];
    let quitar = null;
    const reloj = { k: 0 };
    if (ret) {
      const c = celdaDe(0, .5, 0), R = 17, AMB = [255, 196, 84], OSC = [150, 100, 40];
      quitar = agregarCapa(pix => {
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pix(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R * .62, i % 3 ? OSC : AMB); }
        const mano = (ang, largo, col) => { for (let d = 0; d < largo; d++) pix(c.x + Math.cos(ang) * d, c.y + Math.sin(ang) * d * .62, col); };
        mano(-Math.PI / 2 - reloj.k * Math.PI * 4, R - 3, AMB);               // la manecilla gira al revés
        mano(-Math.PI / 2 - reloj.k * Math.PI / 3, R - 8, OSC);
      });
    }
    const tareas = [anim(950, k => { reloj.k = k; })];
    if (g) { piezas[m.to] = null; piezas[m.from] = g; g.userData.sq = m.from; tareas.push(pausa(150).then(() => deslizar(g, m.from, 650, .25))); }
    await Promise.all(tareas);
    aplicar(op);
    marcasUlt.forEach(x => { x.visible = false; });
    if (quitar) quitar();
  }

  async function trampaBruja(op) {
    const VERDES = [[200, 255, 110], [120, 215, 60], [50, 120, 30]];
    if (ret) for (const sq of [op.a, op.b]) { const c = celdaCasilla(sq, .5); rafaga(c.x, c.y, 20, VERDES, { vy: -.5, vmin: .2, vmax: .9, radio: 2, vida: 10 }); }
    await pausa(260);
    const ga = piezas[op.a], gb = piezas[op.b];
    piezas[op.a] = gb; piezas[op.b] = ga; ga.userData.sq = op.b; gb.userData.sq = op.a;
    await Promise.all([deslizar(ga, op.b, 700, 1.5), deslizar(gb, op.a, 700, .35)]);
    aplicar(op);
    if (ret) for (const sq of [op.a, op.b]) { const c = celdaCasilla(sq, .5); rafaga(c.x, c.y, 10, VERDES, { vmin: .2, vmax: .7, vida: 7 }); }
  }

  async function trampaSirena(op) {
    let quitar = null;
    if (ret) {
      const o = celdaRetrato(.47, .52), d = celdaCasilla(op.de, .6), dist = Math.hypot(d.x - o.x, d.y - o.y), ang = Math.atan2(d.y - o.y, d.x - o.x);
      quitar = agregarCapa((pix, t) => {
        for (let i = 0; i < 4; i++) {
          const r = ((t * 26 + i * dist / 4) % dist), col = r > dist * .7 ? [40, 120, 140] : r > dist * .35 ? [63, 216, 224] : [170, 250, 255];
          for (let a = -0.5; a <= 0.5; a += 0.5 / Math.max(4, r)) pix(o.x + Math.cos(ang + a) * r, o.y + Math.sin(ang + a) * r, col);
        }
      });
    }
    await pausa(650);
    const g = piezas[op.de];
    piezas[op.de] = null; piezas[op.a] = g; g.userData.sq = op.a;
    await deslizar(g, op.a, 700, .12);
    aplicar(op);
    await pausa(200);
    if (quitar) quitar();
  }

  const TRAMPAS = { capitan: trampaCapitan, arena: trampaArena, piedra: trampaPiedra, conde: trampaConde, cuervo: trampaCuervo,
    bosque: trampaBosque, inframundo: trampaInframundo, relojero: trampaRelojero, bruja: trampaBruja, sirena: trampaSirena };

  /* =====================================================================
     DESARROLLO DE LA PARTIDA
     ===================================================================== */
  function soloReyes() { for (let i = 0; i < 64; i++) if (st.b[i] && st.b[i] !== M.OBST && M.tipo(st.b[i]) !== M.K) return false; return true; }

  /* Pasa un turno tuyo: bajan los contadores de piedra y se secan las raíces que llegan a cero. */
  function descontar(s) {
    const stone = s.stone.map(v => (v > 0 ? v - 1 : 0)), b = s.b.slice();
    for (let i = 0; i < 64; i++) if (b[i] === M.OBST && !stone[i]) b[i] = 0;
    return { b, turn: s.turn, castle: s.castle, ep: s.ep, stone };
  }

  /* Devuelve true si la partida terminó. Se llama cuando le toca a st.turn. */
  function revisarFin() {
    if (M.legales(st).length === 0) {
      if (M.enJaque(st)) terminar(st.turn === 1 ? 'gana' : 'pierde');
      else terminar('tablas', 'Ahogado: quien tenía el turno no puede mover y no está en jaque.');
      return true;
    }
    if (soloReyes()) { terminar('tablas', 'Solo quedan los dos reyes.'); return true; }
    return false;
  }

  function terminar(resultado, detalle) {
    terminado = true; bloqueado = true; limpiarMarcas(); agitacion = 0; $('fondo').classList.remove('lista'); $('opciones').hidden = true;
    const t = $('finTitulo'), x = $('finTexto');
    if (resultado === 'gana') { t.textContent = '¡Jaque mate! Ganaste'; x.textContent = jefe.nombre + ': «' + jefe.frases.pierde + '»'; }
    else if (resultado === 'pierde') { t.textContent = 'Jaque mate. Perdiste'; x.textContent = jefe.nombre + ': «' + jefe.frases.gana + '»'; }
    else if (resultado === 'rendido') { t.textContent = 'Te rendiste'; x.textContent = jefe.nombre + ': «' + jefe.frases.gana + '»'; }
    else { t.textContent = 'Tablas'; x.textContent = detalle; }
    if (hayBotin()) x.textContent += '  Botín: ' + monedas.length + ' moneda' + (monedas.length === 1 ? '' : 's') + '.';
    estado('');
    setTimeout(() => { if (terminado) $('fin').hidden = false; }, resultado === 'rendido' ? 200 : 900);
  }

  async function jugar(m) {
    const id = partida, previo = st;
    bloqueado = true; limpiarMarcas(); vetada = null;
    await animarJugada(m);
    if (id !== partida) return;
    if (m.cap) { caidas.push(M.tipo(m.cap)); enojar(1500); if (hayBotin()) pagar(VALOR[M.tipo(m.cap)], id); }
    st = descontar(M.mover(st, m));
    antes = { st: previo, m };
    if (niebla && --niebla.turnos <= 0) quitarNiebla();
    sincronizar();
    if (revisarFin()) return;
    await turnoJefe(id);
  }

  async function turnoJefe(id) {
    estado('Piensa tu rival…');
    await pausa(380);
    if (id !== partida) return;
    carga = Math.min(carga + 1, recarga());
    actualizarAviso();
    if (carga >= recarga()) {
      const op = J.decidir(jefe, st, espera, { caidas, antes, niebla });
      if (op) {
        decir(jefe.fraseTrampa(op), 3200);
        estado('¡Trampa!', true);
        temblar(); enojar(1800);
        await pausa(500);
        await TRAMPAS[op.tipo](op);
        if (id !== partida) return;
        carga = 0; espera = 0; actualizarAviso();
        await pausa(300);
        if (op.devuelveTurno) {            // el Relojero: vuelves a mover, pero no esa misma jugada
          if (antes && antes.m.cap) { caidas.pop(); if (hayBotin()) cobrar(VALOR[M.tipo(antes.m.cap)], id); }
          vetada = op.vetada; antes = null;
          estado('Elige otra jugada', true);
          bloqueado = false;
          return;
        }
      } else espera++;
    }
    const mov = J.jugada(st, nivel);
    if (!mov) { revisarFin(); return; }
    await animarJugada(mov);
    if (id !== partida) return;
    if (mov.cap && hayBotin()) cobrar(VALOR[M.tipo(mov.cap)], id);
    st = M.mover(st, mov);
    sincronizar();
    if (revisarFin()) return;
    if (M.enJaque(st)) { estado('¡Jaque! Te toca mover', true); decir(jefe.frases.jaque, 1800); enojar(900); }
    else estado('Te toca mover');
    bloqueado = false;
  }

  function empezar(j) {
    partida++;
    quitarNiebla();
    jefe = j; st = M.nuevo(); carga = 0; espera = 0; terminado = false; caidas = []; antes = null; vetada = null; agitacion = 0; enojoHasta = 0;
    anims.length = 0; capas.length = 0;
    for (let i = 0; i < 64; i++) if (piezas[i]) { scene.remove(piezas[i]); piezas[i] = null; }
    marcasUlt.forEach(m => { m.visible = false; });
    limpiarMarcas();
    $('menu').hidden = true; $('ficha').hidden = true; $('fin').hidden = true; $('burbuja').hidden = true; $('opciones').hidden = true; $('juego').hidden = false;
    $('fondo').classList.remove('lista');
    aplicarTema(j);
    encuadrar();
    sincronizar();
    prepararBotin();
    if (!ret || ret.de !== j.id) cargarRetrato(j);
    const c = $('cartel');
    c.hidden = true; c.textContent = j.nombre; void c.offsetWidth; c.hidden = false;
    setTimeout(() => { c.hidden = true; }, 1950);
    estado('Te toca mover');
    const id = partida;
    setTimeout(() => { if (id === partida && !terminado) decir(j.frases.entra, 2600); }, 1700);
    bloqueado = false;
  }

  /* ---------- pantallas aparte: elegir rival y ficha del rival ---------- */
  function mostrarMenu() {
    partida++; bloqueado = true;
    $('fin').hidden = true; $('juego').hidden = true; $('ficha').hidden = true; $('opciones').hidden = true; $('menu').hidden = false;
  }
  function pintarNiveles() { [...$('niveles').children].forEach((b, i) => b.classList.toggle('elegido', i === nivel)); }
  function mostrarFicha(j) {
    elegido = j;
    const raiz = document.documentElement.style;
    raiz.setProperty('--acento', j.tema.acento); raiz.setProperty('--calido', j.tema.calido);
    $('fichaFoto').style.backgroundImage = 'url("' + j.retrato + '")';
    $('fichaNombre').textContent = j.nombre;
    $('fichaTitulo').textContent = j.titulo;
    $('fichaTrampa').textContent = j.trampa;
    pintarNiveles();
    $('menu').hidden = true; $('ficha').hidden = false;
  }

  const TUERCA = ['...###...', '.#.###.#.', '..#####..', '####.####', '###...###', '####.####', '..#####..', '.#.###.#.', '...###...'];
  function crearMenu() {
    const cont = $('cartas');
    J.lista.forEach(j => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'carta'; b.disabled = !!j.pendiente;
      const foto = document.createElement('div'); foto.className = 'foto';
      foto.style.backgroundImage = 'url("' + j.retrato + '")';
      b.appendChild(foto);
      [['n', j.nombre], ['t', j.pendiente ? 'Próximamente' : j.titulo]].forEach(([cl, tx]) => {
        const d = document.createElement('div'); d.className = cl; d.textContent = tx; b.appendChild(d);
      });
      if (!j.pendiente) b.addEventListener('click', () => mostrarFicha(j));
      cont.appendChild(b);
    });
    const guardado = parseInt(localStorage.getItem('reyes.nivel'), 10);
    if (guardado >= 0 && guardado < J.niveles.length) nivel = guardado;
    J.niveles.forEach((n, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = n.nombre;
      b.addEventListener('click', () => { nivel = i; localStorage.setItem('reyes.nivel', String(i)); pintarNiveles(); });
      $('niveles').appendChild(b);
    });
    /* la tuerca, dibujada pixel a pixel */
    let svg = '<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">';
    TUERCA.forEach((fila, y) => [...fila].forEach((ch, x) => { if (ch === '#') svg += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="#d7e3f4"/>'; }));
    $('btnTuerca').innerHTML = svg + '</svg>';
    $('btnTuerca').addEventListener('click', () => { $('opciones').hidden = !$('opciones').hidden; });
    $('btnSeguir').addEventListener('click', () => { $('opciones').hidden = true; });
    $('btnRendirse').addEventListener('click', () => { if (!terminado) { partida++; terminar('rendido'); } });
    $('btnJugar').addEventListener('click', () => empezar(elegido));
    $('btnVolver').addEventListener('click', mostrarMenu);
    $('btnMenu').addEventListener('click', mostrarMenu);
    $('btnOtro').addEventListener('click', mostrarMenu);
    $('btnRevancha').addEventListener('click', () => empezar(jefe));
    $('btnReiniciar').addEventListener('click', () => empezar(jefe));
  }

  /* ---------- bucle ---------- */
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i], k = Math.min(1, (ahora - a.t0) / a.ms);
      a.fn(k);
      if (k >= 1) { anims.splice(i, 1); a.res(); }
    }
    if ($('juego').hidden) return;
    pintarRetrato(ahora);
    pintarGarra(ahora);
    renderer.render(scene, camera);
  }

  import(CDN).then(mod => {
    T = mod;
    crearGeometrias();
    crearEscena();
    crearMenu();
    $('cargando').hidden = true;
    $('menu').hidden = false;
    requestAnimationFrame(cuadro);
    /* solo para pruebas */
    window.__reyes = { estado: () => st, jefe: () => jefe, empezar, jugar, legales: () => M.legales(st), bloqueado: () => bloqueado, carga: () => carga,
      cargar: n => { carga = n; actualizarAviso(); }, lento: f => { lento = f; }, nivel: n => { if (n !== undefined) nivel = n; return nivel; }, recarga,
      esperar: n => { espera = n; }, niebla: () => niebla, capas: () => capas.length, monedas: () => monedas.length };
  }).catch(err => {
    console.error(err);
    $('cargando').textContent = 'No pude cargar el motor 3D. Hace falta conexión a internet. Revisa tu conexión y recarga la página.';
  });
})();
