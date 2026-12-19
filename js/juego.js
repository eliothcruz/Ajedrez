/* Reyes Tramposos: escenario en pixel art (el retrato del jefe, que se mueve) con el tablero y las piezas en 3D
   sobre la mesa, y el desarrollo de la partida.
   Todo lo que es pixel art (retrato, chispas, tentáculo de la trampa) se dibuja sobre la MISMA rejilla de celdas
   que el retrato, para que nada desentone. El 3D se dibuja a baja resolución y se amplía sin suavizar. */
(function () {
  'use strict';
  const M = window.Motor, J = window.Jefes;
  const $ = id => document.getElementById(id);
  const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
  const ANCHO_LOGICO = 440;                 // pixeles de ancho con que se dibuja el 3D

  let T, renderer, scene, camera, rayo, luzCalida;
  let st = null, jefe = null, carga = 0, espera = 0, bloqueado = true, terminado = false, partida = 0;
  let nivel = 1, elegido = null;
  let sel = -1, movsSel = [];
  const piezas = new Array(64).fill(null);
  const geos = {}, mats = {};
  let marcas = [], marcaSel, marcasUlt = [];
  const anims = [];

  /* ---------- utilidades ---------- */
  const px = sq => (sq & 7) - 3.5;
  const pz = sq => 3.5 - (sq >> 3);
  const suave = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  let lento = 1;                                  // solo para pruebas: alarga las animaciones
  function anim(ms, fn) { return new Promise(res => anims.push({ t0: performance.now(), ms: ms * lento, fn, res })); }
  const pausa = ms => anim(ms, () => {});

  /* =====================================================================
     EL RETRATO: se lee la imagen celda por celda y se vuelve a pintar cada
     fotograma moviendo unas pocas celdas en las zonas de los tentáculos.
     ===================================================================== */
  let ret = null;      // { cols, rows, base, lienzo, ctx, img, filasEscena, garra... }
  const chispas = [];

  function cargarRetrato(j) {
    ret = null;
    $('retrato').getContext('2d').clearRect(0, 0, $('retrato').width, $('retrato').height);
    if (!j.retrato) return Promise.resolve();
    return new Promise(resolver => {
      const im = new Image();
      im.onload = () => {
        if (jefe !== j) { resolver(); return; }
        const W = im.naturalWidth, H = im.naturalHeight, g = j.rejilla;
        const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
        const tc = tmp.getContext('2d', { willReadFrequently: true });
        tc.drawImage(im, 0, 0);
        const d = tc.getImageData(0, 0, W, H).data;
        const cols = Math.ceil((W - g.fX) / g.pX), rows = Math.ceil((H - g.fY) / g.pY) + 1;
        const base = new Uint8ClampedArray(cols * rows * 4);
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            const x0 = Math.round(g.fX + (c + 0.5) * g.pX), y0 = Math.round(g.fY + (r - 0.5) * g.pY);
            let R = 0, G = 0, B = 0, n = 0;
            for (const [ox, oy] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]]) {      // promedio del centro de la celda
              const x = Math.min(W - 1, Math.max(0, x0 + ox)), y = Math.min(H - 1, Math.max(0, y0 + oy)), a = (y * W + x) * 4;
              R += d[a]; G += d[a + 1]; B += d[a + 2]; n++;
            }
            const o = (r * cols + c) * 4;
            base[o] = R / n; base[o + 1] = G / n; base[o + 2] = B / n; base[o + 3] = 255;
          }
        /* el lienzo del retrato y el de la garra comparten rejilla; el de la garra cubre todo el escenario */
        const altoEsc = H * 1.25;                                     // el escenario mide 10/8 del alto del retrato
        const filasGarra = Math.ceil((altoEsc - (g.fY - g.pY)) / g.pY);
        const lr = $('retrato'), lg = $('garra');
        lr.width = cols; lr.height = rows; lg.width = cols; lg.height = filasGarra;
        const pct = v => (v * 100).toFixed(4) + '%';
        Object.assign(lr.style, { left: pct(g.fX / W), width: pct(cols * g.pX / W), top: pct((g.fY - g.pY) / H), height: pct(rows * g.pY / H) });
        Object.assign(lg.style, { left: pct(g.fX / W), width: pct(cols * g.pX / W), top: pct((g.fY - g.pY) / altoEsc), height: pct(filasGarra * g.pY / altoEsc) });
        const ctx = lr.getContext('2d');
        ret = { W, H, g, cols, rows, base, ctx, img: ctx.createImageData(cols, rows), ultimo: 0, altoEsc, filasGarra, ctxGarra: lg.getContext('2d') };
        const a = j.ambiente;
        const poner = (id, p) => { const e = $(id); e.hidden = !p; if (p) { e.style.left = pct((g.fX + (p[0] + .5) * g.pX) / W); e.style.top = pct((g.fY + (p[1] - .5) * g.pY) / H); } };
        poner('luzAntorcha', a && a.antorcha); poner('luzCristal', a && a.cristal);
        pintarRetrato(performance.now(), true);
        resolver();
      };
      im.onerror = () => resolver();
      im.src = j.retrato;
    });
  }

  function pintarRetrato(ahora, forzar) {
    if (!ret || (!forzar && ahora - ret.ultimo < 120)) return;      // unos 8 dibujos por segundo, como animación de pixel art
    ret.ultimo = ahora;
    const { cols, rows, base } = ret, out = ret.img.data, a = jefe.ambiente || {}, t = ahora / 1000;
    out.set(base);
    for (const o of a.ondas || []) {
      const x0 = Math.max(0, Math.floor(o.cx - o.rx)), x1 = Math.min(cols - 1, Math.ceil(o.cx + o.rx));
      const y0 = Math.max(0, Math.floor(o.cy - o.ry)), y1 = Math.min(rows - 1, Math.ceil(o.cy + o.ry));
      for (let r = y0; r <= y1; r++)
        for (let c = x0; c <= x1; c++) {
          const u = (c - o.cx) / o.rx, v = (r - o.cy) / o.ry, w = 1 - u * u - v * v;      // 1 en el centro, 0 en el borde
          if (w <= 0) continue;
          const f = o.vel * t + o.fase + r * 0.22 - c * 0.1;
          const dx = Math.round(o.ax * w * Math.sin(f)), dy = Math.round(o.ay * w * Math.cos(f * 0.8 + 1));
          if (!dx && !dy) continue;
          const sc = Math.min(cols - 1, Math.max(0, c - dx)), sr = Math.min(rows - 1, Math.max(0, r - dy));
          const s = (sr * cols + sc) * 4, q = (r * cols + c) * 4;
          out[q] = base[s]; out[q + 1] = base[s + 1]; out[q + 2] = base[s + 2];
        }
    }
    const punto = (c, r, col) => {
      c = Math.round(c); r = Math.round(r);
      if (c < 0 || r < 0 || c >= cols || r >= rows) return;
      const q = (r * cols + c) * 4; out[q] = col[0]; out[q + 1] = col[1]; out[q + 2] = col[2];
    };
    if (a.antorcha && Math.random() < 0.55)
      chispas.push({ x: a.antorcha[0] + (Math.random() - .5) * 3, y: a.antorcha[1] - 2, vx: (Math.random() - .3) * .3, vy: -.4 - Math.random() * .45, vida: 9 + Math.random() * 12, tipo: 0 });
    if (a.cristal && Math.random() < 0.3)
      chispas.push({ x: a.cristal[0] + (Math.random() - .5) * 26, y: a.cristal[1] + (Math.random() - .5) * 18, vx: 0, vy: -.05, vida: 4 + Math.random() * 5, tipo: 1 });
    for (let i = chispas.length - 1; i >= 0; i--) {
      const p = chispas[i];
      p.x += p.vx; p.y += p.vy; p.vida--;
      if (p.vida <= 0) { chispas.splice(i, 1); continue; }
      punto(p.x, p.y, p.tipo === 0 ? (p.vida > 8 ? [255, 210, 122] : p.vida > 4 ? [240, 138, 44] : [138, 58, 28]) : (p.vida > 3 ? [184, 251, 255] : [63, 183, 201]));
    }
    if (a.ojos && Math.sin(t * 2.3) > 0.8) for (const o of a.ojos) punto(o[0], o[1], [214, 253, 255]);
    ret.ctx.putImageData(ret.img, 0, 0);
    if (luzCalida) luzCalida.intensity = 26 + Math.random() * 9;
  }

  /* Un punto del tablero 3D, pasado a celdas del lienzo de la garra. */
  function celdaDe(x, y, z) {
    const v = new T.Vector3(x, y, z).project(camera);
    return { x: (((v.x + 1) / 2) * ret.W - ret.g.fX) / ret.g.pX, y: (((1 - v.y) / 2) * ret.altoEsc - (ret.g.fY - ret.g.pY)) / ret.g.pY };
  }

  /* El tentáculo de la trampa, dibujado celda a celda con los colores y el trazo de los del retrato:
     contorno casi negro, cuerpo burdeos con luz arriba y sombra abajo, y ventosas rosadas. k = cuánto ha salido (0 a 1). */
  function dibujarGarra(k, dat) {
    const c = ret.ctxGarra, cols = ret.cols, rows = ret.filasGarra;
    c.clearRect(0, 0, cols, rows);
    if (k <= 0.03) return;
    const pal = dat.pal, N = 110, n = Math.max(3, Math.round(N * k));
    const quien = new Int16Array(cols * rows).fill(-1), cerca = new Float32Array(cols * rows).fill(9);
    const pts = [];
    for (let s = 0; s < n; s++) {
      const u = s / (N - 1), v = 1 - u;
      let x = v * v * dat.a.x + 2 * u * v * dat.c.x + u * u * dat.b.x, y = v * v * dat.a.y + 2 * u * v * dat.c.y + u * u * dat.b.y;
      let tx = 2 * v * (dat.c.x - dat.a.x) + 2 * u * (dat.b.x - dat.c.x), ty = 2 * v * (dat.c.y - dat.a.y) + 2 * u * (dat.b.y - dat.c.y);
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const onda = Math.sin(u * 9 - dat.t * 7) * 1.3 * Math.sin(Math.PI * u);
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
    const img = c.createImageData(cols, rows), o = img.data;
    const color = (q, r, col) => { const i = (r * cols + q) * 4; o[i] = col[0]; o[i + 1] = col[1]; o[i + 2] = col[2]; o[i + 3] = 255; };
    const fuera = (q, r) => q < 0 || r < 0 || q >= cols || r >= rows || quien[r * cols + q] < 0;
    const borde = (q, r) => fuera(q + 1, r) || fuera(q - 1, r) || fuera(q, r + 1) || fuera(q, r - 1);
    for (let r = 0; r < rows; r++)
      for (let q = 0; q < cols; q++) {
        const s = quien[r * cols + q];
        if (s < 0) continue;
        if (borde(q, r)) { color(q, r, pal.contorno); continue; }
        const p = pts[s], luz = ((q + .5 - p.x) * 0.45 + (r + .5 - p.y) * 0.8) / p.r;
        color(q, r, luz > 0.38 ? pal.sombra : luz < -0.5 ? pal.luz : pal.cuerpo);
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
          if (d <= rs) color(q, r, d < rs * 0.42 && rs > 1.3 ? pal.ventosaCentro : pal.ventosa);
        }
    }
    c.putImageData(img, 0, 0);
  }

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
  }

  function crearPieza(code, sq) {
    const g = new T.Group(), t = M.tipo(code), c = M.color(code);
    for (const geo of geos[t]) {
      const m = new T.Mesh(geo, c === 0 ? mats.jugador : mats.jefe);
      m.castShadow = true;
      g.add(m);
      const borde = new T.Mesh(geo, mats.contorno);       // contorno oscuro fino
      borde.userData.contorno = true;
      g.add(borde);
    }
    if (t === M.N) g.rotation.y = c === 0 ? 0.5 : Math.PI + 0.5;      // de perfil, girado un poco hacia el rival
    g.userData = { code, piedra: false, sq };
    g.position.set(px(sq), 0, pz(sq));
    scene.add(g);
    return g;
  }

  function ponerPiedra(g, si) {
    if (g.userData.piedra === si) return;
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
      }
    }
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
    camera = new T.PerspectiveCamera(50, 0.7, 0.1, 100);
    camera.position.set(0, 11.5, 13.2);
    camera.lookAt(0, 4.15, 0.1);
    camera.updateMatrixWorld();
    rayo = new T.Raycaster();

    scene.add(new T.HemisphereLight(0xbcd2ff, 0x1a2238, 0.85));
    const sol = new T.DirectionalLight(0xfff1dc, 1.25);
    sol.position.set(-5, 11, 7);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    sol.shadow.bias = -0.001;
    scene.add(sol);
    luzCalida = new T.PointLight(0xffa040, 30, 16, 1.6);     // la antorcha del camarote
    luzCalida.position.set(-6, 3, -4.5);
    scene.add(luzCalida);

    /* sombreado en seis tonos: ni liso como dibujo animado ni brillante como plástico */
    const pasos = new T.DataTexture(new Uint8Array([60, 100, 140, 180, 220, 255]), 6, 1, T.RedFormat);
    pasos.minFilter = pasos.magFilter = T.NearestFilter; pasos.needsUpdate = true;
    const toon = extra => new T.MeshToonMaterial(Object.assign({ gradientMap: pasos }, extra));
    mats.jugador = toon(); mats.jefe = toon(); mats.piedra = toon({ color: '#8d939c' });
    mats.clara = toon(); mats.oscura = toon(); mats.marco = toon(); mats.filete = toon();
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
    }, 5, 7);
    mats.mesa = toon({ map: madera });
    const mesa = new T.Mesh(new T.PlaneGeometry(40, 28), mats.mesa);
    mesa.rotation.x = -Math.PI / 2; mesa.position.set(0, -.37, 8.4); mesa.receiveShadow = true;
    scene.add(mesa);
    const canto = new T.Mesh(new T.BoxGeometry(40, .5, .3), toon({ color: '#241824' }));
    canto.position.set(0, -.6, -5.55); scene.add(canto);

    /* marcas sobre el tablero */
    const plano = new T.PlaneGeometry(1, 1); plano.rotateX(-Math.PI / 2);
    marcaSel = new T.Mesh(plano, new T.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .6, depthWrite: false }));
    marcaSel.position.y = .006; marcaSel.visible = false; scene.add(marcaSel);
    const matUlt = new T.MeshBasicMaterial({ color: '#7fe9f5', transparent: true, opacity: .3, depthWrite: false });
    for (let i = 0; i < 2; i++) { const m = new T.Mesh(plano, matUlt); m.position.y = .004; m.visible = false; scene.add(m); marcasUlt.push(m); }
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

    /* cuervos de la trampa del Rey Cuervo */
    const dib = ['...##.......', '..####......', '.######.##..', '##########oo', '.########...', '..######....', '...####.....', '....##......', '............'];
    const tc = texturaPixel(12, 9, c => dib.forEach((fila, y) => [...fila].forEach((ch, x) => {
      if (ch === '.') return;
      c.fillStyle = ch === 'o' ? '#e2a52e' : '#17141f'; c.fillRect(x, y, 1, 1);
    })));
    mats.cuervo = new T.SpriteMaterial({ map: tc, transparent: true });

    new ResizeObserver(encuadrar).observe($('escenario'));
    $('escena').addEventListener('pointerdown', alTocar);
  }

  function encuadrar() {
    const r = $('escenario').getBoundingClientRect();
    if (!r.width || !r.height) return;
    const alto = Math.round(ANCHO_LOGICO * r.height / r.width);
    renderer.setSize(ANCHO_LOGICO, alto, false);
    camera.aspect = ANCHO_LOGICO / alto;
    camera.updateProjectionMatrix();
  }

  function aplicarTema(j) {
    const t = j.tema;
    mats.clara.color.set(t.claro); mats.oscura.color.set(t.oscuro);
    mats.marco.color.set(t.marco); mats.filete.color.set(t.filete);
    mats.jugador.color.set(t.piezaJugador); mats.jefe.color.set(t.piezaJefe);
    mats.mesa.color.set(t.mesa).multiplyScalar(2.2);
    const raiz = document.documentElement.style;
    raiz.setProperty('--acento', t.acento); raiz.setProperty('--calido', t.calido);
    luzCalida.visible = !!(j.ambiente && j.ambiente.antorcha);
  }

  /* ---------- pantalla de la partida ---------- */
  let relojBurbuja = 0;
  function decir(texto, ms) {
    const b = $('burbuja');
    b.textContent = texto; b.hidden = false;
    clearTimeout(relojBurbuja);
    relojBurbuja = setTimeout(() => { b.hidden = true; }, ms || 2600);
  }
  function estado(texto, alerta) { const e = $('estado'); e.textContent = texto; e.classList.toggle('alerta', !!alerta); }
  function limpiarMarcas() {
    sel = -1; movsSel = [];
    marcaSel.visible = false;
    marcas.forEach(m => { m.p.visible = m.a.visible = false; });
  }
  function marcarUltima(a, b) {
    [a, b].forEach((sq, i) => { marcasUlt[i].visible = true; marcasUlt[i].position.set(px(sq), .004, pz(sq)); });
  }
  function seleccionar(sq) {
    limpiarMarcas();
    const ms = M.legales(st).filter(m => m.from === sq);
    if (!ms.length) return;
    sel = sq; movsSel = ms;
    marcaSel.visible = true; marcaSel.position.set(px(sq), .006, pz(sq));
    ms.forEach((m, i) => {
      if (i >= marcas.length) return;
      const o = m.cap ? marcas[i].a : marcas[i].p;
      o.visible = true; o.position.set(px(m.to), .012, pz(m.to));
    });
  }

  function casillaEn(ev) {
    const r = $('escena').getBoundingClientRect();
    const v = new T.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(v, camera);
    const hits = rayo.intersectObjects(piezas.filter(Boolean), true);
    if (hits.length) return hits[0].object.parent.userData.sq;
    const p = new T.Vector3();
    if (!rayo.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), p)) return -1;
    const f = Math.floor(p.x + 4), rr = Math.floor(4 - p.z);
    return f >= 0 && f < 8 && rr >= 0 && rr < 8 ? rr * 8 + f : -1;
  }

  function alTocar(ev) {
    if (bloqueado || terminado || !st || st.turn !== 0) return;
    const sq = casillaEn(ev);
    if (sq < 0) { limpiarMarcas(); return; }
    const m = movsSel.find(x => x.to === sq);
    if (sel >= 0 && m) { jugar(m); return; }
    const p = st.b[sq];
    if (p && M.color(p) === 0) {
      if (st.stone[sq]) { limpiarMarcas(); estado('Esa pieza es de piedra: ' + st.stone[sq] + ' turno(s) más', true); return; }
      seleccionar(sq);
    } else limpiarMarcas();
  }

  /* ---------- animaciones de jugadas ---------- */
  function deslizar(g, sq, ms, alto) {
    const ax = g.position.x, az = g.position.z, bx = px(sq), bz = pz(sq);
    return anim(ms, k => { const e = suave(k); g.position.set(ax + (bx - ax) * e, Math.sin(Math.PI * e) * (alto || .5), az + (bz - az) * e); });
  }
  function desaparecer(g, ms) {
    return anim(ms, k => { const s = Math.max(.001, 1 - k); g.scale.set(s, s, s); }).then(() => scene.remove(g));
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

  /* ---------- las tres trampas ---------- */
  async function trampaCapitan(op) {
    const sq = op.sq, cambiar = async () => {
      const vieja = piezas[sq]; piezas[sq] = null;
      await desaparecer(vieja, 150);
      st = op.estado; sincronizar();
      const nueva = piezas[sq];
      await anim(260, k => { const s = .3 + .7 * suave(k) + Math.sin(Math.PI * k) * .2; nueva.scale.set(s, s, s); });
      nueva.scale.set(1, 1, 1);
    };
    const cfg = ret && jefe.ambiente && jefe.ambiente.tentaculo;
    if (!cfg) { await cambiar(); return; }
    /* El tentáculo sale de debajo de los del retrato, por el lado más cercano, y baja sobre el peón. */
    const meta = celdaDe(px(sq), 0.75, pz(sq)), lado = meta.x < ret.cols / 2 ? -1 : 1, o = lado < 0 ? cfg.izq : cfg.der;
    const pal = {};
    for (const k of ['cuerpo', 'sombra', 'luz', 'contorno', 'ventosa', 'ventosaCentro']) pal[k] = rgb(cfg[k]);
    const dat = { a: { x: o[0], y: o[1] }, b: meta, c: { x: meta.x + lado * 13, y: Math.min(o[1], meta.y) - 26 }, pal, t: 0 };
    const t0 = performance.now(), reloj = () => { dat.t = (performance.now() - t0) / 1000; };
    await anim(680, k => { reloj(); dibujarGarra(suave(k), dat); });
    const quieto = anim(600, () => { reloj(); dibujarGarra(1, dat); });
    await cambiar();
    await quieto;
    await anim(520, k => { reloj(); dibujarGarra(1 - suave(k), dat); });
    dibujarGarra(0, dat);
  }

  async function trampaPiedra(op) {
    const g = piezas[op.sq], x0 = g.position.x;
    await anim(480, k => { g.position.x = x0 + Math.sin(k * 42) * .06 * (1 - k); });
    st = op.estado; sincronizar();
    await anim(240, k => { const s = 1 + Math.sin(Math.PI * k) * .16; g.scale.set(s, s, s); });
    g.scale.set(1, 1, 1);
  }

  async function trampaCuervo(op) {
    const m = op.mov, g = piezas[m.from];
    const cu = [0, 1, 2].map(() => { const s = new T.Sprite(mats.cuervo); s.scale.set(.9, .68, 1); scene.add(s); return s; });
    const ini = new T.Vector3(0, 5, -7), sobre = g.position.clone().add(new T.Vector3(0, 1.8, 0));
    await anim(560, k => {
      const e = suave(k);
      cu.forEach((s, i) => {
        const a = ini.clone().add(new T.Vector3((i - 1) * 1.6, 0, 0));
        const b = sobre.clone().add(new T.Vector3((i - 1) * .42, Math.sin(k * 10 + i) * .12, 0));
        s.position.lerpVectors(a, b, e);
      });
    });
    const ax = g.position.x, az = g.position.z, bx = px(m.to), bz = pz(m.to);
    piezas[m.from] = null; piezas[m.to] = g; g.userData.sq = m.to;
    await anim(700, k => {
      const e = suave(k);
      g.position.set(ax + (bx - ax) * e, Math.sin(Math.PI * e) * 1.1, az + (bz - az) * e);
      cu.forEach((s, i) => s.position.set(g.position.x + (i - 1) * .42, g.position.y + 1.8 + Math.sin(k * 14 + i) * .1, g.position.z));
    });
    st = op.estado; sincronizar(); marcarUltima(m.from, m.to);
    const fin = cu.map(s => s.position.clone());
    await anim(480, k => cu.forEach((s, i) => s.position.set(fin[i].x + (i - 1) * 3 * k, fin[i].y + 4.5 * k, fin[i].z - 3 * k)));
    cu.forEach(s => scene.remove(s));
  }

  const TRAMPAS = { capitan: trampaCapitan, piedra: trampaPiedra, cuervo: trampaCuervo };

  /* ---------- desarrollo de la partida ---------- */
  function soloReyes() { for (let i = 0; i < 64; i++) if (st.b[i] && M.tipo(st.b[i]) !== M.K) return false; return true; }
  const recarga = () => jefe.recarga + J.niveles[nivel].extra;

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
    terminado = true; bloqueado = true; limpiarMarcas();
    const t = $('finTitulo'), x = $('finTexto');
    if (resultado === 'gana') { t.textContent = '¡Jaque mate! Ganaste'; x.textContent = jefe.nombre + ': «' + jefe.frases.pierde + '»'; }
    else if (resultado === 'pierde') { t.textContent = 'Jaque mate. Perdiste'; x.textContent = jefe.nombre + ': «' + jefe.frases.gana + '»'; }
    else { t.textContent = 'Tablas'; x.textContent = detalle; }
    estado('Partida terminada');
    setTimeout(() => { if (terminado) $('fin').hidden = false; }, 900);
  }

  async function jugar(m) {
    const id = partida;
    bloqueado = true; limpiarMarcas();
    await animarJugada(m);
    if (id !== partida) return;
    st = M.mover(st, m);
    st = { b: st.b, turn: st.turn, castle: st.castle, ep: st.ep, stone: st.stone.map(v => (v > 0 ? v - 1 : 0)) };
    sincronizar();
    if (revisarFin()) return;
    await turnoJefe(id);
  }

  async function turnoJefe(id) {
    estado('Piensa tu rival…');
    await pausa(380);
    if (id !== partida) return;
    carga = Math.min(carga + 1, recarga());
    if (carga >= recarga()) {
      const op = J.decidir(jefe, st, espera);
      if (op) {
        decir(jefe.fraseTrampa(op), 3200);
        estado('¡Trampa!', true);
        await pausa(500);
        await TRAMPAS[op.tipo](op);
        if (id !== partida) return;
        carga = 0; espera = 0;
        await pausa(350);
      } else espera++;
    }
    const mov = J.jugada(st, nivel);
    if (!mov) { revisarFin(); return; }
    await animarJugada(mov);
    if (id !== partida) return;
    st = M.mover(st, mov);
    sincronizar();
    if (revisarFin()) return;
    if (M.enJaque(st)) { estado('¡Jaque! Te toca mover', true); decir(jefe.frases.jaque, 1800); }
    else estado('Te toca mover');
    bloqueado = false;
  }

  function empezar(j) {
    partida++;
    jefe = j; st = M.nuevo(); carga = 0; espera = 0; terminado = false;
    anims.length = 0; chispas.length = 0;
    for (let i = 0; i < 64; i++) if (piezas[i]) { scene.remove(piezas[i]); piezas[i] = null; }
    marcasUlt.forEach(m => { m.visible = false; });
    limpiarMarcas();
    $('menu').hidden = true; $('ficha').hidden = true; $('fin').hidden = true; $('burbuja').hidden = true; $('juego').hidden = false;
    aplicarTema(j);
    encuadrar();
    sincronizar();
    if (!ret || ret.de !== j.id) cargarRetrato(j).then(() => { if (ret) ret.de = j.id; });
    else ret.ctxGarra.clearRect(0, 0, ret.cols, ret.filasGarra);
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
    $('fin').hidden = true; $('juego').hidden = true; $('ficha').hidden = true; $('menu').hidden = false;
  }

  function pintarNiveles() {
    [...$('niveles').children].forEach((b, i) => b.classList.toggle('elegido', i === nivel));
  }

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

  function crearMenu() {
    const cont = $('cartas');
    J.lista.forEach(j => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'carta'; b.disabled = !j.retrato;
      const foto = document.createElement('div'); foto.className = 'foto';
      if (j.retrato) foto.style.backgroundImage = 'url("' + j.retrato + '")'; else foto.textContent = '?';
      b.appendChild(foto);
      [['n', j.nombre], ['t', j.retrato ? j.titulo : 'Retrato pendiente']].forEach(([cl, tx]) => {
        const d = document.createElement('div'); d.className = cl; d.textContent = tx; b.appendChild(d);
      });
      if (j.retrato) b.addEventListener('click', () => mostrarFicha(j));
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
    window.__reyes = { estado: () => st, jefe: () => jefe, empezar, jugar, legales: () => M.legales(st), bloqueado: () => bloqueado, carga: () => carga,
      cargar: n => { carga = n; }, lento: f => { lento = f; }, nivel: n => { if (n !== undefined) nivel = n; return nivel; }, recarga };     // solo para pruebas
  }).catch(err => {
    console.error(err);
    $('cargando').textContent = 'No pude cargar el motor 3D. Hace falta conexión a internet. Revisa tu conexión y recarga la página.';
  });
})();
