/* Fondos de Reyes Tramposos: el lugar de cada jefe, pintado pixel a pixel.

   Detrás del jefe no va su retrato sino su mundo: siluetas en capas (lo lejano más claro, lo cercano más oscuro)
   sobre un cielo en degradado tramado. Lo interesante va a los lados y arriba, porque el centro lo tapa el jefe.
   Cada fondo devuelve además sus luces (resplandores que laten) y sus emisores (partículas propias del lugar). */
(function (g) {
  'use strict';
  const TRAMA = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];           // tramado ordenado de 4 x 4
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function sembrar(n) { let s = (n >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const numero = texto => { let h = 7; for (const ch of texto) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

  function lienzo(W, H) {
    const d = new Uint8ClampedArray(W * H * 4);
    const umbral = (x, y) => (TRAMA[(y & 3) * 4 + (x & 3)] + .5) / 16;
    const L = {
      W, H, d,
      p(x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; },
      caja(x, y, w, h, c) { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) L.p(x + a, y + b, c); },
      /* degradado de arriba abajo entre varios colores, mezclados con tramado */
      cielo(colores, hasta) {
        const cs = colores.map(rgb), fin = hasta || H - 1;
        for (let y = 0; y < H; y++) {
          const t = Math.min(1, y / fin) * (cs.length - 1), i = Math.min(cs.length - 2, Math.floor(t)), f = t - i;
          for (let x = 0; x < W; x++) L.p(x, y, f > umbral(x, y) ? cs[i + 1] : cs[i]);
        }
      },
      /* un disco (sol, luna, claro de luz) con un halo tramado alrededor */
      disco(cx, cy, r, c, halo, ancho) {
        const a = ancho || 5;
        for (let y = Math.floor(cy - r - a); y <= cy + r + a; y++) for (let x = Math.floor(cx - r - a); x <= cx + r + a; x++) {
          const dd = Math.hypot(x - cx, y - cy);
          if (dd <= r) { if (c) L.p(x, y, c); } else if (halo && dd <= r + a && 1 - (dd - r) / a > umbral(x, y)) L.p(x, y, halo);
        }
      },
      /* una franja de color a medias (niebla, nubes, rayos): densidad entre 0 y 1, o una función de (x, y) */
      tramado(x, y, w, h, c, densidad) {
        for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
          const dn = typeof densidad === 'function' ? densidad(a / w, b / h) : densidad;
          if (dn > umbral(x + a, y + b)) L.p(x + a, y + b, c);
        }
      },
      /* rellena desde una línea de alturas hasta abajo: montes, dunas, colinas */
      perfil(alturas, c) { for (let x = 0; x < W; x++) for (let y = alturas[x]; y < H; y++) L.p(x, y, c); },
      linea(x0, y0, x1, y1, c, grosor) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let k = 0; k < (grosor || 1); k++) L.p(x + k, y, c); }
      }
    };
    return L;
  }

  /* ---------- piezas con que se arman los paisajes ---------- */
  function sierra(al, W, y0, amp, paso) {                 // una cresta quebrada
    const a = []; let y = y0;
    for (let x = 0; x < W; x++) { y += (al() - .5) * paso; y = Math.max(y0 - amp, Math.min(y0 + amp, y)); a.push(Math.round(y)); }
    return a;
  }
  const dunas = (W, y0, amp, largo, fase) => Array.from({ length: W }, (_, x) => Math.round(y0 + amp * Math.sin(x / largo + fase) + amp * .4 * Math.sin(x / (largo * .37) + fase * 2)));
  function estrellas(L, al, n, hasta, c) { for (let i = 0; i < n; i++) L.p(Math.floor(al() * L.W), Math.floor(al() * hasta), c); }
  function piramide(L, cx, yBase, h, luz, sombra) {
    for (let k = 0; k <= h; k++) for (let x = cx - k; x <= cx + k; x++) L.p(x, yBase - h + k, x > cx + k * .15 ? luz : sombra);
  }
  /* torre de castillo: con almenas, o con aguja si se da "punta"; "luz" enciende unas ventanas */
  function torre(L, x, yBase, w, h, c, luz, al, punta) {
    L.caja(x, yBase - h, w, h + 40, c);
    if (punta) for (let k = 0; k < punta; k++) { const m = Math.max(1, Math.round(w * (1 - k / punta))); L.caja(x + Math.floor((w - m) / 2), yBase - h - 1 - k, m, 1, c); }
    else { L.caja(x - 1, yBase - h - 1, w + 2, 2, c); for (let i = -1; i <= w; i += 2) L.caja(x + i, yBase - h - 3, 1, 2, c); }
    if (luz) for (let i = 0, n = 1 + Math.floor(w * h / 70); i < n; i++) L.caja(x + 1 + Math.floor(al() * Math.max(1, w - 2)), yBase - h + 3 + Math.floor(al() * Math.max(1, h - 8)), 1, 2, luz);
  }
  /* árbol seco: el tronco se va abriendo en ramas cada vez más cortas; devuelve las puntas */
  function arbolSeco(L, x, yBase, alto, c, al) {
    const puntas = [];
    (function rama(x0, y0, ang, largo, grosor) {
      const x1 = x0 + Math.sin(ang) * largo, y1 = y0 - Math.cos(ang) * largo;
      L.linea(x0, y0, x1, y1, c, grosor);
      if (largo < 4) { puntas.push([x1, y1]); return; }
      rama(x1, y1, ang - (.35 + al() * .5), largo * (.6 + al() * .15), Math.max(1, grosor - 1));
      rama(x1, y1, ang + (.35 + al() * .5), largo * (.6 + al() * .15), Math.max(1, grosor - 1));
    })(x, yBase, (al() - .5) * .2, alto * .42, 3);
    return puntas;
  }
  function troncos(L, al, n, wmin, wmax, c, luz, x0, x1) {
    for (let i = 0; i < n; i++) {
      const w = wmin + Math.floor(al() * (wmax - wmin + 1)), x = Math.floor(x0 + al() * (x1 - x0 - w));
      L.caja(x, 0, w, L.H, c);
      if (luz) for (let y = 0; y < L.H; y++) if (al() < .5) L.p(x, y, luz);
      const yr = 20 + Math.floor(al() * 40), lado = al() < .5 ? -1 : 1;            // una rama rota
      L.linea(lado < 0 ? x : x + w - 1, yr, (lado < 0 ? x : x + w - 1) + lado * (3 + al() * 5), yr - 3 - al() * 4, c);
    }
  }
  function columna(L, x, w, y0, c, luz) {
    L.caja(x, y0, w, L.H, c); L.caja(x - 1, y0, w + 2, 2, c); L.caja(x - 1, y0 + 4, w + 2, 1, c);
    if (luz) L.caja(x, y0 + 5, 1, L.H, luz);
  }
  function engrane(L, cx, cy, R, dientes, c, hueco) {
    for (let y = Math.floor(cy - R - 4); y <= cy + R + 4; y++) for (let x = Math.floor(cx - R - 4); x <= cx + R + 4; x++) {
      const r = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx);
      if (r > R + (Math.cos(a * dientes) > 0 ? 3 : 0)) continue;
      if (r < R * .62 && r > R * .24 && Math.abs(Math.sin(a * 2.5)) > .3) { if (hueco) L.p(x, y, hueco); continue; }       // entre los rayos se ve el fondo
      L.p(x, y, c);
    }
  }
  function aro(L, cx, cy, r, grosor, c) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dd = Math.hypot(x - cx, y - cy);
      if (dd <= r && dd > r - grosor) L.p(x, y, c);
    }
  }

  /* un árbol en primer plano, pegado a un lado: tronco de borde irregular, con corteza y raíces (no una franja lisa) */
  function arbolCercano(L, al, lado, ancho, c, corteza) {
    const fase = al() * 6;
    for (let y = 0; y < L.H; y++) {
      const w = Math.round(ancho + 1.6 * Math.sin(y * .09 + fase) + (y > 88 ? (y - 88) * .45 : 0) + (y < 14 ? (14 - y) * .5 : 0));
      for (let k = 0; k < w; k++) {
        const x = lado < 0 ? k : L.W - 1 - k;
        L.p(x, y, k === w - 1 || (al() < .16 && k > 0) ? corteza : c);
      }
    }
  }
  function pino(L, x, yBase, h, c) {
    for (let k = 0; k < h; k++) { const m = Math.floor((k % Math.max(3, Math.floor(h / 3))) * .7 + k * .22); L.caja(x - m, yBase - h + k, 2 * m + 1, 1, c); }
    L.caja(x, yBase, 1, 3, c);
  }
  function cruz(L, x, y, c) { L.caja(x, y - 8, 1, 9, c); L.caja(x - 2, y - 6, 5, 1, c); }
  function lapida(L, x, y, c) { L.caja(x, y - 5, 5, 6, c); L.caja(x + 1, y - 6, 3, 1, c); }
  function cortina(L, x0, ancho, c1, c2) { for (let x = x0; x < x0 + ancho; x++) L.caja(x, 0, 1, L.H, (x - x0) % 5 < 3 ? c1 : c2); }
  function nube(L, cx, cy, rx, ry, c, densidad) {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d < 1) L.tramado(x, y, 1, 1, c, densidad * (1 - d * .7));
    }
  }

  /* ---------- los lugares ---------- */
  const LUGARES = {
    /* Diablo de Arena: el desierto al caer la tarde, con pirámides y un sol enorme */
    arena(L, al) {
      L.cielo(['#160e2a', '#3a1838', '#7a2e30', '#c4642a', '#f0aa4c'], 74);
      estrellas(L, al, 18, 30, [255, 236, 200]);
      L.disco(82, 36, 12, rgb('#ffe2a0'), rgb('#f6c068'), 7);
      L.perfil(dunas(L.W, 70, 3, 13, 1), rgb('#8a4426'));
      piramide(L, 16, 72, 20, rgb('#a85a30'), rgb('#6a3020'));
      piramide(L, 34, 73, 11, rgb('#a85a30'), rgb('#6a3020'));
      L.perfil(dunas(L.W, 80, 4, 17, 4), rgb('#5a2a1c'));
      L.perfil(dunas(L.W, 93, 5, 23, 2), rgb('#361812'));
      return { luces: [{ x: .83, y: .32, tam: .6, color: '255,190,110', ritmo: 'pulso' }], emisores: [] };
    },
    /* Rey de Piedra: su ciudadela en la montaña, bajo la lluvia */
    piedra(L, al) {
      L.cielo(['#0a1016', '#121e28', '#1c2e3a', '#2a4450', '#365660'], 84);
      L.tramado(0, 16, L.W, 7, rgb('#22343e'), (u, v) => .55 * Math.sin(v * Math.PI));
      L.tramado(0, 30, L.W, 5, rgb('#1c2e3a'), (u, v) => .4 * Math.sin(v * Math.PI));
      L.perfil(sierra(al, L.W, 58, 12, 6), rgb('#1a2a34'));
      const oscuro = rgb('#0e1820'), verde = rgb('#5fe39a');
      L.perfil(sierra(al, L.W, 78, 5, 3), rgb('#121e28'));
      torre(L, 3, 76, 10, 36, oscuro, verde, al); torre(L, 15, 78, 6, 22, oscuro, verde, al); torre(L, 22, 80, 5, 12, oscuro, null, al);
      torre(L, 84, 76, 11, 40, oscuro, verde, al); torre(L, 76, 78, 6, 20, oscuro, verde, al); torre(L, 70, 80, 5, 11, oscuro, null, al);
      L.perfil(sierra(al, L.W, 98, 5, 5), rgb('#070c11'));
      return {
        luces: [{ x: .09, y: .5, tam: .4, color: '95,227,154', ritmo: 'pulso' }, { x: .9, y: .46, tam: .4, color: '95,227,154', ritmo: 'pulso' }],
        emisores: [{ x: 0, y: 0, w: 1.2, h: .03, ritmo: 1.3, vida: [40, 60], colores: ['120,150,170', '90,120,140'], tipo: 'cae', vx: -.35, vy: 2.3 }]
      };
    },
    /* El Conde: su castillo de agujas bajo una luna de sangre, tras la reja */
    conde(L, al) {
      L.cielo(['#08040e', '#180818', '#300c20', '#4c1226', '#641a2a'], 90);
      estrellas(L, al, 16, 44, [200, 170, 190]);
      L.disco(17, 32, 12, rgb('#c2263a'), rgb('#7a1830'), 6);
      for (const [x, y] of [[13, 28], [20, 35], [22, 27], [12, 36], [17, 31]]) L.caja(x, y, 2, 2, rgb('#9a1c30'));
      L.perfil(sierra(al, L.W, 74, 4, 3), rgb('#1c0812'));
      const muro = rgb('#10050b'), vela = rgb('#f2b04a');
      L.caja(66, 62, 33, 60, muro);
      torre(L, 68, 62, 6, 16, muro, vela, al, 9); torre(L, 77, 62, 9, 30, muro, vela, al, 14); torre(L, 89, 62, 7, 12, muro, vela, al, 8);
      for (let i = 0; i < 7; i++) L.caja(68 + Math.floor(al() * 28), 66 + Math.floor(al() * 10), 1, 2, vela);
      arbolSeco(L, 6, 88, 30, rgb('#0c0408'), al);
      const hierro = rgb('#070307');
      for (let x = 1; x < L.W; x += 4) { L.caja(x, 93, 1, 30, hierro); L.p(x, 92, hierro); L.p(x - 1, 94, hierro); L.p(x + 1, 94, hierro); }
      L.caja(0, 98, L.W, 1, hierro);
      return { luces: [{ x: .17, y: .28, tam: .6, color: '255,60,80', ritmo: 'pulso' }, { x: .82, y: .5, tam: .3, color: '255,170,70', ritmo: 'llama' }], emisores: [] };
    },
    /* Rey Cuervo: su torre de noche, con luna llena y un árbol lleno de cuervos */
    cuervo(L, al) {
      L.cielo(['#0a0818', '#16102e', '#261c4a', '#3a2c66', '#4c3c7c'], 92);
      estrellas(L, al, 26, 52, [220, 210, 255]);
      L.disco(15, 30, 11, rgb('#ece6ff'), rgb('#8a7ac0'), 6);
      for (const [x, y] of [[12, 27], [18, 33], [16, 25]]) L.caja(x, y, 2, 2, rgb('#c8c0ea'));
      L.perfil(sierra(al, L.W, 80, 3, 3), rgb('#161030'));
      const muro = rgb('#0e0a20');
      torre(L, 2, 84, 8, 30, muro, rgb('#ffb347'), al, 11); torre(L, 12, 84, 5, 16, muro, rgb('#ffb347'), al, 7);
      const negro = rgb('#07050f'), puntas = arbolSeco(L, 88, 100, 62, negro, al);
      for (let i = 0; i < puntas.length; i += 3) {                                 // cuervos posados en las ramas
        const [x, y] = puntas[i];
        L.caja(x - 1, y - 2, 3, 2, negro); L.p(x + 2, y - 2, negro); L.p(x - 2, y - 1, negro); L.p(x + 1, y - 2, [255, 190, 60]);
      }
      L.perfil(sierra(al, L.W, 102, 3, 2), negro);
      return { luces: [{ x: .15, y: .26, tam: .6, color: '200,190,255', ritmo: 'pulso' }], emisores: [] };
    },
    /* Rey del Bosque: lo hondo del bosque, con un claro de luz al fondo */
    bosque(L, al) {
      L.cielo(['#040c08', '#0a1c10', '#123018', '#1c4622', '#28582a'], 78);
      L.disco(50, 58, 22, rgb('#2e6a32'), rgb('#22552a'), 12);
      troncos(L, al, 12, 2, 4, rgb('#143220'), null, 8, 92);
      L.tramado(0, 58, L.W, 18, rgb('#3a7a3a'), (u, v) => .3 * Math.sin(v * Math.PI));
      troncos(L, al, 6, 4, 7, rgb('#0a1c10'), rgb('#123018'), 6, 94);
      for (let i = 0; i < 9; i++) {                                                // lianas
        const x = Math.floor(al() * L.W), largo = 12 + Math.floor(al() * 30), fase = al() * 6;
        for (let y = 0; y < largo; y++) { const xx = x + Math.round(Math.sin(y * .25 + fase) * 1.5); L.p(xx, y, rgb('#081408')); if (y % 5 === 2) L.p(xx + 1, y, rgb('#1c4622')); }
      }
      const tronco = rgb('#0e2416'), corteza = rgb('#1c4024');
      arbolCercano(L, al, -1, 6, tronco, corteza); arbolCercano(L, al, 1, 7, tronco, corteza);
      L.linea(6, 34, 15, 25, tronco, 2); L.linea(92, 46, 82, 37, tronco, 2);                  // ramas
      for (const [x, y] of [[15, 24], [17, 26], [13, 22], [82, 36], [80, 38], [84, 34]]) L.caja(x, y, 2, 2, rgb('#2a5a2e'));      // hojas en las puntas
      for (let i = 0; i < 16; i++) { const x = Math.floor(al() * L.W), h = 3 + Math.floor(al() * 5); L.caja(x, 100 - h, 1, h, rgb('#16361c')); L.p(x + 1, 100 - h + 1, rgb('#2a5a2e')); }      // helechos
      L.perfil(sierra(al, L.W, 100, 2, 2), rgb('#0a1c10'));
      return { luces: [{ x: .5, y: .5, tam: .9, color: '120,230,110', ritmo: 'pulso' }], emisores: [] };
    },
    /* Rey del Inframundo: una caverna con columnas, cadenas y fuego cian */
    inframundo(L, al) {
      L.cielo(['#05030a', '#0c0818', '#150e2a', '#1e1440', '#241a4c'], 86);
      L.disco(50, 80, 24, rgb('#1a4a5c'), rgb('#143a4a'), 14);
      for (const [x, w, y0] of [[22, 5, 20], [72, 5, 24], [36, 3, 34], [60, 3, 30]]) columna(L, x, w, y0, rgb('#120c24'), rgb('#1e1638'));
      const roca = rgb('#080512');
      for (let i = 0; i < 13; i++) {                                               // estalactitas
        const x = Math.floor(al() * L.W), w = 3 + Math.floor(al() * 5), h = 8 + Math.floor(al() * 20);
        for (let k = 0; k < h; k++) { const m = Math.max(1, Math.round(w * (1 - k / h))); L.caja(x + Math.floor((w - m) / 2), k, m, 1, roca); }
      }
      for (const x of [16, 82]) for (let y = 0; y < 44; y++) if (y % 3 !== 2) L.p(x + (y % 6 < 3 ? 0 : 1), y, rgb('#2e2850'));      // cadenas
      for (const x of [6, 88]) {                                                   // braseros
        columna(L, x, 5, 62, rgb('#0c0818'), rgb('#1a1434'));
        L.caja(x - 1, 59, 7, 3, rgb('#2a2440'));
        for (const [dx, dy, c] of [[1, -1, '#3fe0e8'], [2, -2, '#3fe0e8'], [3, -1, '#3fe0e8'], [2, -3, '#c0fbff'], [2, -4, '#3fe0e8'], [1, -2, '#c0fbff'], [3, -2, '#1e8a9a']]) L.p(x + dx, 59 + dy, rgb(c));
      }
      L.perfil(sierra(al, L.W, 98, 6, 6), roca);
      const llama = (x) => ({ x: x, y: .49, w: .04, h: .03, ritmo: .45, vida: [8, 16], colores: ['192,251,255', '63,224,232', '30,110,130'], tipo: 'sube' });
      return {
        luces: [{ x: .085, y: .5, tam: .4, color: '63,224,232', ritmo: 'llama' }, { x: .915, y: .5, tam: .4, color: '63,224,232', ritmo: 'llama' }, { x: .5, y: .72, tam: .8, color: '40,150,180', ritmo: 'pulso' }],
        emisores: [llama(.07), llama(.9)]
      };
    },
    /* El Relojero: por dentro de la torre del reloj, entre engranes enormes */
    relojero(L, al) {
      L.cielo(['#0a1212', '#101e1c', '#182c28', '#203a34', '#284840'], 96);
      const fondo = rgb('#182c28');
      aro(L, 49, 46, 44, 2, rgb('#6a5020')); aro(L, 49, 46, 40, 1, rgb('#4a3818'));      // la esfera del gran reloj, detrás del jefe
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; L.linea(49 + Math.cos(a) * 33, 46 + Math.sin(a) * 33, 49 + Math.cos(a) * 38, 46 + Math.sin(a) * 38, rgb(i % 3 ? '#7a5c24' : '#c9933a'), i % 3 ? 1 : 2); }
      engrane(L, 4, 22, 17, 10, rgb('#0c1616'), fondo); engrane(L, 96, 34, 21, 12, rgb('#0c1616'), fondo);
      engrane(L, 90, 82, 13, 8, rgb('#122220'), null); engrane(L, 10, 76, 14, 8, rgb('#122220'), null);
      for (const [x, h] of [[24, 26], [28, 16], [70, 20]]) { L.caja(x, 0, 2, h, rgb('#0c1616')); L.caja(x - 1, h, 4, 2, rgb('#0c1616')); }       // tubos
      for (const [x, y] of [[25, 30], [71, 24]]) { L.caja(x - 1, y, 3, 3, rgb('#f2a93b')); L.p(x, y + 1, rgb('#fff0c0')); }                       // lámparas
      L.perfil(sierra(al, L.W, 104, 1, 1), rgb('#060c0c'));
      return { luces: [{ x: .25, y: .28, tam: .4, color: '255,180,80', ritmo: 'llama' }, { x: .72, y: .23, tam: .4, color: '255,180,80', ritmo: 'llama' }, { x: .5, y: .4, tam: 1, color: '200,150,60', ritmo: 'pulso' }], emisores: [] };
    },
    /* Bruja del Pantano: su choza sobre pilotes, entre niebla, juncos y un árbol muerto */
    bruja(L, al) {
      L.cielo(['#050a06', '#0c160c', '#162612', '#223a18', '#2e4c1e'], 86);
      L.disco(16, 28, 8, rgb('#cfe27a'), rgb('#5a7a34'), 6);
      L.perfil(sierra(al, L.W, 70, 5, 4), rgb('#0e1c0e'));
      const madera = rgb('#081208'), luz = rgb('#b6f23a');
      for (let k = 0; k < 9; k++) L.caja(70 + k, 55 - (8 - k), 24 - 2 * k, 1, madera);   // el techo
      L.caja(72, 55, 20, 13, madera);
      L.caja(79, 59, 3, 4, luz); L.p(80, 60, rgb('#f0ffc0')); L.caja(86, 61, 2, 2, luz);
      L.linea(74, 68, 72, 88, madera); L.linea(89, 68, 91, 88, madera); L.linea(81, 68, 81, 88, madera);
      L.linea(88, 46, 88, 40, madera, 2);                                                // la chimenea
      arbolSeco(L, 9, 90, 40, rgb('#060e06'), al);
      L.caja(0, 86, L.W, L.H, rgb('#0a160c'));                                           // el agua
      for (let i = 0; i < 26; i++) L.caja(Math.floor(al() * L.W), 88 + Math.floor(al() * 22), 2 + Math.floor(al() * 5), 1, rgb(al() < .3 ? '#3a5a22' : '#16281a'));
      L.tramado(0, 74, L.W, 12, rgb('#4a6a2a'), (u, v) => .28 * Math.sin(v * Math.PI));
      for (let i = 0; i < 22; i++) { const x = Math.floor(al() * L.W), h = 6 + Math.floor(al() * 10); L.caja(x, 102 - h, 1, h + 12, rgb('#040804')); L.caja(x, 101 - h, 1, 2, rgb('#1c2c10')); }      // juncos
      return {
        luces: [{ x: .81, y: .54, tam: .4, color: '182,242,58', ritmo: 'llama' }, { x: .16, y: .25, tam: .45, color: '200,230,120', ritmo: 'pulso' }],
        emisores: [{ x: .885, y: .32, w: .01, h: .01, ritmo: .25, vida: [16, 30], colores: ['90,110,80', '60,80,56', '40,56,40'], tipo: 'sube', lento: true }]
      };
    },
    /* La Sirena: el fondo del mar, con rayos de luz, ruinas hundidas y algas */
    sirena(L, al) {
      L.cielo(['#1e7080', '#17586a', '#104052', '#0a2c3c', '#061c28', '#03121a'], 110);
      for (const [x0, ancho] of [[10, 7], [36, 5], [58, 8], [82, 6]])                    // rayos de luz que bajan en diagonal
        for (let y = 0; y < 76; y++) L.tramado(Math.round(x0 + y * .3), y, Math.max(2, Math.round(ancho - y * .03)), 1, rgb('#3aa4ac'), .42 * (1 - y / 76));
      L.perfil(sierra(al, L.W, 82, 8, 5), rgb('#0a2c3a'));
      const piedra = rgb('#082430'), luz = rgb('#104052');
      columna(L, 4, 7, 34, piedra, luz); columna(L, 15, 5, 56, piedra, luz); columna(L, 87, 8, 28, piedra, luz); columna(L, 78, 5, 60, piedra, luz);
      L.caja(2, 30, 12, 4, piedra); L.caja(84, 24, 14, 4, piedra);                       // dinteles rotos
      const alga = rgb('#041820');
      for (let i = 0; i < 12; i++) {
        const x = i % 2 ? Math.floor(al() * 24) : 75 + Math.floor(al() * 24), alto = 20 + Math.floor(al() * 34), fase = al() * 6;
        for (let k = 0; k < alto; k++) { const y = L.H - 1 - k, xx = x + Math.round(Math.sin(k * .28 + fase) * 2); L.caja(xx, y, 2, 1, alga); if (k % 6 === 3) L.p(xx + (k % 12 === 3 ? 2 : -1), y, alga); }
      }
      L.perfil(sierra(al, L.W, 104, 3, 3), rgb('#03121a'));
      return { luces: [{ x: .5, y: .02, tam: 1.3, color: '90,220,230', ritmo: 'pulso' }], emisores: [] };
    }
  };

  Object.assign(LUGARES, {
    /* Reina de Hielo: su palacio entre picos helados, bajo la aurora */
    hielo(L, al) {
      L.cielo(['#060a1e', '#0c1838', '#143058', '#1e4a78', '#2c6a94'], 86);
      estrellas(L, al, 22, 40, [230, 244, 255]);
      for (let x = 0; x < L.W; x++) {
        L.tramado(x, 16 + Math.round(5 * Math.sin(x / 9)), 1, 13, rgb('#3ad8b0'), (u, v) => .5 * (1 - v));
        L.tramado(x, 26 + Math.round(4 * Math.sin(x / 7 + 2)), 1, 9, rgb('#8a6ae0'), (u, v) => .35 * (1 - v));
      }
      const pico = sierra(al, L.W, 60, 14, 9);
      L.perfil(pico, rgb('#3a6a94'));
      for (let x = 0; x < L.W; x++) L.caja(x, pico[x], 1, 2, rgb('#d8f4ff'));
      const hielo = rgb('#16304e'), luz = rgb('#bfefff');
      torre(L, 4, 78, 6, 34, hielo, luz, al, 14); torre(L, 12, 78, 5, 22, hielo, luz, al, 10); torre(L, 86, 78, 7, 38, hielo, luz, al, 16); torre(L, 79, 78, 5, 20, hielo, luz, al, 9);
      const cerca = sierra(al, L.W, 94, 5, 5);
      L.perfil(cerca, rgb('#0c2038'));
      for (let x = 0; x < L.W; x++) L.p(x, cerca[x], rgb('#5a90b4'));
      return { luces: [{ x: .5, y: .2, tam: 1.2, color: '60,220,180', ritmo: 'pulso' }], emisores: [] };
    },
    /* El Bufón: la carpa de la corte, con banderines y candilejas */
    bufon(L, al) {
      for (let x = 0; x < L.W; x++) L.caja(x, 0, 1, L.H, rgb(Math.floor(x / 9) % 2 ? '#4a1450' : '#2c0c34'));
      L.tramado(0, 0, L.W, 40, rgb('#12040c'), (u, v) => .8 * (1 - v));
      const colores = ['#ff5a7a', '#e0b040', '#8a5ae0', '#3ad8b0'];
      for (let x = 0; x < L.W; x++) {                                             // la cuerda de banderines
        const y = 22 + Math.round(7 * Math.sin(x / L.W * Math.PI));
        L.p(x, y, rgb('#c8a070'));
        if (x % 7 === 3) for (let k = 0; k < 4; k++) L.caja(x - (3 - k) + 0, y + 1 + k, Math.max(1, 2 * (3 - k) - 1), 1, rgb(colores[Math.floor(x / 7) % 4]));
      }
      cortina(L, 0, 9, rgb('#7a1420'), rgb('#4a0c14')); cortina(L, 90, 9, rgb('#7a1420'), rgb('#4a0c14'));
      L.caja(0, 60, 10, 2, rgb('#e0b040')); L.caja(89, 60, 10, 2, rgb('#e0b040'));
      L.caja(0, 96, L.W, L.H, rgb('#1a0a1c'));
      for (let x = 6; x < L.W; x += 12) { L.caja(x, 94, 3, 2, rgb('#ffe6a0')); L.p(x + 1, 93, rgb('#ffffff')); }
      return { luces: [{ x: .16, y: .12, tam: .7, color: '255,220,140', ritmo: 'pulso' }, { x: .84, y: .12, tam: .7, color: '255,150,180', ritmo: 'pulso' }], emisores: [] };
    },
    /* El Espejista: su galería de espejos */
    espejista(L, al) {
      L.cielo(['#0a0820', '#141040', '#201860', '#2c2080'], 100);
      const marco = rgb('#9a9ac8'), dentro = rgb('#3a3a8a'), brillo = rgb('#8a7ae0');
      for (const [x, y0, w, h] of [[3, 30, 13, 52], [20, 38, 9, 38], [70, 38, 9, 38], [83, 30, 13, 52]]) {
        L.disco(x + (w - 1) / 2, y0, w / 2, marco); L.caja(x, y0, w, h, marco);
        L.disco(x + (w - 1) / 2, y0, w / 2 - 1.2, dentro); L.caja(x + 1, y0, w - 2, h - 1, dentro);
        L.tramado(x + 1, y0, w - 2, h - 1, brillo, (u, v) => (Math.abs(u - v * .6 - .2) < .14 ? .8 : .12));
        L.linea(x + 2, y0 + h - 8, x + w - 4, y0 - 2, rgb('#e8e8ff'));
      }
      for (let i = 0; i < 10; i++) { const x = Math.floor(al() * L.W), y = 8 + Math.floor(al() * 70); L.p(x, y, rgb('#e070ff')); L.p(x + 1, y, rgb('#ffffff')); }
      L.perfil(sierra(al, L.W, 98, 1, 1), rgb('#080618'));
      return { luces: [{ x: .1, y: .45, tam: .5, color: '200,140,255', ritmo: 'pulso' }, { x: .9, y: .45, tam: .5, color: '140,160,255', ritmo: 'pulso' }], emisores: [] };
    },
    /* El Titiritero: su teatrito, con telón, hilos y candilejas */
    titiritero(L, al) {
      cortina(L, 0, L.W, rgb('#40121a'), rgb('#2c0c12'));
      L.tramado(0, 0, L.W, 50, rgb('#120408'), (u, v) => .75 * (1 - v));
      for (const x of [16, 30, 68, 84]) {                                         // crucetas colgando de sus hilos
        const largo = 18 + Math.floor(al() * 22);
        L.caja(x, 0, 1, largo, rgb('#d8b888'));
        L.caja(x - 3, largo, 7, 1, rgb('#8a5a2c')); L.caja(x, largo - 2, 1, 5, rgb('#8a5a2c'));
        L.caja(x - 3, largo + 1, 1, 6, rgb('#c03030')); L.caja(x + 3, largo + 1, 1, 6, rgb('#c03030'));
      }
      cortina(L, 0, 11, rgb('#6a1018'), rgb('#3c080e')); cortina(L, 88, 11, rgb('#6a1018'), rgb('#3c080e'));
      L.caja(0, 56, 12, 2, rgb('#c9933a')); L.caja(87, 56, 12, 2, rgb('#c9933a'));
      L.caja(0, 0, L.W, 7, rgb('#5a0c14')); for (let x = 0; x < L.W; x += 8) L.disco(x + 4, 7, 4, rgb('#5a0c14'));
      L.caja(0, 96, L.W, L.H, rgb('#1c0c08'));
      for (let x = 8; x < L.W; x += 14) { L.caja(x, 94, 3, 2, rgb('#ffd98a')); L.p(x + 1, 93, rgb('#ffffff')); }
      return { luces: [{ x: .5, y: .86, tam: 1.2, color: '255,190,110', ritmo: 'pulso' }], emisores: [] };
    },
    /* La Tejedora: su cueva, con una telaraña enorme y capullos colgando */
    tejedora(L, al) {
      L.cielo(['#0a0610', '#160a1a', '#241024', '#32162c'], 96);
      const hilo = rgb('#5e4c5a'), cx = 49, cy = 40;
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + .2; L.linea(cx, cy, cx + Math.cos(a) * 80, cy + Math.sin(a) * 80, hilo); }
      for (let r = 12; r <= 72; r += 12) for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2 + .2, b = (i + 1) / 14 * Math.PI * 2 + .2;
        L.linea(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(b) * r * .97, cy + Math.sin(b) * r * .97, hilo);
      }
      for (const [x, largo] of [[8, 30], [18, 46], [80, 38], [91, 24]]) {         // capullos
        L.caja(x, 0, 1, largo, rgb('#8a7a86'));
        L.disco(x, largo + 4, 3, rgb('#cfc6cc')); L.caja(x - 2, largo + 2, 5, 6, rgb('#cfc6cc')); L.caja(x - 2, largo + 4, 5, 1, rgb('#9a8a94')); L.caja(x - 1, largo + 7, 3, 1, rgb('#9a8a94'));
      }
      const roca = rgb('#08040a');
      for (let i = 0; i < 9; i++) { const x = Math.floor(al() * L.W), w = 3 + Math.floor(al() * 5), h = 6 + Math.floor(al() * 14); for (let k = 0; k < h; k++) { const m = Math.max(1, Math.round(w * (1 - k / h))); L.caja(x + Math.floor((w - m) / 2), k, m, 1, roca); } }
      L.perfil(sierra(al, L.W, 98, 5, 5), roca);
      return { luces: [{ x: .5, y: .36, tam: .9, color: '255,60,90', ritmo: 'pulso' }], emisores: [] };
    },
    /* Señor del Volcán: su montaña en erupción */
    volcan(L, al) {
      L.cielo(['#0c0406', '#200808', '#40100a', '#7a2410', '#c0481a'], 80);
      nube(L, 20, 14, 26, 9, rgb('#160808'), .9); nube(L, 70, 22, 30, 8, rgb('#200a08'), .7);
      L.perfil(sierra(al, L.W, 70, 6, 5), rgb('#2a0e0a'));
      const cono = rgb('#140606'), lava = rgb('#ff7a20');
      for (let k = 0; k <= 44; k++) L.caja(18 - 4 - Math.round(k * .62), 34 + k, 9 + Math.round(k * 1.24), 1, cono);
      L.disco(18.5, 31, 5, rgb('#ffd060'), rgb('#ff7a20'), 8);
      L.caja(14, 33, 9, 2, lava);
      let x = 17; for (let y = 35; y < 78; y++) { x += al() < .5 ? -1 : (al() < .6 ? 1 : 0); L.p(x, y, lava); if (y % 3 === 0) L.p(x + 1, y, rgb('#ffd060')); }
      x = 22; for (let y = 35; y < 70; y++) { x += al() < .7 ? 1 : 0; L.p(x, y, lava); }
      const cerca = sierra(al, L.W, 92, 5, 6);
      L.perfil(cerca, rgb('#0a0404'));
      for (let i = 0; i < 14; i++) L.caja(Math.floor(al() * L.W), 100 + Math.floor(al() * 10), 3 + Math.floor(al() * 6), 1, lava);
      return {
        luces: [{ x: .19, y: .27, tam: .7, color: '255,150,50', ritmo: 'llama' }, { x: .5, y: .95, tam: 1.3, color: '255,90,30', ritmo: 'pulso' }],
        emisores: [{ x: .15, y: .26, w: .08, h: .02, ritmo: 1.1, vida: [10, 24], colores: ['255,230,130', '255,122,32', '150,40,20'], tipo: 'sube' }]
      };
    },
    /* La Dama Blanca: el cementerio, con su capilla, cruces y niebla */
    dama(L, al) {
      L.cielo(['#070a12', '#101826', '#1c2a3c', '#2a3e52', '#3a5468'], 88);
      estrellas(L, al, 14, 40, [210, 225, 245]);
      L.disco(83, 30, 10, rgb('#e4eef8'), rgb('#7a94b0'), 7);
      L.perfil(sierra(al, L.W, 78, 3, 2), rgb('#16222e'));
      const piedra = rgb('#0c141c');
      torre(L, 6, 80, 10, 22, piedra, rgb('#bfe0ff'), al, 14); cruz(L, 11, 43, piedra); L.caja(16, 66, 8, 20, piedra);
      const arbol = arbolSeco(L, 92, 88, 34, rgb('#080e14'), al);
      for (const [x, y] of [[26, 86], [36, 88], [64, 88], [74, 86]]) lapida(L, x, y, rgb('#22303c'));
      for (const [x, y] of [[31, 90], [44, 92], [58, 92], [70, 90], [82, 92]]) cruz(L, x, y, rgb('#1a2630'));
      L.tramado(0, 78, L.W, 16, rgb('#8aa4b8'), (u, v) => .32 * Math.sin(v * Math.PI));
      L.perfil(sierra(al, L.W, 100, 2, 2), rgb('#060a0e'));
      return { luces: [{ x: .84, y: .26, tam: .6, color: '200,225,255', ritmo: 'pulso' }], emisores: [] };
    },
    /* Rey Topo: su madriguera, con túneles, raíces y un farol */
    topo(L, al) {
      L.cielo(['#1c120a', '#2c1c10', '#3c2816', '#4a321c', '#33200e'], 110);
      for (let i = 0; i < 60; i++) L.caja(Math.floor(al() * L.W), Math.floor(al() * L.H), 1 + Math.floor(al() * 3), 1, rgb(al() < .5 ? '#22160c' : '#5a4026'));
      for (const [cx, cy, r] of [[12, 56, 12], [86, 46, 14]]) { L.disco(cx, cy, r + 1.5, rgb('#5a4026')); L.disco(cx, cy, r, rgb('#0a0604')); L.disco(cx + 2, cy + 3, r - 4, rgb('#040202')); }
      for (let i = 0; i < 10; i++) {                                              // raíces que cuelgan
        const x = Math.floor(al() * L.W), largo = 8 + Math.floor(al() * 26), fase = al() * 6;
        for (let y = 0; y < largo; y++) L.p(x + Math.round(Math.sin(y * .3 + fase) * 1.6), y, rgb('#6a4c2c'));
      }
      for (let i = 0; i < 9; i++) { const x = Math.floor(al() * L.W), y = 20 + Math.floor(al() * 70); L.p(x, y, rgb(i % 2 ? '#5ae08a' : '#ffd060')); L.p(x + 1, y, rgb('#ffffff')); }     // gemas
      L.caja(70, 0, 1, 18, rgb('#2a1a0e')); L.caja(68, 18, 5, 6, rgb('#3a2412')); L.caja(69, 19, 3, 4, rgb('#ffd98a'));
      for (const x of [30, 62]) { L.caja(x, 0, 3, L.H, rgb('#24160a')); L.caja(x, 0, 1, L.H, rgb('#3a2412')); }
      L.caja(28, 10, 39, 3, rgb('#24160a'));
      L.perfil(sierra(al, L.W, 100, 3, 3), rgb('#120a04'));
      return { luces: [{ x: .71, y: .19, tam: .5, color: '255,200,110', ritmo: 'llama' }], emisores: [] };
    },
    /* El Tahúr: su salón de juego, con lámparas y naipes en la pared */
    tahur(L, al) {
      for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
        const d = Math.abs((x % 14) - 6.5) + Math.abs((y % 14) - 6.5);
        L.p(x, y, rgb(Math.abs(d - 6.5) < .7 ? '#0c2418' : d < 1.2 ? '#c9a03a' : '#143826'));
      }
      L.tramado(0, 0, L.W, 36, rgb('#061008'), (u, v) => .7 * (1 - v));
      L.caja(0, 72, L.W, L.H, rgb('#1c0e08')); L.caja(0, 72, L.W, 2, rgb('#5a3418'));
      for (let x = 4; x < L.W; x += 12) L.caja(x, 78, 8, 14, rgb('#24120a'));
      for (const [x, palo] of [[5, 0], [84, 1]]) {                                // dos naipes enmarcados
        L.caja(x - 1, 39, 12, 16, rgb('#c9a03a')); L.caja(x, 40, 10, 14, rgb('#f0e8d8'));
        const tinta = rgb(palo ? '#18181c' : '#c82838');
        for (let k = 0; k < 4; k++) { L.caja(x + 4 - k + 0, 43 + k, 2 * k + 2, 1, tinta); L.caja(x + 4 - (3 - k), 47 + k, 2 * (3 - k) + 2, 1, tinta); }
        if (palo) L.caja(x + 4, 50, 2, 3, tinta);
      }
      for (const x of [20, 78]) { L.caja(x, 0, 1, 16, rgb('#0a0604')); for (let k = 0; k < 5; k++) L.caja(x - 2 - k, 16 + k, 5 + 2 * k, 1, rgb('#c9a03a')); L.caja(x - 1, 21, 3, 2, rgb('#fff0c0')); }
      return { luces: [{ x: .2, y: .22, tam: .6, color: '255,210,120', ritmo: 'llama' }, { x: .79, y: .22, tam: .6, color: '255,210,120', ritmo: 'llama' }], emisores: [] };
    },
    /* General de Hojalata: su fortaleza de juguete, con banderas y chimeneas */
    hojalata(L, al) {
      L.cielo(['#141820', '#222a36', '#34404e', '#48586a', '#5c6c7c'], 84);
      nube(L, 30, 20, 24, 6, rgb('#3a4654'), .7); nube(L, 76, 28, 20, 5, rgb('#42505e'), .6);
      const muro = rgb('#1a2028'), rojo = rgb('#c03030');
      L.caja(0, 66, L.W, 60, muro); for (let x = 0; x < L.W; x += 4) L.caja(x, 63, 2, 3, muro);
      torre(L, 2, 66, 12, 30, muro, rgb('#ffc94a'), al); torre(L, 85, 66, 12, 34, muro, rgb('#ffc94a'), al);
      for (const [x, y] of [[8, 32], [91, 28]]) { L.caja(x, y - 10, 1, 10, rgb('#8a8a94')); for (let k = 0; k < 4; k++) L.caja(x + 1, y - 10 + k, 6 - k, 1, rojo); }
      for (const [x, h] of [[24, 16], [70, 20]]) { L.caja(x, 66 - h, 5, h, rgb('#12161c')); L.caja(x - 1, 66 - h, 7, 2, rgb('#2a323c')); }
      engrane(L, 50, 92, 22, 12, rgb('#10141a'), null);
      for (let x = 6; x < L.W; x += 10) L.caja(x, 74, 2, 3, rgb('#ffc94a'));
      return {
        luces: [{ x: .08, y: .5, tam: .4, color: '255,200,80', ritmo: 'pulso' }, { x: .92, y: .46, tam: .4, color: '255,200,80', ritmo: 'pulso' }],
        emisores: [{ x: .25, y: .42, w: .03, h: .01, ritmo: .3, vida: [18, 34], colores: ['150,160,172', '110,120,132', '80,90,100'], tipo: 'sube', lento: true },
          { x: .72, y: .39, w: .03, h: .01, ritmo: .3, vida: [18, 34], colores: ['150,160,172', '110,120,132', '80,90,100'], tipo: 'sube', lento: true }]
      };
    },
    /* Señor de la Tormenta: su templo en la cima, entre nubes y relámpagos */
    tormenta(L, al) {
      L.cielo(['#06061a', '#101036', '#1c1c58', '#2c2c7a', '#4a3c94'], 82);
      nube(L, 22, 12, 30, 9, rgb('#0c0c2a'), .95); nube(L, 74, 16, 32, 10, rgb('#10103a'), .9); nube(L, 48, 26, 26, 6, rgb('#16164a'), .6);
      let x = 16;                                                                 // un relámpago quieto a lo lejos
      for (let y = 18; y < 62; y++) { if (y % 5 === 0) x += al() < .5 ? -3 : 3; L.p(x, y, rgb('#e8dcff')); if (y % 2) L.p(x + 1, y, rgb('#a890f0')); }
      L.perfil(sierra(al, L.W, 72, 7, 6), rgb('#14143c'));
      const marmol = rgb('#30306a'), luz = rgb('#5a5aa8');
      for (const cx of [3, 12, 82, 91]) columna(L, cx, 5, 34, marmol, luz);
      L.caja(0, 28, 20, 6, marmol); L.caja(79, 28, 20, 6, marmol); L.caja(0, 28, 20, 1, luz); L.caja(79, 28, 20, 1, luz);
      L.perfil(sierra(al, L.W, 98, 3, 3), rgb('#08081e'));
      return {
        luces: [{ x: .17, y: .3, tam: .8, color: '190,160,255', ritmo: 'llama' }],
        emisores: [{ x: 0, y: 0, w: 1.2, h: .03, ritmo: 1.6, vida: [30, 50], colores: ['150,170,230', '110,130,200'], tipo: 'cae', vx: -.5, vy: 2.8 }]
      };
    },
    /* El Alquimista: su laboratorio, con estantes de frascos y un caldero */
    alquimista(L, al) {
      L.cielo(['#0c120c', '#141e14', '#1c2c1c', '#263a24'], 100);
      for (let i = 0; i < 40; i++) L.caja(Math.floor(al() * L.W), Math.floor(al() * 90), 2 + Math.floor(al() * 4), 1, rgb('#101a10'));
      const tabla = rgb('#3a2616'), frascos = ['#8cff4a', '#b070ff', '#ffb040', '#40e0f0', '#ff5a7a'];
      for (const x0 of [0, 76]) for (const y of [30, 48, 66]) {
        L.caja(x0, y, 23, 2, tabla); L.caja(x0, y + 2, 23, 1, rgb('#1c120a'));
        for (let x = x0 + 2; x < x0 + 21; x += 4 + Math.floor(al() * 2)) {
          const c = rgb(frascos[Math.floor(al() * frascos.length)]), alto = 3 + Math.floor(al() * 3);
          L.caja(x, y - alto, 3, alto, c); L.caja(x + 1, y - alto - 2, 1, 2, rgb('#c8d8c8')); L.p(x, y - alto, rgb('#ffffff'));
        }
      }
      for (const x of [26, 72]) for (let y = 0; y < 16 + Math.floor(al() * 10); y++) L.p(x + (y % 4 < 2 ? 0 : 1), y, rgb('#4a6a3a'));        // hierbas colgadas
      L.caja(0, 84, 26, 3, tabla); L.disco(12, 82, 7, rgb('#101010')); L.caja(5, 76, 15, 2, rgb('#2a2a2a')); L.caja(7, 75, 11, 1, rgb('#8cff4a'));
      L.perfil(sierra(al, L.W, 102, 1, 1), rgb('#080c08'));
      return {
        luces: [{ x: .12, y: .66, tam: .6, color: '140,255,74', ritmo: 'llama' }],
        emisores: [{ x: .08, y: .65, w: .09, h: .01, ritmo: .45, vida: [10, 22], colores: ['200,255,140', '120,220,70', '50,120,30'], tipo: 'sube', lento: true }]
      };
    },
    /* Reina del Enjambre: por dentro del panal */
    enjambre(L, al) {
      const lleno = {}, borde = rgb('#6a3c0c');
      for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
        const fila = Math.round(y / 10), cx = Math.round((x - (fila % 2 ? 7 : 0)) / 14) * 14 + (fila % 2 ? 7 : 0), cy = fila * 10;
        const dx = Math.abs(x - cx), dy = Math.abs(y - cy), d = Math.max(dx * .86, dx * .43 + dy * .95), k = cx + ',' + cy;
        if (lleno[k] === undefined) lleno[k] = al();
        L.p(x, y, d > 5.6 ? borde : rgb(lleno[k] < .2 ? '#3a1e06' : lleno[k] < .55 ? '#e0a020' : '#b07a18'));
        if (d < 2 && lleno[k] >= .2 && lleno[k] < .55 && dx + dy < 2) L.p(x, y, rgb('#ffe080'));
      }
      L.tramado(0, 0, L.W, L.H, rgb('#2a1404'), (u, v) => Math.min(.85, Math.abs(u - .5) * 1.5 + (1 - v) * .25));
      for (let i = 0; i < 7; i++) { const x = Math.floor(al() * L.W), largo = 6 + Math.floor(al() * 16); L.caja(x, 0, 2, largo, rgb('#e8a820')); L.disco(x + .5, largo, 1.6, rgb('#ffd060')); }      // miel que gotea
      return { luces: [{ x: .5, y: .5, tam: 1.3, color: '255,190,50', ritmo: 'pulso' }], emisores: [] };
    },
    /* El Gigante: su valle al amanecer, con picos nevados, pinos y una aldea diminuta */
    gigante(L, al) {
      L.cielo(['#1c2438', '#34405a', '#5a6478', '#9a8a80', '#d0a878'], 76);
      const pico = sierra(al, L.W, 52, 18, 11);
      L.perfil(pico, rgb('#3a4458'));
      for (let x = 0; x < L.W; x++) if (pico[x] < 50) L.caja(x, pico[x], 1, Math.min(5, 52 - pico[x]), rgb('#dfe6f0'));
      const loma = dunas(L.W, 78, 4, 19, 2);
      L.perfil(loma, rgb('#2a3428'));
      for (let i = 0; i < 13; i++) { const x = (i % 2 ? 4 : 70) + Math.floor(al() * 26); pino(L, x, loma[x] + 1, 8 + Math.floor(al() * 7), rgb('#16201a')); }
      for (const [x, y] of [[8, 74], [12, 75], [16, 74]]) { L.caja(x, y, 3, 3, rgb('#3a2a20')); L.caja(x - 1, y - 1, 5, 1, rgb('#5a3a2a')); L.p(x + 1, y + 1, rgb('#ffd98a')); }       // la aldea
      const cerca = sierra(al, L.W, 96, 4, 5);
      L.perfil(cerca, rgb('#10160e'));
      L.disco(88, 96, 10, rgb('#1c241a')); L.disco(86, 93, 6, rgb('#2a3428'));                // un peñasco
      return { luces: [{ x: .5, y: .66, tam: 1.4, color: '255,200,140', ritmo: 'pulso' }], emisores: [] };
    },
    /* El Gran Tramposo: su santuario de noche, con arcos rojos y faroles */
    tramposo(L, al) {
      L.cielo(['#0a0408', '#1c060c', '#3a0c14', '#5a1418', '#7a1c1c'], 88);
      estrellas(L, al, 14, 40, [255, 210, 190]);
      L.disco(17, 30, 12, rgb('#ff9a5a'), rgb('#c0481a'), 7);
      L.perfil(sierra(al, L.W, 74, 6, 4), rgb('#200810'));
      const rojo = rgb('#8a1a1c'), sombra = rgb('#4a0c10');
      for (const [x, y, w, h] of [[66, 82, 30, 44], [72, 80, 20, 30], [77, 78, 12, 20]]) {    // tres arcos, uno tras otro
        L.caja(x, y - h, 3, h + 30, rojo); L.caja(x + w - 3, y - h, 3, h + 30, rojo);
        L.caja(x - 3, y - h - 3, w + 6, 3, rojo); L.caja(x - 1, y - h + 4, w + 2, 2, sombra); L.caja(x - 4, y - h - 4, w + 8, 1, sombra);
      }
      for (let x = 0; x < 60; x++) {                                              // la cuerda de faroles
        const y = 14 + Math.round(6 * Math.sin(x / 60 * Math.PI));
        L.p(x, y, rgb('#5a2a20'));
        if (x % 10 === 5) { L.caja(x - 1, y + 1, 3, 4, rgb('#ffb040')); L.p(x, y + 2, rgb('#fff0c0')); L.caja(x - 1, y + 5, 3, 1, rgb('#5a2a20')); }
      }
      for (let k = 0; k < 4; k++) L.caja(0, 96 + k * 4, L.W, 4, rgb(k % 2 ? '#12060a' : '#1c0a10'));      // escalones
      return { luces: [{ x: .17, y: .27, tam: .6, color: '255,140,80', ritmo: 'pulso' }, { x: .3, y: .16, tam: .7, color: '255,170,70', ritmo: 'llama' }], emisores: [] };
    }
  });

  const Fondos = {
    tiene: id => !!LUGARES[id],
    /* Devuelve { datos (RGBA de cols x rows), luces, emisores } o null si ese jefe no tiene lugar dibujado. */
    pintar(id, cols, rows) {
      if (!LUGARES[id]) return null;
      const L = lienzo(cols, rows), extra = LUGARES[id](L, sembrar(numero(id) + 11)) || {};
      return { datos: L.d, luces: extra.luces || [], emisores: extra.emisores || [] };
    }
  };
  g.Fondos = Fondos;
  if (typeof module !== 'undefined' && module.exports) module.exports = Fondos;
})(typeof window !== 'undefined' ? window : globalThis);
