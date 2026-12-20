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
      const frente = rgb('#040a06');
      L.caja(0, 0, 9, L.H, frente); L.caja(88, 0, 11, L.H, frente);
      L.linea(9, 30, 16, 22, frente, 2); L.linea(88, 44, 80, 36, frente, 2); L.linea(9, 70, 14, 84, frente, 2); L.linea(88, 76, 82, 88, frente, 2);
      L.perfil(sierra(al, L.W, 100, 3, 3), frente);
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
