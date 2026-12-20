/* Reyes Tramposos: lo que se ve y cómo transcurre la partida.

   - El escenario es vertical y llena la pantalla (pensado para celular). Arriba, el jefe sentado frente a ti, de la
     cintura para arriba y en movimiento, con su lugar pintado detrás (js/fondos.js); abajo, la mesa con el tablero.
   - Las piezas de cada jefe son sprites de pie sobre el tablero. Tú empiezas con unas básicas (marfil y oro) y te
     quedas con las de cada jefe al vencerlo; también le robas su poder.
   - Todo lo que es pixel art (retrato, partículas, efectos) se dibuja sobre la MISMA rejilla de celdas del retrato. */
(function () {
  'use strict';
  const M = window.Motor, J = window.Jefes;
  const $ = id => document.getElementById(id);
  const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
  const ANCHO_LOGICO = 560;                 // pixeles de ancho con que se dibuja el 3D

  let T, renderer, scene, camera, rayo, luzCalida, suelo = null, cantoSuelo = null, zFondo = -5.5;
  let st = null, jefe = null, carga = 0, espera = 0, bloqueado = true, terminado = false, partida = 0;
  let nivel = 1, elegido = null;
  let sel = -1, movsSel = [];
  let niebla = null, caidas = [], antes = null, vetada = null;                 // estado de las trampas del jefe
  let miPoder = null, miCarga = 0, apuntando = null, doble = false, ciegoJefe = 0, antesJefe = null, caidasMias = [];   // y de tu poder
  let obliga = null, soloJefe = null, rayos = [], lavas = new Set();          // hilos y dados (a ti y al jefe), rayos por caer, casillas de lava
  let agitacion = 0, enojoHasta = 0;
  const piezas = new Array(64).fill(null);
  const geos = {}, mats = {}, hojas = {};
  let marcas = [], marcasObj = [], marcaSel, marcasUlt = [];
  const anims = [];

  /* ---------- lo que se guarda en este aparato: a quién venciste y qué llevas puesto ---------- */
  const leer = (clave, defecto) => { try { return JSON.parse(localStorage.getItem(clave)) || defecto; } catch (e) { return defecto; } };
  const guardar = (clave, v) => { try { localStorage.setItem(clave, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: se juega igual */ } };
  let progreso = leer('reyes.progreso', {}), equipo = leer('reyes.equipo', { piezas: null, poder: null });
  const logro = id => (typeof progreso[id] === 'number' ? progreso[id] : -1);          // nivel más alto en que lo venciste
  const jefePorId = id => J.lista.find(j => j.id === id);
  const tengoPiezas = id => J.premio(logro(id)).piezas, tengoPoder = id => J.premio(logro(id)).poder && !!J.poderes[id];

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

  /* Lo que va detrás del jefe. Si está sentado a la mesa (tiene cuerpo completo), su lugar: un paisaje pintado por
     js/fondos.js. Si solo tiene retrato, el retrato, con sus zonas que se mecen y sus ojos. */
  const FONDO_COLS = 99, FONDO_FILAS = 113;
  function montarFondo(j, cols, rows, base, a) {
    const lr = $('retrato'), fondo = $('fondo');
    lr.width = cols; lr.height = rows;
    Object.assign(lr.style, { left: '0', top: '0', width: '100%', height: '100%' });
    const ctx = lr.getContext('2d', { willReadFrequently: true });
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
  }
  function cargarRetrato(j) {
    ret = null; motas.length = 0;
    $('fondo').querySelectorAll('.luz').forEach(e => e.remove());
    const lr = $('retrato');
    lr.getContext('2d').clearRect(0, 0, lr.width, lr.height);
    const lugar = j.cuerpo && window.Fondos ? window.Fondos.pintar(j.id, FONDO_COLS, FONDO_FILAS) : null;
    if (lugar) { montarFondo(j, FONDO_COLS, FONDO_FILAS, lugar.datos, lugar); return Promise.resolve(); }
    return new Promise(resolver => {
      const im = new Image();
      im.onload = () => {
        if (jefe !== j) { resolver(); return; }
        const cols = im.naturalWidth, rows = im.naturalHeight;
        lr.width = cols; lr.height = rows;
        const ctx = lr.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(im, 0, 0);
        montarFondo(j, cols, rows, new Uint8ClampedArray(ctx.getImageData(0, 0, cols, rows).data), j.ambiente || {});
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
    for (const e of ret.emisores) {                                   // partículas de un pixel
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
     EL JEFE, SENTADO AL OTRO LADO DEL TABLERO: su sprite de cuerpo completo, del que la mesa tapa de la cintura abajo.
     Cada fotograma se vuelve a pintar corriendo filas y columnas enteras:
     respira, se mece y le ondea lo que le cuelga a los lados.
     ===================================================================== */
  const CORTE_NORMAL = 0.56;
  let cuerpo = null, golpeHasta = 0;

  function cargarCuerpo(j) {
    const lc = $('cuerpo');
    cuerpo = null; lc.hidden = true;
    $('escenario').classList.remove('con-cuerpo');
    if (!j.cuerpo) return Promise.resolve();
    return new Promise(resolver => {
      const im = new Image();
      im.onload = () => {
        if (jefe !== j) { resolver(); return; }
        const W = im.naturalWidth, H = im.naturalHeight;
        lc.width = W; lc.height = H;
        const ctx = lc.getContext('2d', { willReadFrequently: true });
        ctx.clearRect(0, 0, W, H); ctx.drawImage(im, 0, 0);
        const base = new Uint8ClampedArray(ctx.getImageData(0, 0, W, H).data);
        let x0 = W, x1 = 0, y0 = H, y1 = 0, sx = 0, n = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
          if (base[(y * W + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; n++; }
        if (!n) { resolver(); return; }
        cuerpo = { de: j.id, W, H, base, ctx, img: ctx.createImageData(W, H), masc: new Uint8Array(W * H), x0, x1, y0, y1, eje: sx / n,
          ultimo: 0, fase: Math.random() * 6, flota: !!(j.arena && j.arena.flota), aura: rgb(j.tema.acento), caja: null,
          corte: (j.arena && j.arena.corte) || CORTE_NORMAL, nace: performance.now() };
        lc.hidden = false;
        $('escenario').classList.add('con-cuerpo');
        lc.classList.remove('embiste');
        colocarCuerpo();
        pintarCuerpo(performance.now(), true);
        resolver();
      };
      im.onerror = () => resolver();
      im.src = j.cuerpo;
    });
  }

  /* Lo sienta al otro lado del tablero: se ve desde la cabeza hasta su "corte" (más o menos la cintura), que queda
     justo en el borde de la mesa; de ahí para abajo lo tapa la mesa. Tan grande como quepa bajo el globo de texto. */
  function ponerFondo(z) {
    zFondo = z;
    if (!suelo) return;
    suelo.position.set(0, MESA_Y, z + 22);
    cantoSuelo.position.set(0, MESA_Y - .23, z - .05);
  }
  function colocarCuerpo() {
    if (!cuerpo || !camera) return;
    const r = $('escenario').getBoundingClientRect();
    if (!r.width) return;
    const c = cuerpo, v = new T.Vector3(0, MESA_Y, zFondo).project(camera);
    const borde = (1 - v.y) / 2 * r.height + 3, techo = r.width * 0.16;           // dónde empieza la mesa y dónde acaba el globo
    const visto = (c.y1 - c.y0) * c.corte;                                        // pixeles del dibujo que quedan a la vista
    const e = Math.min((borde - techo) / visto, r.width * 1.06 / (c.x1 - c.x0), r.width * 1.7 / c.W), lado = c.W * e;
    c.caja = { x: r.width / 2 - c.eje * e, y: borde - (c.y0 + visto) * e, lado };
    Object.assign($('cuerpo').style, { left: c.caja.x + 'px', top: c.caja.y + 'px', width: lado + 'px', height: lado + 'px' });
  }

  function pintarCuerpo(ahora, forzar) {
    const c = cuerpo;
    if (!c || (!forzar && ahora - c.ultimo < 95)) return;                // unos 10 dibujos por segundo
    const dt = Math.min(0.3, (ahora - c.ultimo) / 1000) || 0.1;
    c.ultimo = ahora;
    const enojado = ahora < enojoHasta, ag = Math.max(agitacion, enojado ? 1 : 0);
    c.fase += dt * (1 + 1.1 * ag);
    const { W, H, base, masc } = c, out = c.img.data, t = c.fase, alto = c.y1 - c.y0, medio = Math.max(c.eje - c.x0, c.x1 - c.eje);
    out.fill(0); masc.fill(0);
    const golpe = ahora < golpeHasta, sacude = golpe ? (Math.floor(ahora / 55) % 2 ? 3 : -3) : 0, destello = golpe && golpeHasta - ahora > 260;
    const sube = c.flota ? Math.round(Math.sin(t * 1.3) * 3) - 4 : 0;
    const resp = Math.sin(t * 1.9), mece = Math.sin(t * 0.8), F = 1.7 + 1.5 * ag;
    const luz = Math.min(1, Math.floor((ahora - c.nace) / 110) / 6);                // al entrar sale de la oscuridad, en seis pasos
    for (let r = 0; r < H; r++) {
      const k = Math.min(1, Math.max(0, (c.y1 - r) / alto));                       // 0 en los pies, 1 en la cabeza
      const peso = Math.min(1, Math.max(0, (k - 0.12) / 0.45));
      const sr = r + Math.round(resp * 1.6 * peso) - sube;                         // la fila del dibujo original que cae aquí
      if (sr < 0 || sr >= H) continue;
      const dxFila = Math.round(mece * 2.2 * k * k) + sacude, onda = Math.sin(t * 2.7 + r * 0.085);
      for (let x = 0; x < W; x++) {
        const lejos = (Math.abs(x - c.eje) / medio - 0.32) / 0.68;                 // lo que cuelga lejos del eje ondea más
        const sx = x - dxFila - (lejos > 0 ? Math.round(F * lejos * onda) : 0);
        if (sx < 0 || sx >= W) continue;
        const s = (sr * W + sx) * 4;
        if (base[s + 3] < 128) continue;
        const q = (r * W + x) * 4;
        if (destello) { out[q] = (base[s] + 510) / 3; out[q + 1] = (base[s + 1] + 510) / 3; out[q + 2] = (base[s + 2] + 510) / 3; }
        else { out[q] = base[s] * luz; out[q + 1] = base[s + 1] * luz; out[q + 2] = base[s + 2] * luz; }
        out[q + 3] = 255; masc[r * W + x] = 1;
      }
    }
    /* cuando está por hacer trampa lo rodea un resplandor de su color, que late */
    if (ag > 0.4) {
      const a = c.aura, ancho = Math.sin(t * 5) > 0 ? 3 : 2;
      for (let r = ancho; r < H - ancho; r++)
        for (let x = ancho; x < W - ancho; x++) {
          const i = r * W + x;
          if (masc[i]) continue;
          let d = 0;
          for (let e = 1; e <= ancho && !d; e++) if (masc[i - e] || masc[i + e] || masc[i - e * W] || masc[i + e * W]) d = e;
          if (!d) continue;
          const q = i * 4;
          out[q] = a[0]; out[q + 1] = a[1]; out[q + 2] = a[2]; out[q + 3] = d === 1 ? 255 : d === 2 ? 170 : 90;
        }
    }
    c.ctx.putImageData(c.img, 0, 0);
  }
  /* Le duele perder una pieza; y se abalanza sobre el tablero cuando hace trampa. */
  function golpear() { golpeHasta = performance.now() + 380; }
  function embestir() { const lc = $('cuerpo'); if (!cuerpo) return; lc.classList.remove('embiste'); void lc.offsetWidth; lc.classList.add('embiste'); }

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
      const i = (r * cols + q) * 4; o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = c[3] === undefined ? 255 : c[3];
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
  /* De dónde salen las trampas del jefe: de su pecho si está de pie, o de ese punto de su retrato. */
  function celdaJefe(fx, fy) {
    if (!cuerpo || !cuerpo.caja) return celdaRetrato(fx, fy);
    const r = $('escenario').getBoundingClientRect(), c = cuerpo, e = c.caja.lado / c.W;
    const x = c.caja.x + (c.eje + (fx - .5) * (c.x1 - c.x0) * .5) * e, y = c.caja.y + (c.y0 + (c.y1 - c.y0) * .3) * e;
    return { x: x / r.width * ret.cols, y: (y / r.height) / ret.porFila };
  }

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

  /* El tentáculo del Capitán, con los colores y el trazo de los de su retrato. dat.k = cuánto ha salido (0 a 1). */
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
      const pts = [celdaDe(x0, 0, 4.1), celdaDe(x1, 0, 4.1), celdaDe(x1, 1.3, -4.1), celdaDe(x0, 1.3, -4.1)];
      rellenar(pts, (q, r) => {
        const v = Math.sin(q * 0.5 + t * 2.2 + Math.sin(r * 0.35 + t)) * 0.5 + Math.sin(r * 0.7 - t * 1.4 + q * 0.15) * 0.5;
        if (((q + r + Math.floor(t * 4)) & 1) === 0 && v < -0.1) return;        // huecos por donde se entrevén tus piezas
        pix(q, r, v > 0.35 ? ARENA[0] : v > -0.2 ? ARENA[1] : ARENA[2]);
      });
    });
  }
  function quitarNiebla() { if (niebla && niebla.quitar) niebla.quitar(); niebla = null; }

  /* =====================================================================
     EL TABLERO Y LAS PIEZAS
     ===================================================================== */
  /* Piezas básicas (3D): las tuyas hasta que le ganes sus piezas a algún jefe. */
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
    geos.lava = new T.CylinderGeometry(.43, .47, .07, 10); geos.lavaCentro = new T.CylinderGeometry(.24, .3, .11, 8);
    geos.moneda = new T.CylinderGeometry(.3, .3, .1, 10);
    geos.sombra = new T.CircleGeometry(.36, 12); geos.sombra.rotateX(-Math.PI / 2);
  }

  /* Las piezas de un jefe: una hoja con 6 columnas (rey, dama, alfil, caballo, torre, peón) y 2 filas (claras, oscuras). */
  const COLUMNA = { 6: 0, 5: 1, 3: 2, 2: 3, 4: 4, 1: 5 }, TAM_SPRITE = 1.55, APOYO = 1 - 0.953125;
  const ALTO_PIEZA = [0, .9, 1.2, 1.25, 1.15, 1.35, 1.4, .8];
  function registrarHoja(id, imagen) {
    const base = new T.Texture(imagen);
    base.colorSpace = T.SRGBColorSpace; base.magFilter = T.NearestFilter; base.minFilter = T.LinearFilter; base.generateMipmaps = false;
    const trozos = {};
    for (const tipo of [1, 2, 3, 4, 5, 6]) for (const fila of [0, 1]) {
      const t = base.clone();
      t.repeat.set(1 / 6, 1 / 2); t.offset.set(COLUMNA[tipo] / 6, fila === 0 ? 0.5 : 0); t.needsUpdate = true;
      trozos[tipo + '-' + fila] = t;
    }
    hojas[id] = trozos;
  }
  function cargarHoja(j) {
    if (!j || hojas[j.id]) return Promise.resolve();
    return new Promise(resolver => {
      const im = new Image();
      im.onload = () => { registrarHoja(j.id, im); resolver(); };
      im.onerror = () => resolver();            // sin hoja: esa pieza se dibuja con las básicas
      im.src = j.piezas;
    });
  }
  /* Tus piezas de inicio: marfil tallado con filetes de oro y una gema azul, sobre peana redonda de tres escalones.
     Se modelan en 3D y se "fotografían" de frente a una hoja igual a las de los jefes y a su mismo tamaño:
     MEDIDA es el ancho y el alto promedio, en pixeles de la celda de 128, de las piezas de los jefes. */
  const MEDIDA = { 6: [88, 116], 5: [83, 109], 3: [67, 101], 2: [72, 95], 4: [70, 90], 1: [60, 68] };
  function modeloBasico(tipo) {
    const partes = [], pon = (geo, mat, x, y, z) => { geo.translate(x || 0, y || 0, z || 0); partes.push([geo, mat]); };
    const aro = (r, y, alto) => pon(new T.CylinderGeometry(r, r, alto || .05, 18), 'oro', 0, y, 0);
    const rb = { 1: .36, 2: .42, 3: .40, 4: .42, 5: .48, 6: .50 }[tipo];
    pon(torno([[0, 0], [rb, 0], [rb, .09], [0, .09]]), 'marfil');                                  // la peana
    pon(torno([[0, .09], [rb * .86, .09], [rb * .86, .17], [0, .17]]), 'oro');
    pon(torno([[0, .17], [rb * .72, .17], [rb * .72, .25], [rb * .6, .27], [0, .27]]), 'marfil');
    pon(new T.OctahedronGeometry(.075), 'gema', 0, .13, rb * .86);
    if (tipo === M.P) {
      pon(torno([[0, .27], [.2, .27], [.12, .42], [.1, .5], [0, .5]]), 'marfil');
      aro(.17, .52);
      pon(new T.SphereGeometry(.18, 14, 10), 'marfil', 0, .7, 0);
    } else if (tipo === M.R) {
      pon(torno([[0, .27], [.27, .27], [.23, .38], [.23, .76], [.3, .8], [.3, .92], [0, .92]]), 'marfil');
      aro(.245, .7, .06);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; pon(new T.BoxGeometry(.15, .13, .13).rotateY(a), 'marfil', Math.sin(a) * .235, .985, Math.cos(a) * .235); }
      pon(new T.BoxGeometry(.13, .2, .04), 'hueco', 0, .48, .225);
      pon(new T.CylinderGeometry(.065, .065, .04, 10).rotateX(Math.PI / 2), 'hueco', 0, .58, .225);
    } else if (tipo === M.B) {
      pon(torno([[0, .27], [.2, .27], [.12, .42], [.1, .56], [0, .56]]), 'marfil');
      aro(.18, .58);
      pon(torno([[0, .6], [.13, .6], [.2, .72], [.2, .84], [.15, .98], [.07, 1.08], [0, 1.12]]), 'marfil');
      pon(new T.SphereGeometry(.06, 10, 8), 'oro', 0, 1.16, 0);
      pon(new T.BoxGeometry(.045, .3, .05).rotateZ(-.65), 'hueco', .03, .9, .17);
      pon(new T.OctahedronGeometry(.05), 'gema', -.07, .73, .19);
    } else if (tipo === M.N) {
      pon(torno([[0, .27], [.25, .27], [.21, .34], [0, .34]]), 'marfil');
      const forma = pts => { const f = new T.Shape(); pts.forEach((p, i) => (i ? f.lineTo(-p[0], p[1]) : f.moveTo(-p[0], p[1]))); return f; };      // mira a la izquierda, como los de los jefes
      pon(new T.ExtrudeGeometry(forma(PERFIL.cabezaCaballo), { depth: .24, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 1 }), 'marfil', 0, .06, -.12);
      pon(new T.ExtrudeGeometry(forma([[-.2, .3], [-.28, .56], [-.2, .88], [-.08, 1.08], [.03, 1.18], [-.02, 1.02], [-.1, .86], [-.17, .56], [-.13, .3]]), { depth: .12, bevelEnabled: false }), 'oro', 0, .06, -.06);
      pon(new T.SphereGeometry(.035, 8, 6), 'hueco', -.11, .96, .15);
      aro(.215, .36, .05);
    } else if (tipo === M.Q) {
      pon(torno([[0, .27], [.27, .27], [.16, .5], [.12, .8], [.19, .86], [.12, .9], [.17, 1.0], [.24, 1.1], [0, 1.1]]), 'marfil');
      aro(.2, .86); aro(.245, 1.11, .06);
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; pon(new T.ConeGeometry(.05, .18, 6), 'oro', Math.sin(a) * .2, 1.23, Math.cos(a) * .2); }
      pon(new T.SphereGeometry(.08, 10, 8), 'gema', 0, 1.2, 0);
      pon(new T.OctahedronGeometry(.05), 'gema', 0, .66, .15);
    } else {
      pon(torno([[0, .27], [.29, .27], [.18, .5], [.14, .84], [.22, .9], [.14, .94], [.19, 1.02], [.25, 1.14], [0, 1.14]]), 'marfil');
      aro(.22, .9); aro(.26, 1.15, .07);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; pon(new T.BoxGeometry(.1, .11, .08).rotateY(a), 'oro', Math.sin(a) * .23, 1.23, Math.cos(a) * .23); }
      pon(new T.SphereGeometry(.2, 12, 8).scale(1, .55, 1), 'gema', 0, 1.18, 0);
      pon(new T.BoxGeometry(.07, .24, .07), 'oro', 0, 1.42, 0);
      pon(new T.BoxGeometry(.2, .07, .07), 'oro', 0, 1.44, 0);
      pon(new T.OctahedronGeometry(.055), 'gema', 0, .68, .17);
    }
    return partes;
  }
  function crearHojaBasica() {
    const C = 128, W = C * 6, H = C * 2, rt = new T.WebGLRenderTarget(W, H);
    rt.texture.colorSpace = T.SRGBColorSpace;
    const esc = new T.Scene();
    esc.add(new T.HemisphereLight(0xffffff, 0x4a4f68, 1.0));
    const luz = new T.DirectionalLight(0xfff1dc, 1.7); luz.position.set(-4, 6, 6); esc.add(luz);
    const cam = new T.OrthographicCamera(-TAM_SPRITE / 2, TAM_SPRITE / 2, TAM_SPRITE * (1 - APOYO), -TAM_SPRITE * APOYO, 0.1, 30);
    cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
    const tono = c => new T.MeshToonMaterial({ gradientMap: mats.jugador.gradientMap, color: c });
    const bandos = [{ marfil: tono('#f3ead6'), oro: tono('#e0a93a'), gema: tono('#3d9cf0'), hueco: new T.MeshBasicMaterial({ color: '#23202c' }) },
      { marfil: tono('#4a506e'), oro: tono('#c9933a'), gema: tono('#40e0d0'), hueco: new T.MeshBasicMaterial({ color: '#0c0d14' }) }];
    const porPixel = TAM_SPRITE / C;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
    for (const fila of [0, 1]) for (const tipo of [1, 2, 3, 4, 5, 6]) {
      const dentro = new T.Group(), fuera = new T.Group();
      for (const [geo, mat] of modeloBasico(tipo)) dentro.add(new T.Mesh(geo, bandos[fila][mat]));
      dentro.rotation.x = 0.32;                              // un poco inclinada hacia quien mira, para que se vea la peana
      fuera.add(dentro); esc.add(fuera);
      const caja = new T.Box3().setFromObject(fuera, true), tam = caja.getSize(new T.Vector3());
      const sx = (MEDIDA[tipo][0] - 2) * porPixel / tam.x, sy = (MEDIDA[tipo][1] - 2) * porPixel / tam.y;      // menos el contorno, que se añade después
      fuera.scale.set(sx, sy, sx);
      fuera.position.set(-(caja.min.x + caja.max.x) / 2 * sx, -caja.min.y * sy + porPixel, 0);
      const x = COLUMNA[tipo] * C, y = fila === 0 ? C : 0;
      rt.viewport.set(x, y, C, C); rt.scissor.set(x, y, C, C); rt.scissorTest = true;
      renderer.setRenderTarget(rt);
      renderer.autoClear = false; renderer.render(esc, cam); renderer.autoClear = true;
      esc.remove(fuera);
    }
    const crudo = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, crudo);
    renderer.setRenderTarget(null);
    const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H;
    const ctx = lienzo.getContext('2d'), img = ctx.createImageData(W, H), src = new Uint8ClampedArray(W * H * 4), sal = img.data;
    for (let y = 0; y < H; y++) src.set(crudo.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);      // la textura viene de cabeza
    /* como en el pixel art de los jefes: contorno casi negro de un pixel y una línea oscura donde cambia el material */
    const lleno = i => src[i * 4 + 3] > 127;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, q = i * 4, cx = x % C, cy = y % C;
      if (lleno(i)) {
        let f = 1;
        for (const j of [cx < C - 1 ? i + 1 : -1, cy < C - 1 ? i + W : -1]) {
          if (j < 0 || !lleno(j)) continue;
          if (Math.abs(src[q] - src[j * 4]) + Math.abs(src[q + 1] - src[j * 4 + 1]) + Math.abs(src[q + 2] - src[j * 4 + 2]) > 150) f = .38;
        }
        sal[q] = src[q] * f; sal[q + 1] = src[q + 1] * f; sal[q + 2] = src[q + 2] * f; sal[q + 3] = 255;
      } else if ((cx > 0 && lleno(i - 1)) || (cx < C - 1 && lleno(i + 1)) || (cy > 0 && lleno(i - W)) || (cy < C - 1 && lleno(i + W))) {
        sal[q] = 16; sal[q + 1] = 14; sal[q + 2] = 24; sal[q + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    registrarHoja('basico', lienzo);
    rt.dispose();
  }
  /* De quién son las piezas de cada bando en esta partida: las del jefe para él; para ti, las que llevas puestas. */
  const juegoDe = color => { const id = color === 1 ? jefe.id : (equipo.piezas || 'basico'); return hojas[id] ? id : (hojas.basico ? 'basico' : null); };

  function conContorno(g, geo, mat) {
    const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m);
    const b = new T.Mesh(geo, mats.contorno); b.userData.contorno = true; g.add(b);
  }

  function crearPieza(code, sq) {
    const g = new T.Group();
    g.userData = { code, piedra: false, sq };
    if (code === M.OBST && lavas.has(sq)) {
      conContorno(g, geos.lava, mats.lava); g.add(new T.Mesh(geos.lavaCentro, mats.lavaClara));
    } else if (code === M.OBST) {
      geos.raiz.forEach(geo => conContorno(g, geo, mats.raiz));
      g.rotation.y = (sq * 1.7) % 6.28;
    } else {
      const t = M.tipo(code), c = M.color(code), id = juegoDe(c);
      if (id) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: hojas[id][t + '-' + c], alphaTest: 0.5 }));
        sp.center.set(0.5, APOYO); sp.scale.set(TAM_SPRITE, TAM_SPRITE, 1);
        g.add(sp); g.add(new T.Mesh(geos.sombra, mats.sombra));
        g.children[1].position.y = .012;
        g.userData.sprite = sp;
      } else {
        for (const geo of geos[t]) conContorno(g, geo, c === 0 ? mats.jugador : mats.jefe);
        if (t === M.N) g.rotation.y = c === 0 ? 0.5 : Math.PI + 0.5;      // de perfil, girado un poco hacia el rival
      }
    }
    g.position.set(px(sq), 0, pz(sq));
    scene.add(g);
    return g;
  }

  function ponerPiedra(g, si) {
    if (g.userData.code === M.OBST || g.userData.piedra === si) return;
    g.userData.piedra = si;
    if (g.userData.sprite) { g.userData.sprite.material.color.set(si ? '#7b8592' : '#ffffff'); return; }
    const mat = si ? mats.piedra : (M.color(g.userData.code) === 0 ? mats.jugador : mats.jefe);
    g.children.forEach(ch => { if (!ch.userData.contorno) ch.material = mat; });
  }

  /* Deja las piezas exactamente como dice el estado de la partida. */
  function sincronizar() {
    for (let sq = 0; sq < 64; sq++) {
      const code = st.b[sq];
      let g = piezas[sq];
      if (g && g.userData.code !== code) { scene.remove(g); piezas[sq] = g = null; }
      if (code !== M.OBST) lavas.delete(sq);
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
    camera = new T.PerspectiveCamera(22, 1, 0.1, 300);      // lente larga: las piezas de cerca y de lejos se ven casi del mismo tamaño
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
    mats.lava = new T.MeshBasicMaterial({ color: '#e0541a' }); mats.lavaClara = new T.MeshBasicMaterial({ color: '#ffd060' });
    mats.sombra = new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .32, depthWrite: false });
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

    /* el suelo de la arena: cada jefe le pone su dibujo (ver ponerArena) */
    mats.mesa = toon({ color: '#ffffff' });
    suelo = new T.Mesh(new T.PlaneGeometry(48, 44), mats.mesa);
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; scene.add(suelo);
    cantoSuelo = new T.Mesh(new T.BoxGeometry(48, .5, .3), toon({ color: '#0e0a12' }));
    scene.add(cantoSuelo);
    ponerFondo(-5.5);
    geos.calco = new T.PlaneGeometry(1, 1); geos.calco.rotateX(-Math.PI / 2);
    /* cuatro tacos con una gema del color del jefe en las esquinas del marco */
    mats.gema = new T.MeshBasicMaterial({ color: '#49d7e6' });
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) {
      const taco = new T.Mesh(new T.BoxGeometry(.42, .2, .42), mats.filete); taco.position.set(lx * 4.34, -.02, lz * 4.34); scene.add(taco);
      const gema = new T.Mesh(new T.OctahedronGeometry(.13), mats.gema); gema.position.set(lx * 4.34, .13, lz * 4.34); scene.add(gema);
    }

    /* marcas sobre el tablero: se dibujan encima de todo, para que ninguna pieza las tape */
    const encima = extra => new T.MeshBasicMaterial(Object.assign({ transparent: true, depthTest: false, depthWrite: false }, extra));
    const plano = new T.PlaneGeometry(1, 1); plano.rotateX(-Math.PI / 2);
    marcaSel = new T.Mesh(plano, new T.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .6, depthWrite: false }));
    marcaSel.position.y = .006; marcaSel.visible = false; scene.add(marcaSel);
    const matUlt = new T.MeshBasicMaterial({ color: '#7fe9f5', transparent: true, opacity: .3, depthWrite: false });
    for (let i = 0; i < 2; i++) { const m = new T.Mesh(plano, matUlt); m.position.y = .004; m.visible = false; m.userData.sq = 0; scene.add(m); marcasUlt.push(m); }
    const punto = new T.CircleGeometry(.2, 10); punto.rotateX(-Math.PI / 2);
    const aro = new T.RingGeometry(.34, .47, 14); aro.rotateX(-Math.PI / 2);
    const matMarca = encima({ color: '#ffd166', opacity: .95 }), matCap = encima({ color: '#ff5a5a', opacity: .95 }), matObj = encima({ color: '#5cf0ff', opacity: .95 });
    const nueva = (geo, mat) => { const m = new T.Mesh(geo, mat); m.position.y = .02; m.visible = false; m.renderOrder = 10; scene.add(m); return m; };
    for (let i = 0; i < 28; i++) marcas.push({ p: nueva(punto, matMarca), a: nueva(aro, matCap) });
    for (let i = 0; i < 40; i++) marcasObj.push(nueva(aro, matObj));

    new ResizeObserver(encuadrar).observe($('escenario'));
    $('escena').addEventListener('pointerdown', alTocar);
  }

  /* Coloca la cámara para que el tablero ocupe todo el alto disponible: su borde lejano queda bajo el retrato y el
     cercano deja abajo solo el sitio del aviso de turno. En un celular alto la vista queda casi desde arriba,
     así se ven bien todas las casillas. */
  const BORDE = 4.55;
  function encuadrar() {
    const r = $('escenario').getBoundingClientRect();
    if (!r.width || !r.height) return;
    document.documentElement.style.setProperty('--w', r.width + 'px');
    const lw = ANCHO_LOGICO, lh = Math.round(lw * r.height / r.width);
    renderer.setSize(lw, lh, false);
    /* El jefe y su fondo mandan: se quedan con un cuadro del ancho de la pantalla (si cabe) y el tablero ocupa lo demás,
       sin bajar de un alto en que las casillas se sigan viendo bien. Abajo queda el sitio del aviso de turno. */
    const reserva = 0.27 * lw, altoDeseado = Math.max(0.76 * lw, Math.min(0.95 * lw, lh - reserva - 1.0 * lw));
    const yLejos = Math.max(0.5 * lw, Math.min(1.08 * lw, lh - reserva - altoDeseado));
    camera.clearViewOffset(); camera.aspect = 1; camera.updateProjectionMatrix();
    const poner = (ang, d) => { camera.position.set(0, d * Math.sin(ang), d * Math.cos(ang)); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true); };
    const ndc = (x, y, z) => new T.Vector3(x, y, z).project(camera);
    const ajustarDistancia = ang => {                       // la distancia a la que el tablero llena el ancho
      let a = 5, b = 160;
      for (let i = 0; i < 26; i++) { const d = (a + b) / 2; poner(ang, d); if (ndc(BORDE, 0, BORDE).x > 0.93) a = d; else b = d; }
    };
    let a = 0.6, b = 1.42;                                  // de 34 a 81 grados sobre la mesa
    for (let i = 0; i < 18; i++) {
      const ang = (a + b) / 2;
      ajustarDistancia(ang);
      const alto = (ndc(0, 0, -BORDE).y - ndc(0, 0, BORDE).y) / 2 * lw;
      if (alto < altoDeseado) a = ang; else b = ang;
    }
    ajustarDistancia((a + b) / 2);
    const lejos = (1 - ndc(0, 0, -BORDE).y) / 2 * lw, cerca = (1 - ndc(0, -.37, BORDE).y) / 2 * lw, corrimiento = lejos - yLejos;
    camera.setViewOffset(lw, lw, 0, corrimiento, lw, lh);
    camera.updateMatrixWorld(true);
    document.documentElement.style.setProperty('--piso', ((cerca - corrimiento) / lw * r.width + r.width * 0.025) + 'px');
    ajustarGarra();
    colocarCuerpo();
  }

  function aplicarTema(j) {
    const t = j.tema;
    mats.clara.color.set(t.claro); mats.oscura.color.set(t.oscuro);
    mats.marco.color.set(t.marco); mats.filete.color.set(t.filete);
    mats.jugador.color.set(t.piezaJugador); mats.jefe.color.set(t.piezaJefe);
    mats.gema.color.set(t.acento);
    const raiz = document.documentElement.style;
    raiz.setProperty('--acento', t.acento); raiz.setProperty('--calido', t.calido);
    luzCalida.color.set((j.ambiente && j.ambiente.luz3d) || '#ffa040');
  }

  /* =====================================================================
     LA ARENA de cada jefe: el dibujo del suelo, lo que hay regado alrededor
     del tablero y lo que flota en el aire. Todo pixel a pixel.
     ===================================================================== */
  function sembrar(n) { let s = (n >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const numero = texto => { let h = 7; for (const ch of texto) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const ARENA_BASE = { suelo: 'tablones', colores: ['#3a2c3c', '#1c141e', '#4c3c4e', '#c9933a'], cosas: [], clima: [] };

  /* Dibujos del suelo en un cuadro de n x n que se repite. p = [base, sombra, luz, detalle]; al() da números al azar repetibles. */
  const SUELOS = {
    tablones(c, n, p, al) {
      c.fillStyle = p[0]; c.fillRect(0, 0, n, n);
      for (let f = 0; f < n / 8; f++) {
        const y = f * 8, corte = Math.floor(al() * n);
        if (al() < .5) { c.globalAlpha = .22; c.fillStyle = p[2]; c.fillRect(0, y, n, 7); c.globalAlpha = 1; }
        c.fillStyle = p[1]; c.fillRect(0, y + 7, n, 1); c.fillRect(corte, y, 1, 7);
        for (let i = 0; i < 7; i++) { c.fillStyle = al() < .6 ? p[2] : p[1]; c.fillRect(Math.floor(al() * n), y + 1 + Math.floor(al() * 5), 2 + Math.floor(al() * 6), 1); }
        c.fillStyle = p[3]; c.fillRect((corte + 2) % n, y + 3, 1, 1); c.fillRect((corte + n - 2) % n, y + 3, 1, 1);      // clavos
      }
    },
    arena(c, n, p, al) {
      c.fillStyle = p[0]; c.fillRect(0, 0, n, n);
      for (let i = 0; i < 90; i++) { c.fillStyle = i % 3 ? p[1] : p[2]; c.fillRect(Math.floor(al() * n), Math.floor(al() * n), 1, 1); }
      for (let k = 0; k < 4; k++) {                                     // ondas que deja el viento (o la corriente)
        const y0 = 6 + k * 16 + Math.floor(al() * 4), fase = al() * 6.28, amp = 2 + al() * 1.5;
        for (let x = 0; x < n; x++) {
          const y = Math.round(y0 + amp * Math.sin(x / n * Math.PI * 4 + fase));
          c.fillStyle = p[2]; c.fillRect(x, (y + n) % n, 1, 1);
          c.fillStyle = p[1]; c.fillRect(x, (y + 1 + n) % n, 1, 1);
        }
      }
      for (let i = 0; i < 5; i++) { c.fillStyle = p[3]; c.fillRect(Math.floor(al() * n), Math.floor(al() * n), 1, 1); }
    },
    losas(c, n, p, al) {
      c.fillStyle = p[1]; c.fillRect(0, 0, n, n);
      const pinta = (x, y, w, h, col) => { x = (x + n) % n; c.fillStyle = col; c.fillRect(x, y, w, h); if (x + w > n) c.fillRect(0, y, x + w - n, h); };
      for (let f = 0; f < 4; f++) for (let k = 0; k < 2; k++) {         // losas de 32 x 16, trabadas como ladrillos
        const x = k * 32 + (f % 2) * 16, y = f * 16;
        pinta(x + 1, y + 1, 30, 14, p[0]);
        c.globalAlpha = .55; pinta(x + 1, y + 1, 30, 1, p[2]); pinta(x + 1, y + 2, 1, 13, p[2]); c.globalAlpha = 1;      // canto iluminado
        for (let i = 0; i < 5; i++) pinta(x + 3 + Math.floor(al() * 25), y + 3 + Math.floor(al() * 10), 1 + Math.floor(al() * 3), 1, al() < .5 ? p[1] : p[2]);
        if (al() < .45) pinta(x + 4 + Math.floor(al() * 22), y + 4 + Math.floor(al() * 8), 2, 2, p[3]);                   // musgo, brasa u oro entre las piedras
      }
    },
    alfombra(c, n, p) {
      c.fillStyle = p[0]; c.fillRect(0, 0, n, n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const d = Math.abs((x % 16) - 7.5) + Math.abs((y % 16) - 7.5);
        const col = Math.abs(d - 7.5) < .6 ? p[1] : d < 1.2 ? p[3] : (d > 2.4 && d < 3.6) ? p[2] : null;
        if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
      }
    },
    musgo(c, n, p, al) {
      c.fillStyle = p[0]; c.fillRect(0, 0, n, n);
      for (let i = 0; i < 14; i++) { const x = Math.floor(al() * n), y = Math.floor(al() * n), w = 3 + Math.floor(al() * 6); c.fillStyle = p[1]; c.fillRect(x, y, w, 2); c.fillRect(x + 1, y - 1, w - 2, 4); }
      for (let i = 0; i < 46; i++) { const x = Math.floor(al() * n), y = Math.floor(al() * n); c.fillStyle = p[2]; c.fillRect(x, y, 1, 2); c.fillRect(x + 1, y - 1, 1, 1); c.fillRect(x - 1, y - 1, 1, 1); }      // matas de hierba
      for (let i = 0; i < 6; i++) { c.fillStyle = p[3]; c.fillRect(Math.floor(al() * n), Math.floor(al() * n), 1, 1); }
    },
    placas(c, n, p, al) {
      c.fillStyle = p[0]; c.fillRect(0, 0, n, n);
      for (let f = 0; f < 2; f++) for (let k = 0; k < 2; k++) {         // planchas de metal remachadas
        const x = k * 32, y = f * 32;
        c.fillStyle = p[1]; c.fillRect(x, y + 31, 32, 1); c.fillRect(x + 31, y, 1, 32);
        c.fillStyle = p[2]; c.fillRect(x, y, 31, 1); c.fillRect(x, y, 1, 31);
        for (const [dx, dy] of [[3, 3], [27, 3], [3, 27], [27, 27]]) { c.fillStyle = p[3]; c.fillRect(x + dx, y + dy, 2, 2); c.fillStyle = p[1]; c.fillRect(x + dx + 1, y + dy + 2, 2, 1); }
        for (let i = 0; i < 5; i++) { c.fillStyle = al() < .5 ? p[1] : p[2]; c.fillRect(x + 6 + Math.floor(al() * 18), y + 6 + Math.floor(al() * 20), 2 + Math.floor(al() * 5), 1); }
      }
    },
    lodo(c, n, p, al) {
      c.fillStyle = p[0]; c.fillRect(0, 0, n, n);
      for (let i = 0; i < 9; i++) {
        const x = Math.floor(al() * (n - 14)), y = Math.floor(al() * (n - 8)), w = 6 + Math.floor(al() * 8), h = 3 + Math.floor(al() * 3);
        c.fillStyle = p[1]; c.fillRect(x + 1, y, w - 2, h); c.fillRect(x, y + 1, w, h - 2);
        c.fillStyle = p[2]; c.fillRect(x + 2, y, Math.max(1, w - 6), 1);
      }
      for (let i = 0; i < 50; i++) { c.fillStyle = i % 2 ? p[1] : p[2]; c.fillRect(Math.floor(al() * n), Math.floor(al() * n), 1, 1); }
      for (let i = 0; i < 4; i++) { c.fillStyle = p[3]; c.fillRect(Math.floor(al() * n), Math.floor(al() * n), 1, 1); }
    }
  };

  /* Lo que hay regado por el suelo: dibujos de unos pocos pixeles vistos desde arriba. Cada uno dice, pixel por pixel,
     qué color lleva (1 base, 2 sombra, 3 luz; 0 nada). El contorno oscuro se añade solo. */
  const redondo = (n, fn) => (x, y) => { const c = (n - 1) / 2; return fn(Math.hypot(x - c, y - c), Math.atan2(y - c, x - c), x, y); };
  const COSAS = {
    moneda: { w: 8, h: 8, tam: .36, contorno: true, pinta: redondo(8, (r, a, x, y) => (r > 3.3 ? 0 : x + y <= 5 ? 3 : x + y >= 10 ? 2 : 1)) },
    piedra: { w: 10, h: 10, tam: .5, contorno: true, pinta: redondo(10, (r, a, x, y) => (r > 3.6 + .7 * Math.sin(a * 3 + 1) ? 0 : y < 4 && x < 6 ? 3 : y > 5 || x > 7 ? 2 : 1)) },
    hoja: { w: 9, h: 9, tam: .42, contorno: true, pinta: (x, y) => { const u = (x - y) / 1.414, v = (x + y - 8) / 1.414; return (u * u) / 21 + (v * v) / 3.4 > 1 ? 0 : Math.abs(v) < .5 ? 2 : v < 0 ? 3 : 1; } },
    petalo: { w: 5, h: 5, tam: .24, contorno: false, pinta: redondo(5, (r, a, x, y) => (r > 2.3 ? 0 : x + y <= 2 ? 3 : x + y >= 6 ? 2 : 1)) },
    pluma: { w: 14, h: 5, tam: .8, contorno: true, pinta: (x, y) => { const u = (x - 6.5) / 6.8, v = (y - 2) / 2.4; return u * u + v * v > 1 ? 0 : y === 2 ? 3 : x % 3 === 0 ? 2 : 1; } },
    hueso: { w: 10, h: 5, tam: .55, contorno: true, pinta: (x, y) => (y === 2 && x >= 1 && x <= 8 ? 3 : (x <= 1 || x >= 8) && (y === 1 || y === 3) ? 1 : 0) },
    engrane: { w: 14, h: 14, tam: .75, contorno: true, pinta: redondo(14, (r, a, x, y) => (r > 4.4 + (Math.cos(a * 8) > .1 ? 1.9 : 0) || r < 1.6 ? 0 : r < 2.8 ? 2 : r > 3.3 && x + y < 11 ? 3 : 1)) },
    nenufar: { w: 12, h: 12, tam: .62, contorno: true, pinta: redondo(12, (r, a) => (r > 5.2 || (Math.abs(a - .6) < .32 && r > 1) ? 0 : r > 1.4 && Math.abs(Math.sin(a * 3 + .5)) < .16 ? 2 : a < -1 && a > -2.4 && r > 2.4 && r < 4 ? 3 : 1)) },
    hongo: { w: 10, h: 10, tam: .44, contorno: true, pinta: redondo(10, (r, a, x, y) => (r > 4.2 ? 0 : [[3, 3], [6, 2], [5, 6], [2, 6], [7, 5]].some(m => m[0] === x && m[1] === y) ? 3 : x + y >= 12 ? 2 : 1)) },
    concha: { w: 10, h: 9, tam: .46, contorno: true, pinta: (x, y) => { const dx = x - 4.5, dy = y - 8, r = Math.hypot(dx, dy), a = Math.atan2(-dy, dx); return r > 7.6 || a < .45 || a > 2.69 ? 0 : r < 1.6 ? 2 : Math.sin(a * 11) > .2 ? 1 : r > 5 ? 3 : 2; } },
    estrella: { w: 12, h: 12, tam: .55, contorno: true, pinta: redondo(12, (r, a) => (r > 1.9 + 3.6 * Math.pow(Math.abs(Math.cos(2.5 * (a + Math.PI / 2))), 2.4) ? 0 : r < 1.3 ? 3 : r > 3.4 ? 2 : 1)) },
    charco: { w: 20, h: 14, tam: 1.3, contorno: false, pinta: (x, y) => { const dx = (x - 9.5) / 9.5, dy = (y - 6.5) / 6.5, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy) / (1 + .14 * Math.sin(a * 3 + 1) + .08 * Math.sin(a * 5)); return r > .95 ? 0 : r > .8 ? 1 : (y === 3 && x > 5 && x < 11) || (y === 4 && x > 3 && x < 6) ? 3 : 2; } },
    grieta: { w: 24, h: 24, tam: 1.7, contorno: true, trazo: true, luz: true },
    runa: { w: 15, h: 15, tam: .95, contorno: false, luz: true, pinta: redondo(15, (r, a, x, y) => ((r > 5.6 && r < 6.9) || (r < 4 && (x === 7 || y === 7 || x === y || x + y === 14)) ? 1 : 0)) }
  };
  const calcos = {};
  function materialCosa(tipo, p, variante) {
    const k = COSAS[tipo], clave = tipo + p.join('') + (k.trazo ? variante : '');
    if (calcos[clave]) return calcos[clave];
    const w = k.w, h = k.h, g = new Uint8Array(w * h);
    if (k.trazo) {                                         // una grieta: tres ramas que salen del centro torciéndose
      const al = sembrar(variante * 77 + 3);
      for (let rama = 0; rama < 3; rama++) {
        let x = w / 2, y = h / 2, ang = rama * 2.1 + al() * 1.2;
        for (let i = 0; i < 12; i++) {
          const xi = Math.round(x), yi = Math.round(y);
          if (xi < 2 || yi < 2 || xi > w - 3 || yi > h - 3) break;
          g[yi * w + xi] = 1; ang += (al() - .5) * 1.3; x += Math.cos(ang); y += Math.sin(ang);
        }
      }
    } else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = k.pinta(x, y);
    const en = (x, y) => x >= 0 && y >= 0 && x < w && y < h && g[y * w + x] > 0;
    const tex = texturaPixel(w + 2, h + 2, c => {
      const col = [null, p[0], p[1] || p[0], p[2] || p[0]];
      for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
        if (en(x, y)) c.fillStyle = col[g[y * w + x]];
        else if (k.contorno && (en(x - 1, y) || en(x + 1, y) || en(x, y - 1) || en(x, y + 1))) c.fillStyle = k.trazo ? p[1] : '#0b0c14';
        else continue;
        c.fillRect(x + 1, y + 1, 1, 1);
      }
    });
    const mat = k.luz ? new T.MeshBasicMaterial({ map: tex, alphaTest: .5 }) : new T.MeshToonMaterial({ map: tex, gradientMap: mats.jugador.gradientMap, alphaTest: .5 });
    return (calcos[clave] = mat);
  }

  const suelos = {};
  let cosas = [];
  function ponerArena(j) {
    cosas.forEach(m => scene.remove(m)); cosas = [];
    const a = j.arena || ARENA_BASE;
    if (!suelos[j.id]) suelos[j.id] = texturaPixel(64, 64, c => SUELOS[a.suelo](c, 64, a.colores, sembrar(numero(j.id))), 12, 11);
    mats.mesa.map = suelos[j.id]; mats.mesa.needsUpdate = true;
    const al = sembrar(numero(j.id) + 5), botin = !!(j.ambiente && j.ambiente.botin);
    for (const [tipo, n, p] of a.cosas || []) {
      const k = COSAS[tipo];
      for (let i = 0; i < n; i++) {
        const tam = k.tam * (1.15 + al() * .4);
        let x = 0, z = 0, libre = false;
        for (let intento = 0; intento < 40 && !libre; intento++) {
          x = (al() * 2 - 1) * 6.3; z = zFondo + .3 + al() * (9.6 - zFondo);
          libre = !(Math.abs(x) < 4.72 + tam / 2 && Math.abs(z) < 4.72 + tam / 2)          // no encima del tablero
            && !(Math.abs(x) < 2.7 && z > 4.7 && z < 7.3)                                   // ni bajo el aviso de turno y el botón del poder
            && !(botin && Math.hypot(x - PILA.x, z - PILA.z - .4) < 1.9)                    // ni donde se apila el botín
            && cosas.every(m => Math.hypot(m.position.x - x, m.position.z - z) > (tam + m.userData.tam) * .6);
        }
        if (!libre) continue;
        const m = new T.Mesh(geos.calco, materialCosa(tipo, p, i % 4)), mayor = Math.max(k.w, k.h);
        m.scale.set(tam * (k.w + 2) / mayor, 1, tam * (k.h + 2) / mayor);
        m.rotation.y = al() * Math.PI * 2;
        m.position.set(x, MESA_Y + .006 + cosas.length * .0005, z);
        m.userData.tam = tam; m.receiveShadow = !k.luz;
        scene.add(m); cosas.push(m);
      }
    }
  }

  /* Lo que flota en el aire de la arena: unas pocas partículas que cruzan todo el escenario, sin tapar el juego. */
  function ponerClima(j) {
    for (const cl of (j.arena && j.arena.clima) || []) {
      const cols = cl.colores.map(terna), ps = [], vel = cl.vel || .4;
      let antesT = 0;
      const nueva = (W, H, donde) => {
        const p = { x: Math.random() * W, y: Math.random() * H, s: Math.random() * 6.28, c: cols[Math.floor(Math.random() * cols.length)], v: azar(.7, 1.3) };
        if (!donde) { if (cl.tipo === 'cae') p.y = -1; else if (cl.tipo === 'sube') p.y = H; else if (cl.tipo === 'viento') p.x = -1; }
        return p;
      };
      agregarCapa((pix, t, W, H) => {
        const pasos = Math.min(3, (t - antesT) * 9); antesT = t;                // unos 9 pasos por segundo
        while (ps.length < cl.n) ps.push(nueva(W, H, true));
        for (let i = 0; i < ps.length; i++) {
          const p = ps[i];
          if (cl.tipo === 'cae') { p.y += vel * p.v * pasos; p.x += Math.sin(t * 1.6 + p.s) * .35 * pasos; }
          else if (cl.tipo === 'sube') { p.y -= vel * p.v * pasos; p.x += Math.sin(t * 2 + p.s) * .25 * pasos; }
          else if (cl.tipo === 'viento') { p.x += vel * p.v * pasos; p.y += Math.sin(t * 2.2 + p.s) * .3 * pasos; }
          else { p.x += Math.sin(t * .7 + p.s) * .12 * pasos; p.y += Math.cos(t * .5 + p.s * 2) * .1 * pasos; }
          if (p.x < -2 || p.x > W + 2 || p.y < -2 || p.y > H + 2) { ps[i] = nueva(W, H, cl.tipo === 'flota'); continue; }
          if (cl.tipo === 'flota' && Math.sin(t * 2.4 + p.s * 3) < -.2) continue;               // parpadea
          const col = [p.c[0], p.c[1], p.c[2], 215], tenue = [p.c[0], p.c[1], p.c[2], 120];
          pix(p.x, p.y, col);
          if (cl.forma === 'hoja') pix(p.x + (Math.sin(t * 3 + p.s) > 0 ? 1 : -1), p.y - 1, col);
          else if (cl.forma === 'burbuja') { pix(p.x + 1, p.y, tenue); pix(p.x, p.y + 1, tenue); }
        }
      });
    }
  }

  /* ---------- el botín del Capitán: monedas que van y vienen según quién captura ---------- */
  const VALOR = [0, 1, 3, 3, 5, 9, 0];
  const COLUMNAS = [[0, 0], [.66, .12], [-.62, .2], [.3, .62], [-.35, .68], [.98, .7], [1.3, .1], [-1.0, .75]];
  const PILA = { x: -3.4, z: 5.5 }, MESA_Y = -.37;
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
  }
  function volar(g, a, b, ms) {
    return anim(ms, k => { const e = suave(k); g.position.lerpVectors(a, b, e); g.position.y += Math.sin(Math.PI * e) * 3; g.rotation.x = k * 9; }).then(() => { g.rotation.x = 0; });
  }
  function pagar(n, id) {                 // el capitán te paga lo que vale la pieza que le comiste
    for (let k = 0; k < n; k++) {
      const destino = sitio(monedas.length), lado = k % 2 ? 1 : -1, origen = new T.Vector3(lado * 1.5, 0.6, -5.4), g = moneda(origen.x, origen.y, origen.z);
      monedas.push(g); g.visible = false;
      pausa(k * 70).then(() => { if (id !== partida) return; g.visible = true; return volar(g, origen, destino, 460); });
    }
  }
  function cobrar(n, id) {                // y se cobra cuando te come una a ti
    for (let k = 0; k < n && monedas.length; k++) {
      const g = monedas.pop(), origen = g.position.clone(), destino = new T.Vector3((k % 2 ? 1 : -1) * 1.5, 0.6, -5.4);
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
  function estado(texto, alerta) { const e = $('estado'); e.textContent = texto; e.classList.toggle('alerta', !!alerta); pintarPoder(); }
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
    marcasObj.forEach(m => { m.visible = false; });
  }
  function marcarUltima(a, b) {
    [a, b].forEach((sq, i) => { const m = marcasUlt[i]; m.userData.sq = sq; m.visible = !enNiebla(sq); m.position.set(px(sq), .004, pz(sq)); });
  }
  const mismaJugada = (a, b) => !!a && !!b && a.from === b.from && a.to === b.to;
  /* Con la Bandada, tu primera jugada no captura ni da jaque. */
  const sirveDePrimera = m => !m.cap && !m.promo && m.flag !== 2 && m.flag !== 3 && (n => !M.atacada(n, M.rey(n, 1), 0))(M.mover(st, m));
  /* Los hilos del Titiritero te dejan mover una sola pieza; los dados del Tahúr, una sola clase de pieza. */
  const cumple = (m, o) => !o || (o.sq !== undefined ? m.from === o.sq : M.tipo(m.piece) === o.tipo);
  const CON_ARTICULO = ['', 'un peón', 'un caballo', 'un alfil', 'una torre', 'tu dama', 'tu rey'];
  const textoObliga = () => (obliga.sq !== undefined ? 'Los hilos solo te dejan mover esa pieza' : 'Los dados mandan: mueve ' + CON_ARTICULO[obliga.tipo]);
  const jugadasDe = sq => M.legales(st).filter(m => m.from === sq && cumple(m, obliga) && !mismaJugada(m, vetada) && (!doble || sirveDePrimera(m)));
  function seleccionar(sq) {
    limpiarMarcas();
    const ms = jugadasDe(sq);
    if (!ms.length) return;
    sel = sq; movsSel = ms;
    marcaSel.visible = true; marcaSel.position.set(px(sq), .006, pz(sq));
    ms.forEach((m, i) => {
      if (i >= marcas.length) return;
      const o = m.cap && !enNiebla(m.to) ? marcas[i].a : marcas[i].p;        // en la tormenta no se sabe qué hay
      o.visible = true; o.position.set(px(m.to), .02, pz(m.to));
    });
  }

  /* Qué casilla tocaste. Como las piezas son altas y tapan la casilla de atrás, primero se mira si tocaste una
     casilla a la que puedes ir; si no, la pieza que se ve bajo el dedo; y si no, la casilla del tablero. */
  const SUELO = () => new T.Plane(new T.Vector3(0, 1, 0), 0);
  function casillaEn(ev, util) {
    const r = $('escena').getBoundingClientRect();
    const nx = ((ev.clientX - r.left) / r.width) * 2 - 1, ny = -((ev.clientY - r.top) / r.height) * 2 + 1;
    rayo.setFromCamera(new T.Vector2(nx, ny), camera);
    const p = new T.Vector3();
    let plano = -1;
    if (rayo.ray.intersectPlane(SUELO(), p)) { const f = Math.floor(p.x + 4), rr = Math.floor(4 - p.z); if (f >= 0 && f < 8 && rr >= 0 && rr < 8) plano = rr * 8 + f; }
    if (plano >= 0 && util(plano)) return plano;
    const der = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), arr = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    let mejor = -1, prof = Infinity;
    for (let sq = 0; sq < 64; sq++) {
      const g = piezas[sq];
      if (!g || !g.visible || g.userData.code === M.OBST) continue;
      const b = g.position.clone().project(camera), t = g.position.clone().addScaledVector(arr, ALTO_PIEZA[M.tipo(g.userData.code)]).project(camera);
      const d = g.position.clone().addScaledVector(der, .4).project(camera);
      if (Math.abs(nx - b.x) <= Math.abs(d.x - b.x) && ny >= b.y - .01 && ny <= t.y && b.z < prof) { prof = b.z; mejor = sq; }
    }
    return mejor >= 0 ? mejor : plano;
  }

  function alTocar(ev) {
    if (!$('opciones').hidden) { $('opciones').hidden = true; return; }
    if (bloqueado || terminado || !st || st.turn !== 0) return;
    if (apuntando) { tocarObjetivo(casillaEn(ev, sq => objetivos().includes(sq))); return; }
    const sq = casillaEn(ev, c => sel >= 0 && movsSel.some(m => m.to === c));
    if (sq < 0) { limpiarMarcas(); return; }
    const m = movsSel.find(x => x.to === sq);
    if (sel >= 0 && m) { jugar(m); return; }
    const p = st.b[sq];
    if (p === M.OBST) { limpiarMarcas(); estado(lavas.has(sq) ? 'Ahí hay lava: no se pasa' : 'Ahí hay raíces: no se pasa', true); return; }
    if (p && M.color(p) === 0) {
      if (st.stone[sq]) { limpiarMarcas(); estado('No puede moverse: ' + st.stone[sq] + ' turno(s) más', true); return; }
      if (obliga && !jugadasDe(sq).length) { limpiarMarcas(); estado(textoObliga(), true); return; }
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
     LAS TRAMPAS Y LOS PODERES: cada uno cambia la partida (op.estado) y lo muestra a su manera.
     op.mio = lo estás usando tú; entonces el efecto sale de tu lado de la mesa.
     ===================================================================== */
  const aplicar = op => { st = op.estado; sincronizar(); };
  const miLado = x => celdaDe(x || 0, 0, 8.4);

  async function trampaCapitan(op) {
    const sq = op.sq, cambiar = async () => {
      const vieja = piezas[sq]; piezas[sq] = null;
      await desaparecer(vieja, 150);
      aplicar(op);
      await brotar(piezas[sq]);
    };
    const cfg = ret && (jefePorId('capitan').ambiente.tentaculo);
    if (!cfg) { await cambiar(); return; }
    /* El tentáculo sale de debajo de los del retrato (o de tu lado), por donde quede más cerca, y baja sobre el peón. */
    const meta = celdaCasilla(sq, 0.75), lado = meta.x < ret.cols / 2 ? -1 : 1, o = lado < 0 ? cfg.izq : cfg.der;
    const ini = op.mio ? miLado(lado * 4.2) : celdaRetrato(o[0], o[1]), pal = {};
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
    if (ret) { const c = celdaDe(op.mio ? 0 : (op.zona === 'izq' ? -2 : 2), .6, 0); rafaga(c.x - 30, c.y, op.mio ? 110 : 70, ARENA, { vx: 2.6, vmin: .2, vmax: 1.2, radio: op.mio ? 26 : 16, vida: 9 }); }
    if (op.mio) { ciegoJefe = 2; await pausa(700); return; }      // tu versión: el rival juega a ciegas dos turnos
    niebla = { zona: op.zona, turnos: op.turnos };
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

  /* Bandada: n aves girando alrededor de un punto que se va moviendo. */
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
    const ini = op.mio ? miLado() : celdaJefe(.5, .42), fin = celdaCasilla(op.sq, .9), b = bandada(6, [26, 10, 22], [255, 70, 80]);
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
      const ini = celdaJefe(.5, .3), fin = sobre();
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
    const lista = op.mio ? caidasMias : caidas, i = lista.indexOf(op.pieza);
    if (i >= 0) lista.splice(i, 1);
    await brotar(piezas[op.sq], 340);
  }

  async function trampaRelojero(op) {
    const m = op.vetada, g = piezas[m.to];
    let quitar = null;
    const reloj = { k: 0 };
    if (ret) {
      const c = celdaDe(0, .5, 0), R = 17, AMB = [255, 196, 84], OSC = [150, 100, 40];
      quitar = agregarCapa(pix => {
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pix(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R * .8, i % 3 ? OSC : AMB); }
        const mano = (ang, largo, col) => { for (let d = 0; d < largo; d++) pix(c.x + Math.cos(ang) * d, c.y + Math.sin(ang) * d * .8, col); };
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
      const o = op.mio ? miLado() : celdaJefe(.47, .52), d = celdaCasilla(op.de, .6), dist = Math.hypot(d.x - o.x, d.y - o.y), ang = Math.atan2(d.y - o.y, d.x - o.x);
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

  /* ---------- los quince jefes siguientes ---------- */
  const HIELO = [[230, 248, 255], [150, 215, 245], [80, 150, 210]], TIERRA = [[150, 116, 80], [100, 74, 48], [60, 44, 28]], FUEGO = [[255, 230, 130], [255, 122, 32], [150, 40, 20]],
    TELA = [[245, 240, 244], [190, 180, 188], [120, 110, 120]], CHISPA = [[255, 240, 190], [255, 201, 74], [170, 110, 30]], VENENO = [[200, 255, 140], [120, 220, 70], [50, 120, 30]],
    CONFETI = [[255, 90, 122], [224, 176, 64], [150, 90, 220]], ESPEJO = [[255, 255, 255], [224, 112, 255], [110, 90, 200]], RAYO = [[255, 255, 255], [190, 150, 255], [110, 80, 200]];
  const chispas = (sq, n, colores, o) => { if (!ret) return; const c = celdaCasilla(sq, (o && o.alto) || .4); rafaga(c.x, c.y, n, colores, Object.assign({ vmin: .2, vmax: 1, vida: 8 }, o)); };
  const llevar = (de, a) => { const g = piezas[de]; piezas[de] = null; piezas[a] = g; if (g) g.userData.sq = a; return g; };
  const lejania = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));

  async function trampaHielo(op) {                    // la pieza resbala hasta chocar
    chispas(op.de, 16, HIELO);
    await deslizar(llevar(op.de, op.a), op.a, 320 + 70 * lejania(op.de, op.a), 0);
    aplicar(op); chispas(op.a, 12, HIELO);
  }
  async function trampaBufon(op) {                    // la pieza se vuelve otra de menor rango
    const v = piezas[op.sq]; piezas[op.sq] = null;
    chispas(op.sq, 24, CONFETI, { vy: -.5, gravedad: .08 });
    await desaparecer(v, 180); aplicar(op); await brotar(piezas[op.sq], 320);
  }
  async function trampaEspejista(op) {                // dos piezas cambian de lugar entre destellos
    chispas(op.a, 14, ESPEJO); chispas(op.b, 14, ESPEJO);
    await pausa(200);
    const ga = piezas[op.a], gb = piezas[op.b];
    piezas[op.a] = gb; piezas[op.b] = ga; ga.userData.sq = op.b; gb.userData.sq = op.a;
    await Promise.all([deslizar(ga, op.b, 600, 1.4), deslizar(gb, op.a, 600, .3)]);
    aplicar(op);
  }
  /* Titiritero y Tahúr: no cambian el tablero, te atan las manos (o al jefe, si el poder es tuyo) durante un turno. */
  const PUNTOS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  function dado(pix, cx, cy, n) {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) pix(cx + x, cy + y, Math.abs(x) === 4 || Math.abs(y) === 4 ? [70, 50, 34] : [245, 238, 220]);
    for (const i of PUNTOS[n]) pix(cx + ((i % 3) - 1) * 2, cy + (Math.floor(i / 3) - 1) * 2, [40, 20, 20]);
  }
  async function trampaObliga(op) {
    if (op.mio) soloJefe = op.obliga; else obliga = op.obliga;
    if (ret && op.tipo === 'tahur') {                 // el dado rueda y cae en el número de esa pieza (1 peón … 6 rey)
      const c = celdaDe(0, 1, op.mio ? -1.5 : 1.5), d = { k: 0 };
      const quitar = agregarCapa(pix => dado(pix, c.x + (1 - Math.min(1, d.k / .7)) * 18, c.y - Math.abs(Math.sin(d.k * 9)) * 8 * (1 - Math.min(1, d.k / .7)), d.k < .7 ? 1 + Math.floor(Math.random() * 6) : op.pieza));
      await anim(1500, k => { d.k = k; });
      quitar();
    } else await pausa(750);
  }
  /* Mientras dure, se ve sobre el tablero: el hilo que baja hasta la pieza, o una flecha sobre las que sí puedes mover. */
  function capaObliga(pix, t) {
    for (const [o, color] of [[obliga, 0], [soloJefe, 1]]) {
      if (!o || !st || terminado) continue;
      for (let sq = 0; sq < 64; sq++) {
        const p = st.b[sq];
        if (!p || p === M.OBST || M.color(p) !== color || (o.sq !== undefined ? sq !== o.sq : M.tipo(p) !== o.tipo)) continue;
        const c = celdaCasilla(sq, 1.5);
        if (o.sq !== undefined) { for (let y = 0; y < c.y; y++) if ((y + Math.floor(t * 6)) % 7) pix(c.x + Math.round(Math.sin(y * .12 + t) * .6), y, [225, 50, 50, 235]); }
        else { const sube = Math.round(Math.sin(t * 5 + sq)), oro = [255, 207, 74]; pix(c.x, c.y + sube, oro); pix(c.x - 1, c.y - 1 + sube, oro); pix(c.x + 1, c.y - 1 + sube, oro); pix(c.x, c.y - 1 + sube, oro); }
      }
    }
  }
  async function trampaTejedora(op) {                 // telaraña: esas piezas no se mueven dos turnos
    for (const c of op.casillas) chispas(c, 16, TELA, { vmin: .1, vmax: .5, vida: 12 });
    await pausa(220); aplicar(op); await pausa(380);
  }
  async function trampaVolcan(op) {                   // la lava se traga el peón y se queda ahí
    const v = piezas[op.sq]; piezas[op.sq] = null; lavas.add(op.sq);
    chispas(op.sq, 30, FUEGO, { vy: -.9, gravedad: .08, vida: 10 }); temblar();
    await desaparecer(v, 240); aplicar(op); await brotar(piezas[op.sq], 300);
    (op.mio ? caidas : caidasMias).push(M.P);
    if (op.mio) golpear();
  }
  async function trampaDama(op) {                     // la pieza cruza a través de las demás, medio transparente
    const m = op.mov, g = llevar(m.from, m.to), sp = g.userData.sprite;
    chispas(m.from, 10, TELA, { vy: -.3 });
    if (sp) sp.material.opacity = .66;
    await deslizar(g, m.to, 760, 0);
    if (sp) sp.material.opacity = 1;
    aplicar(op); marcarUltima(m.from, m.to); chispas(m.to, 10, TELA, { vy: -.3 });
  }
  async function trampaTopo(op) {                     // el peón se hunde y sale por otro lado
    const g = piezas[op.de], tierra = { vy: -.5, gravedad: .1, alto: .1 };
    chispas(op.de, 18, TIERRA, tierra);
    await anim(280, k => { g.position.y = -1.7 * k; });
    llevar(op.de, op.a); g.position.set(px(op.a), -1.7, pz(op.a));
    chispas(op.a, 18, TIERRA, tierra);
    await anim(320, k => { g.position.y = -1.7 * (1 - k); });
    aplicar(op);
  }
  async function trampaHojalata(op) { aplicar(op); chispas(op.sq, 18, CHISPA); await brotar(piezas[op.sq], 400); }
  async function trampaTormenta(op) {                 // solo marca la casilla: el rayo cae un turno después
    rayos.push({ sq: op.sq, mio: !!op.mio });
    chispas(op.sq, 14, RAYO, { alto: 1.1 });
    await pausa(650);
  }
  function capaRayos(pix, t) {                        // la casilla marcada chisporrotea
    if (terminado) return;
    for (const r of rayos) {
      const c = celdaCasilla(r.sq, .15);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + t * 2; if ((i + Math.floor(t * 9)) % 3) pix(c.x + Math.cos(a) * 3.4, c.y + Math.sin(a) * 2.2, i % 2 ? [255, 255, 255] : [190, 150, 255]); }
    }
  }
  /* Los rayos pendientes caen al empezar el turno de quien los lanzó y destruyen lo que haya en la casilla.
     Nunca a un rey, y tampoco si al quitar esa pieza quedara un rey en jaque fuera de su turno. */
  async function caerRayos(mios, id) {
    for (const r of rayos.filter(x => x.mio === mios)) {
      rayos.splice(rayos.indexOf(r), 1);
      const sq = r.sq, p = st.b[sq];
      if (ret) {
        const c = celdaCasilla(sq, .3), zig = [];
        let x = c.x + azar(-8, 8);
        for (let y = 0; y < c.y; y += 3) { zig.push([x, y]); x += azar(-3, 3) + (c.x - x) * .15; }
        zig.push([c.x, c.y]);
        const quitar = agregarCapa(pix => {
          for (let i = 1; i < zig.length; i++) for (let k = 0; k <= 4; k++) {
            const xx = zig[i - 1][0] + (zig[i][0] - zig[i - 1][0]) * k / 4, yy = zig[i - 1][1] + (zig[i][1] - zig[i - 1][1]) * k / 4;
            pix(xx, yy, RAYO[0]); pix(xx + 1, yy, RAYO[1]);
          }
        });
        temblar(); rafaga(c.x, c.y, 26, RAYO, { vmin: .4, vmax: 1.6, vida: 7 });
        await pausa(280); quitar();
      }
      if (id !== partida) return;
      if (p && p !== M.OBST && M.tipo(p) !== M.K) {
        const n = M.clonar(st);
        n.b[sq] = 0; n.stone[sq] = 0; n.ep = -1;
        if (sq === 0) n.castle &= ~2; else if (sq === 7) n.castle &= ~1; else if (sq === 56) n.castle &= ~8; else if (sq === 63) n.castle &= ~4;
        if (mios ? !M.atacada(n, M.rey(n, 1), 0) : !M.atacada(n, M.rey(n, 0), 1)) {
          const v = piezas[sq]; piezas[sq] = null;
          await desaparecer(v, 200);
          st = n; sincronizar();
          if (M.color(p) === 0) caidasMias.push(M.tipo(p)); else { caidas.push(M.tipo(p)); golpear(); }
        } else decir('El rayo rebotó: esa pieza cubría a un rey.', 2400);
      } else if (!mios) decir('¡Bah! Fallé.', 1600);
      await pausa(220);
      if (id !== partida) return;
    }
  }
  async function trampaAlquimista(op) {               // dos peones se funden en una torre
    for (const sq of op.quita) { const v = piezas[sq]; piezas[sq] = null; chispas(sq, 16, VENENO, { vy: -.5 }); desaparecer(v, 260); }
    await pausa(330); aplicar(op); await brotar(piezas[op.en], 400);
  }
  async function trampaEnjambre(op) {                 // todos los peones dan un paso, en oleada
    const gs = op.pasos.map(([de, a]) => [piezas[de], de, a]);
    gs.forEach(([, de]) => { piezas[de] = null; });
    gs.forEach(([g, , a]) => { piezas[a] = g; g.userData.sq = a; });
    await Promise.all(gs.map(([g, , a], i) => pausa(i * 45).then(() => deslizar(g, a, 380, .35))));
    aplicar(op);
  }
  async function trampaGigante(op) {                  // toda la fila se recorre una casilla
    const gs = [];
    for (let f = 0; f < 8; f++) { const sq = op.fila * 8 + f; if (piezas[sq]) gs.push([piezas[sq], sq]); }
    gs.forEach(([, sq]) => { piezas[sq] = null; });
    gs.forEach(([g, sq]) => { piezas[sq + op.dir] = g; g.userData.sq = sq + op.dir; });
    lavas = new Set([...lavas].map(sq => ((sq >> 3) === op.fila ? sq + op.dir : sq)));
    temblar();
    await Promise.all(gs.map(([g, sq]) => deslizar(g, sq + op.dir, 540, 0)));
    aplicar(op);
  }

  const TRAMPAS = { capitan: trampaCapitan, arena: trampaArena, piedra: trampaPiedra, conde: trampaConde, cuervo: trampaCuervo,
    bosque: trampaBosque, inframundo: trampaInframundo, relojero: trampaRelojero, bruja: trampaBruja, sirena: trampaSirena,
    hielo: trampaHielo, bufon: trampaBufon, espejista: trampaEspejista, titiritero: trampaObliga, tahur: trampaObliga, tejedora: trampaTejedora,
    volcan: trampaVolcan, dama: trampaDama, topo: trampaTopo, hojalata: trampaHojalata, tormenta: trampaTormenta, alquimista: trampaAlquimista,
    enjambre: trampaEnjambre, gigante: trampaGigante };

  /* =====================================================================
     TU PODER ROBADO: un botón bajo el tablero. Se carga con tus turnos; al usarlo eliges el objetivo.
     ===================================================================== */
  const miRecarga = () => jefePorId(miPoder).recarga + 2 - (J.premio(logro(miPoder)).rapido ? 1 : 0);
  const poderListo = () => !!miPoder && miCarga >= miRecarga() && !bloqueado && !terminado && !!st && st.turn === 0 && !doble;
  function pintarPoder() {
    const b = $('btnPoder');
    if (!miPoder || !jefe) { b.hidden = true; return; }
    b.hidden = false;
    const listo = poderListo(), total = miRecarga();
    $('poderNombre').textContent = apuntando ? 'Cancelar' : J.poderes[miPoder].nombre;
    const c = $('poderCarga'); c.innerHTML = '';
    for (let i = 0; i < total; i++) { const e = document.createElement('i'); if (i < miCarga) e.className = 'llena'; c.appendChild(e); }
    b.classList.toggle('listo', listo && !apuntando); b.classList.toggle('apuntando', !!apuntando);
    b.disabled = !listo && !apuntando;
  }
  const objetivos = () => (apuntando ? [...new Set(apuntando.ops.filter(o => apuntando.tocadas.every((s, i) => o.toca[i] === s)).map(o => o.toca[apuntando.tocadas.length]))] : []);
  function marcarObjetivos() {
    marcasObj.forEach(m => { m.visible = false; });
    objetivos().forEach((sq, i) => { if (i < marcasObj.length) { marcasObj[i].visible = true; marcasObj[i].position.set(px(sq), .02, pz(sq)); } });
  }
  function cancelarPoder() { apuntando = null; limpiarMarcas(); estado('Te toca mover'); }
  function tocarObjetivo(sq) {
    if (!objetivos().includes(sq)) { cancelarPoder(); return; }
    apuntando.tocadas.push(sq);
    const hecha = apuntando.ops.find(o => o.toca.length === apuntando.tocadas.length && o.toca.every((s, i) => s === apuntando.tocadas[i]));
    if (hecha) { ejecutarPoder(hecha); return; }
    marcaSel.visible = true; marcaSel.position.set(px(sq), .006, pz(sq));
    marcarObjetivos();
  }
  async function ejecutarPoder(op) {
    const id = partida;
    apuntando = null; limpiarMarcas(); bloqueado = true; miCarga = 0;
    estado('¡Tu poder!', true);
    await TRAMPAS[op.tipo](op);
    if (id !== partida) return;
    if (revisarFin()) return;
    bloqueado = false;
    estado('Te toca mover');
  }
  function usarPoder() {
    if (apuntando) { cancelarPoder(); return; }
    if (!poderListo()) return;
    limpiarMarcas();
    if (miPoder === 'cuervo') {
      if (!M.legales(st).some(sirveDePrimera)) { estado('Ahora no hay jugada extra posible', true); return; }
      miCarga = 0; doble = true;
      if (ret) { const c = celdaDe(0, 1, 0), b = bandada(4, [14, 12, 26], [255, 190, 60]); b.x = c.x; b.y = c.y; b.radio = 14; anim(1100, k => { b.radio = 14 - 8 * k; b.y = c.y - k * 20; }).then(() => b.quitar()); }
      estado('Mueve dos veces: la primera, sin capturar', true);
    } else if (miPoder === 'arena') {
      ejecutarPoder({ tipo: 'arena', mio: true });
    } else if (miPoder === 'relojero') {
      if (!antesJefe || M.legales(antesJefe.st).length < 2) { estado('Ahora no hay nada que deshacer', true); return; }
      rebobinarJefe();
    } else {
      let cual = miPoder;
      if (cual === 'tramposo') {                      // el Comodín: saca al azar el poder de otro jefe, de los que ahora sirvan
        const mazo = Object.keys(J.poderes).filter(k => !['tramposo', 'arena', 'cuervo', 'relojero'].includes(k) && J.misOpciones(k, st, { caidasMias }).length);
        if (!mazo.length) { estado('Ahora no se puede usar', true); return; }
        cual = mazo[Math.floor(Math.random() * mazo.length)];
        decir('Comodín: ' + J.poderes[cual].nombre + '. ' + J.poderes[cual].texto, 4200);
      }
      const ops = J.misOpciones(cual, st, { caidasMias });
      if (!ops.length) { estado(cual === 'inframundo' ? 'Aún no te han comido ninguna pieza' : 'Ahora no se puede usar', true); return; }
      if (ops.length === 1 && !ops[0].toca.length) { ejecutarPoder(ops[0]); return; }       // no hay nada que elegir
      apuntando = { ops, tocadas: [] };
      marcarObjetivos();
      estado(J.poderes[cual].pide, true);
    }
  }
  /* Tu Rebobinar: se deshace la última jugada del jefe y tiene que elegir otra. */
  async function rebobinarJefe() {
    const id = partida, a = antesJefe;
    bloqueado = true; miCarga = 0; antesJefe = null;
    estado('¡Tu poder!', true);
    await trampaRelojero({ vetada: a.m, estado: a.st, mio: true });
    if (id !== partida) return;
    if (a.m.cap) { caidasMias.pop(); if (hayBotin()) pagar(VALOR[M.tipo(a.m.cap)], id); }
    await turnoJefe(id, a.m);
  }

  /* =====================================================================
     DESARROLLO DE LA PARTIDA
     ===================================================================== */
  function soloReyes() { for (let i = 0; i < 64; i++) if (st.b[i] && st.b[i] !== M.OBST && M.tipo(st.b[i]) !== M.K) return false; return true; }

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

  /* Al ganar: qué te llevas según el nivel. Muy fácil no da nada. */
  function repartirPremio() {
    const antesL = logro(jefe.id), ya = J.premio(antesL), ahora = J.premio(nivel), nuevos = [];
    if (nivel > antesL) { progreso[jefe.id] = nivel; guardar('reyes.progreso', progreso); }
    const poder = J.poderes[jefe.id];
    if (ahora.piezas && !ya.piezas) nuevos.push('sus piezas');
    if (ahora.poder && !ya.poder && poder) nuevos.push('su poder, ' + poder.nombre);
    if (ahora.rapido && !ya.rapido && poder) nuevos.push('y ese poder ahora carga más rápido');
    if (nuevos.length) return 'Te quedas con ' + nuevos.join(', ').replace(', y ese', ' y ese') + '. Puedes llevarlo en tu próxima partida.';
    const mejor = J.premio(Math.max(antesL, nivel));
    if (!mejor.piezas) return 'En Muy fácil no hay recompensa. Gánale en Fácil para quedarte con sus piezas.';
    if (!mejor.poder) return 'Gánale en Normal para robarle su poder.';
    if (!mejor.rapido) return 'Gánale en Difícil para que su poder cargue más rápido.';
    return '';
  }

  function terminar(resultado, detalle) {
    terminado = true; bloqueado = true; apuntando = null; doble = false; limpiarMarcas(); agitacion = 0; $('fondo').classList.remove('lista'); $('opciones').hidden = true;
    const t = $('finTitulo'), x = $('finTexto');
    $('finPremio').textContent = resultado === 'gana' ? repartirPremio() : '';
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
    bloqueado = true; limpiarMarcas(); vetada = null; obliga = null;
    await animarJugada(m);
    if (id !== partida) return;
    if (m.cap) { caidas.push(M.tipo(m.cap)); enojar(1500); golpear(); if (hayBotin()) pagar(VALOR[M.tipo(m.cap)], id); }
    if (doble) {                           // la Bandada: esta era la jugada extra; sigues tú
      doble = false;
      st = M.mover(st, m); st.turn = 0; st.ep = -1;
      sincronizar();
      if (revisarFin()) return;
      bloqueado = false;
      estado('Ahora tu jugada normal');
      return;
    }
    st = J.pasarTurno(M.mover(st, m), 0);
    antes = { st: previo, m };
    if (niebla && --niebla.turnos <= 0) quitarNiebla();
    sincronizar();
    if (revisarFin()) return;
    await turnoJefe(id);
  }

  /* rehacer = la jugada que le acabas de deshacer: no la repite y no hace trampa en este intento. */
  async function turnoJefe(id, rehacer) {
    estado('Piensa tu rival…');
    await pausa(380);
    if (id !== partida) return;
    await caerRayos(false, id);                      // su rayo, si dejó uno marcado
    if (id !== partida) return;
    if (revisarFin()) return;
    if (!rehacer) {
      carga = Math.min(carga + 1, recarga());
      actualizarAviso();
      if (carga >= recarga() && !jefe.despues) {
        const op = J.decidir(jefe, st, espera, { caidas, antes, niebla, rayo: rayos.some(r => !r.mio) });
        if (op) {
          decir(jefe.fraseTrampa(op), 3200);
          estado('¡Trampa!', true);
          temblar(); enojar(1800); embestir();
          await pausa(500);
          await TRAMPAS[op.tipo](op);
          if (id !== partida) return;
          carga = 0; espera = 0; actualizarAviso();
          await pausa(300);
          if (op.devuelveTurno) {            // el Relojero: vuelves a mover, pero no esa misma jugada
            if (antes && antes.m.cap) { caidas.pop(); if (hayBotin()) cobrar(VALOR[M.tipo(antes.m.cap)], id); }
            vetada = op.vetada; antes = null;
            bloqueado = false;
            estado('Elige otra jugada', true);
            return;
          }
        } else espera++;
      }
    }
    const aCiegas = ciegoJefe > 0 && !rehacer;
    if (aCiegas) ciegoJefe--;
    /* lo que le ata las manos: tus Hilos o tus Dados; y si le marcaste una pieza valiosa con tu Rayo, suele quitarla de ahí */
    let filtro = null;
    const amenazada = rayos.find(r => r.mio && st.b[r.sq] > 8 && M.VAL[M.tipo(st.b[r.sq])] >= 300);
    if (soloJefe) { const o = soloJefe; filtro = m => cumple(m, o); soloJefe = null; }
    else if (amenazada && Math.random() < [0.2, 0.5, 0.85, 1, 1][nivel]) filtro = m => m.from === amenazada.sq;
    const mov = J.jugada(st, aCiegas ? 0 : nivel, rehacer, filtro);
    if (!mov) { revisarFin(); return; }
    const previo = st;
    await animarJugada(mov);
    if (id !== partida) return;
    if (mov.cap) { caidasMias.push(M.tipo(mov.cap)); if (hayBotin()) cobrar(VALOR[M.tipo(mov.cap)], id); }
    st = J.pasarTurno(M.mover(st, mov), 1);
    antesJefe = { st: previo, m: mov };
    sincronizar();
    await caerRayos(true, id);                       // tu rayo, si dejaste uno marcado
    if (id !== partida) return;
    if (revisarFin()) return;
    /* el Titiritero y el Tahúr hacen su trampa después de mover: te atan las manos para tu turno */
    if (!rehacer && jefe.despues && carga >= recarga()) {
      const op = J.decidirDespues(jefe, st, espera);
      if (op) {
        decir(jefe.fraseTrampa(op), 3200);
        estado('¡Trampa!', true);
        temblar(); enojar(1800); embestir();
        await pausa(400);
        await TRAMPAS[op.tipo](op);
        if (id !== partida) return;
        carga = 0; espera = 0; actualizarAviso();
      } else espera++;
    }
    if (obliga && !M.legales(st).some(m => cumple(m, obliga))) obliga = null;      // no hay forma de cumplir: queda sin efecto
    if (miPoder) miCarga = Math.min(miCarga + 1, miRecarga());
    bloqueado = false;
    if (M.enJaque(st)) { estado('¡Jaque! Te toca mover', true); decir(jefe.frases.jaque, 1800); enojar(900); }
    else if (obliga) estado(textoObliga(), true);
    else estado('Te toca mover');
  }

  async function empezar(j) {
    const id = ++partida;
    quitarNiebla();
    jefe = j; st = M.nuevo(); carga = 0; espera = 0; terminado = false; caidas = []; antes = null; vetada = null; agitacion = 0; enojoHasta = 0;
    miPoder = equipo.poder && tengoPoder(equipo.poder) ? equipo.poder : null;
    miCarga = 0; apuntando = null; doble = false; ciegoJefe = 0; antesJefe = null; caidasMias = [];
    obliga = null; soloJefe = null; rayos = []; lavas = new Set();
    if (equipo.piezas && !tengoPiezas(equipo.piezas)) equipo.piezas = null;
    anims.length = 0; capas.length = 0; bloqueado = true;
    for (let i = 0; i < 64; i++) if (piezas[i]) { scene.remove(piezas[i]); piezas[i] = null; }
    marcasUlt.forEach(m => { m.visible = false; });
    limpiarMarcas();
    $('menu').hidden = true; $('ficha').hidden = true; $('fin').hidden = true; $('burbuja').hidden = true; $('opciones').hidden = true; $('juego').hidden = false;
    $('fondo').classList.remove('lista');
    aplicarTema(j);
    encuadrar();
    prepararBotin();
    cargarCuerpo(j);
    ponerArena(j);
    ponerClima(j);
    agregarCapa(capaObliga); agregarCapa(capaRayos);
    if (!ret || ret.de !== j.id) cargarRetrato(j);
    const c = $('cartel');
    c.hidden = true; c.textContent = j.nombre; void c.offsetWidth; c.hidden = false;
    setTimeout(() => { c.hidden = true; }, 1950);
    estado('');
    await Promise.all([cargarHoja(j), cargarHoja(equipo.piezas && jefePorId(equipo.piezas))]);      // las piezas de ambos bandos
    if (id !== partida) return;
    sincronizar();
    setTimeout(() => { if (id === partida && !terminado) decir(j.frases.entra, 2600); }, 1700);
    bloqueado = false;
    estado('Te toca mover');
  }

  /* ---------- pantallas aparte: elegir rival y ficha del rival ---------- */
  function pintarCartas() {
    const cont = $('cartas');
    cont.innerHTML = '';
    J.lista.forEach(j => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'carta'; b.disabled = !!j.pendiente;
      const foto = document.createElement('div'); foto.className = 'foto';
      foto.style.backgroundImage = 'url("' + j.retrato + '")';
      b.appendChild(foto);
      const lineas = [['n', j.nombre], ['t', j.pendiente ? 'Próximamente' : j.titulo]];
      if (logro(j.id) >= 0) lineas.push(['logro', 'Vencido en ' + J.niveles[logro(j.id)].nombre]);
      lineas.forEach(([cl, tx]) => { const d = document.createElement('div'); d.className = cl; d.textContent = tx; b.appendChild(d); });
      if (!j.pendiente) b.addEventListener('click', () => mostrarFicha(j));
      cont.appendChild(b);
    });
  }
  function mostrarMenu() {
    partida++; bloqueado = true;
    pintarCartas();
    $('fin').hidden = true; $('juego').hidden = true; $('ficha').hidden = true; $('opciones').hidden = true; $('menu').hidden = false;
  }
  function pintarNiveles() {
    [...$('niveles').children].forEach((b, i) => b.classList.toggle('elegido', i === nivel));
    if (!elegido) return;
    const p = J.premio(nivel), poder = J.poderes[elegido.id];
    $('fichaPremio').textContent = !p.piezas ? 'En este nivel no hay recompensa: es para practicar.'
      : 'Si le ganas en este nivel: sus piezas' + (p.poder && poder ? ' y su poder (' + poder.nombre + ')' + (p.rapido ? ', con carga rápida' : '') : '') + '.';
  }
  /* Lo que llevas a la partida: unas piezas y un poder de los que ya ganaste. */
  function pintarEquipo() {
    const ficha = (cont, texto, elegida, alTocarla, hoja) => {
      const b = document.createElement('button');
      b.type = 'button'; if (elegida) b.className = 'elegido';
      if (hoja) { const m = document.createElement('span'); m.className = 'mini'; m.style.backgroundImage = 'url("' + hoja + '")'; b.appendChild(m); }
      b.appendChild(document.createTextNode(texto));
      b.addEventListener('click', alTocarla);
      cont.appendChild(b);
    };
    const nota = (cont, texto) => { const s = document.createElement('span'); s.className = 'vacio'; s.textContent = texto; cont.appendChild(s); };
    const poner = cambio => { Object.assign(equipo, cambio); guardar('reyes.equipo', equipo); pintarEquipo(); };
    if (equipo.piezas && !tengoPiezas(equipo.piezas)) equipo.piezas = null;
    if (equipo.poder && !tengoPoder(equipo.poder)) equipo.poder = null;
    const cp = $('misPiezas'), co = $('misPoderes');
    cp.innerHTML = ''; co.innerHTML = '';
    const conPiezas = J.lista.filter(j => tengoPiezas(j.id)), conPoder = J.lista.filter(j => tengoPoder(j.id));
    ficha(cp, 'Básicas', !equipo.piezas, () => poner({ piezas: null }));
    conPiezas.forEach(j => ficha(cp, j.nombre, equipo.piezas === j.id, () => poner({ piezas: j.id }), j.piezas));
    if (!conPiezas.length) nota(cp, 'Gánale a un jefe en Fácil para quedarte con sus piezas.');
    ficha(co, 'Ninguno', !equipo.poder, () => poner({ poder: null }));
    conPoder.forEach(j => ficha(co, J.poderes[j.id].nombre, equipo.poder === j.id, () => poner({ poder: j.id })));
    if (!conPoder.length) nota(co, 'Gánale a un jefe en Normal para robarle su poder.');
    $('poderTexto').textContent = equipo.poder ? J.poderes[equipo.poder].texto : '';
  }
  function mostrarFicha(j) {
    elegido = j;
    const raiz = document.documentElement.style;
    raiz.setProperty('--acento', j.tema.acento); raiz.setProperty('--calido', j.tema.calido);
    $('fichaFoto').style.backgroundImage = 'url("' + j.retrato + '")';
    $('fichaNombre').textContent = j.nombre;
    $('fichaTitulo').textContent = j.titulo;
    $('fichaTrampa').textContent = j.trampa;
    pintarNiveles(); pintarEquipo();
    $('menu').hidden = true; $('ficha').hidden = false;
  }

  const TUERCA = ['...###...', '.#.###.#.', '..#####..', '####.####', '###...###', '####.####', '..#####..', '.#.###.#.', '...###...'];
  function crearMenu() {
    pintarCartas();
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
    $('btnPoder').addEventListener('click', usarPoder);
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
    pintarCuerpo(ahora);
    pintarGarra(ahora);
    renderer.render(scene, camera);
  }

  import(CDN).then(mod => {
    T = mod;
    crearGeometrias();
    crearEscena();
    crearHojaBasica();
    crearMenu();
    $('cargando').hidden = true;
    $('menu').hidden = false;
    requestAnimationFrame(cuadro);
    /* solo para pruebas */
    window.__reyes = { estado: () => st, jefe: () => jefe, empezar, jugar, legales: () => M.legales(st), bloqueado: () => bloqueado, carga: () => carga,
      cargar: n => { carga = n; actualizarAviso(); }, lento: f => { lento = f; }, nivel: n => { if (n !== undefined) nivel = n; return nivel; }, recarga,
      esperar: n => { espera = n; }, niebla: () => niebla, capas: () => capas.length, monedas: () => monedas.length,
      dar: (id, n) => { progreso[id] = n; guardar('reyes.progreso', progreso); }, equipar: (pz2, pd) => { equipo = { piezas: pz2, poder: pd }; guardar('reyes.equipo', equipo); },
      miCarga: n => { if (n !== undefined) { miCarga = n; pintarPoder(); } return miCarga; }, usarPoder, objetivos, tocar: tocarObjetivo, apuntando: () => !!apuntando,
      doble: () => doble, ciego: () => ciegoJefe, progreso: () => progreso, terminar,
      hoja: id => hojas[id] && hojas[id]['6-0'].image, obliga: () => obliga, soloJefe: () => soloJefe, poner: fen => { st = M.desdeFEN(fen); sincronizar(); }, rayos: () => rayos.length, lavas: () => lavas.size, poder: id => { miPoder = id; miCarga = 99; pintarPoder(); }, cuerpo: () => cuerpo, cosas: () => cosas.length, sel: () => sel, casilla: (x, y) => casillaEn({ clientX: x, clientY: y }, () => false) };
  }).catch(err => {
    console.error(err);
    $('cargando').textContent = 'No pude cargar el motor 3D. Hace falta conexión a internet. Revisa tu conexión y recarga la página.';
  });
})();
