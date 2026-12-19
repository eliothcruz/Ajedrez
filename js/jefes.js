/* Jefes de Reyes Tramposos: quiénes son, qué retrato usan y cómo deciden su trampa.
   Regla de diseño: la trampa no se usa al azar. El jefe prueba cada forma de usarla, calcula cómo queda la
   partida y solo la usa si le conviene de verdad (o si ya esperó demasiado con la trampa lista).
   El retrato de cada jefe es una imagen en la carpeta arte/. Un jefe sin retrato aparece bloqueado en el menú. */
(function (g) {
  'use strict';
  const M = g.Motor;
  const NOMBRE_PIEZA = ['', 'peón', 'caballo', 'alfil', 'torre', 'dama', 'rey'];
  const lista = [];

  lista.push({
    id: 'capitan',
    nombre: 'Capitán del Mar',
    titulo: 'Señor de los tentáculos',
    trampa: 'Un tentáculo cambia uno de sus peones por un alfil.',
    recarga: 6, prof: 3,
    retrato: 'arte/capitan.png',
    /* Rejilla de pixeles del retrato, medida sobre la imagen: tamaño de cada celda y dónde empieza. */
    rejilla: { pX: 11.85, fX: 0.47, pY: 12.395, fY: 10.6 },
    /* Todo lo que sigue va en celdas de esa rejilla (columna, fila). */
    ambiente: {
      antorcha: [4.5, 45], cristal: [71, 11],
      ojos: [[40, 46], [41, 46], [42, 46], [53, 44], [54, 44]],
      /* Zonas del retrato que se mecen: los tentáculos. cx, cy = centro; rx, ry = tamaño; ax, ay = cuántas celdas se mueven. */
      ondas: [
        { cx: 20, cy: 33, rx: 9.5, ry: 9, ax: 1.7, ay: 1.1, vel: 1.5, fase: 0 },
        { cx: 84, cy: 26, rx: 14, ry: 11, ax: 2.0, ay: 1.3, vel: 1.2, fase: 2 },
        { cx: 18, cy: 58, rx: 8, ry: 15, ax: 1.1, ay: 0.9, vel: 1.0, fase: 4 },
        { cx: 83, cy: 58, rx: 13, ry: 22, ax: 1.3, ay: 1.0, vel: 0.9, fase: 1 }
      ],
      /* El tentáculo de la trampa: de dónde sale a cada lado y los colores exactos de los del retrato. */
      tentaculo: {
        izq: [13, 71], der: [88, 72],
        cuerpo: '#51222b', sombra: '#301624', luz: '#653040', contorno: '#06050f', ventosa: '#674245', ventosaCentro: '#46282e'
      }
    },
    tema: {
      claro: '#8fb3b8', oscuro: '#17384a', marco: '#0d1420', filete: '#c9933a',
      piezaJugador: '#efe3c8', piezaJefe: '#7a2b3a', mesa: '#3a2a3a', acento: '#49d7e6', calido: '#e8a33d'
    },
    frases: {
      entra: 'En mi camarote, las reglas las pongo yo.',
      jaque: 'Jaque, grumete.',
      gana: 'Otro náufrago para mi colección.',
      pierde: '¡Maldición! Mis tentáculos no bastaron.'
    },
    umbral() { return -Infinity; },
    opciones(st) {
      const out = [];
      for (let sq = 0; sq < 64; sq++) {
        if (st.b[sq] !== (8 | M.P)) continue;
        const n = M.clonar(st);
        n.b[sq] = 8 | M.B;
        if (M.atacada(n, M.rey(n, 0), 1)) continue;      // la trampa nunca da jaque por sí sola
        out.push({ tipo: 'capitan', sq, estado: n });
      }
      return out;
    },
    fraseTrampa() { return '¿Un peón? Mis tentáculos opinan que ahí va mejor un alfil.'; }
  });

  lista.push({
    id: 'piedra',
    nombre: 'Rey de Piedra',
    titulo: 'El señor de la cantera',
    trampa: 'Convierte en piedra una pieza tuya durante 3 turnos.',
    recarga: 5, prof: 3,
    retrato: null,
    ambiente: null,
    tema: {
      claro: '#b9c0c9', oscuro: '#4a5261', marco: '#16181d', filete: '#7af0ff',
      piezaJugador: '#efe3c8', piezaJefe: '#5b6470', mesa: '#2c2724', acento: '#7af0ff', calido: '#e8a33d'
    },
    frases: {
      entra: 'Nada se mueve si yo no quiero.',
      jaque: 'Jaque. No tiembles.',
      gana: 'Quedarás muy bien de estatua.',
      pierde: 'Hasta la roca se agrieta…'
    },
    umbral(espera) { return espera >= 4 ? -Infinity : espera >= 2 ? 15 : 70; },
    bono(op) { return op.quitaJaque ? 120 : 0; },          // librarse de un jaque ya es motivo suficiente
    opciones(st) {
      const out = [], enJaque = M.enJaque(st);
      for (let sq = 0; sq < 64; sq++) {
        const p = st.b[sq];
        if (!p || M.color(p) !== 0 || M.tipo(p) === M.K || st.stone[sq]) continue;
        const n = M.clonar(st);
        n.stone[sq] = 3;
        out.push({ tipo: 'piedra', sq, estado: n, pieza: M.tipo(p), quitaJaque: enJaque && !M.enJaque(n) });
      }
      return out;
    },
    fraseTrampa(op) {
      if (op.quitaJaque) return '¿Jaque? Una piedra no da jaque.';
      return 'Tu ' + NOMBRE_PIEZA[op.pieza] + ' me estorbaba. Tres turnos de piedra.';
    }
  });

  lista.push({
    id: 'cuervo',
    nombre: 'Rey Cuervo',
    titulo: 'El dueño de la bandada',
    trampa: 'Sus cuervos mueven una pieza extra: juega dos veces.',
    recarga: 5, prof: 3,
    retrato: null,
    ambiente: null,
    tema: {
      claro: '#cfc6b8', oscuro: '#3b2a4a', marco: '#150f1c', filete: '#ffb347',
      piezaJugador: '#efe3c8', piezaJefe: '#2b2536', mesa: '#2a2233', acento: '#ffb347', calido: '#e8a33d'
    },
    frases: {
      entra: 'Mis cuervos ya vieron cómo pierdes.',
      jaque: 'Jaque. ¿Lo oyes graznar?',
      gana: 'La bandada cena esta noche.',
      pierde: 'Volveré… con más cuervos.'
    },
    umbral(espera) { return espera >= 4 ? -Infinity : espera >= 2 ? 40 : 120; },
    opciones(st) {
      const out = [];
      for (const m of M.legales(st)) {
        if (m.cap || m.promo || m.flag === 2 || m.flag === 3) continue;   // los cuervos solo cargan piezas: no capturan
        const n = M.mover(st, m);
        n.turn = 1; n.ep = -1;
        if (M.atacada(n, M.rey(n, 0), 1)) continue;                       // y no pueden dar jaque
        out.push({ tipo: 'cuervo', mov: m, estado: n });
      }
      return out;
    },
    fraseTrampa() { return 'Mis cuervos mueven primero. Luego muevo yo.'; }
  });

  /* ---------- ¿Conviene usar la trampa ahora? ---------- */
  function decidir(jefe, st, espera) {
    const ops = jefe.opciones(st);
    if (!ops.length) return null;
    const base = M.buscar(st, 2).score;
    let mejor = null;
    for (const op of ops) {
      const r = M.buscar(op.estado, 2);
      if (!r.move) continue;                      // la trampa lo dejaría sin jugadas: descartada
      const puntos = r.score + (jefe.bono ? jefe.bono(op) : 0);
      if (!mejor || puntos > mejor.puntos) mejor = { op, puntos };
    }
    if (!mejor) return null;
    mejor.op.ganancia = mejor.puntos - base;
    return mejor.op.ganancia >= jefe.umbral(espera) ? mejor.op : null;
  }

  /* Cinco niveles. prof = jugadas que calcula por adelantado; ruido = cuánto se equivoca al comparar;
     azar = probabilidad de mover cualquier cosa; extra = turnos de más que tarda en cargar la trampa. */
  const niveles = [
    { nombre: 'Muy fácil', prof: 1, ruido: 220, azar: 0.30, extra: 3 },
    { nombre: 'Fácil', prof: 1, ruido: 110, azar: 0.12, extra: 2 },
    { nombre: 'Normal', prof: 2, ruido: 45, azar: 0.03, extra: 1 },
    { nombre: 'Difícil', prof: 3, ruido: 10, azar: 0, extra: 0 },
    { nombre: 'Complicadísimo', prof: 4, ruido: 0, azar: 0, extra: 0 }
  ];

  /* La jugada normal del jefe según el nivel. */
  function jugada(st, nivel) {
    const n = niveles[nivel];
    if (n.azar && Math.random() < n.azar) {
      const ms = M.legales(st);
      if (ms.length) return ms[Math.floor(Math.random() * ms.length)];
    }
    return M.buscar(st, n.prof, n.ruido).move;
  }

  const Jefes = { lista, decidir, niveles, jugada, NOMBRE_PIEZA };
  g.Jefes = Jefes;
  if (typeof module !== 'undefined' && module.exports) module.exports = Jefes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
