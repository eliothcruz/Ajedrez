/* Jefes de Reyes Tramposos: los 25. Quiénes son, qué retrato usan, cómo deciden su trampa y qué poder les robas.

   Regla de diseño: la trampa no se usa al azar. El jefe prueba cada forma de usarla, calcula cómo queda la
   partida y solo la usa si le conviene de verdad (o si ya esperó demasiado con la trampa lista).

   El "ambiente" de cada jefe va en fracciones del retrato (0 a 1, de izquierda a derecha y de arriba a abajo):
     ondas    = zonas que se mecen (x, y = centro; rx, ry = tamaño; ax, ay = cuántas celdas se mueven)
     luces    = resplandores suaves (color en "r,g,b"; ritmo "llama" o "pulso")
     ojos     = rectángulos donde lo que ya brilla destella de vez en cuando
     emisores = partículas de un pixel: "sube" (chispas, burbujas, almas), "cae" (lluvia), "flota" (luciérnagas), "viento" (arena) */
(function (g) {
  'use strict';
  const M = g.Motor;
  const NOMBRE_PIEZA = ['', 'peón', 'caballo', 'alfil', 'torre', 'dama', 'rey'];
  const lista = [];
  const reyBlancoASalvo = n => !M.atacada(n, M.rey(n, 0), 1);     // ninguna trampa da jaque por sí sola
  const paciencia = (espera, normal, medio) => (espera >= 3 ? -Infinity : espera >= 1 ? medio : normal);
  const AMBAR = ['255,210,122', '240,138,44', '138,58,28'];
  const reyNegroASalvoDe = n => !M.atacada(n, M.rey(n, 1), 0);

  /* ------------------------------------------------------------------ 1 */
  lista.push({
    id: 'capitan', nombre: 'Capitán del Mar', titulo: 'Señor de los tentáculos',
    trampa: 'Un tentáculo cambia uno de sus peones por un alfil.',
    recarga: 6, retrato: 'arte/capitan.png',
    rejilla: { pX: 11.85, fX: 0.47, pY: 12.395, fY: 10.6 },
    ambiente: {
      ondas: [
        { x: 0.2075, y: 0.3083, rx: 0.096, ry: 0.083, ax: 1.7, ay: 1.1, vel: 1.5, fase: 0 },
        { x: 0.8540, y: 0.2436, rx: 0.141, ry: 0.102, ax: 2.0, ay: 1.3, vel: 1.2, fase: 2 },
        { x: 0.1873, y: 0.5394, rx: 0.081, ry: 0.139, ax: 1.1, ay: 0.9, vel: 1.0, fase: 4 },
        { x: 0.8439, y: 0.5394, rx: 0.131, ry: 0.203, ax: 1.3, ay: 1.0, vel: 0.9, fase: 1 }
      ],
      luces: [{ x: 0.0509, y: 0.419, color: '255,160,50', tam: 0.34, ritmo: 'llama' }, { x: 0.7227, y: 0.105, color: '70,220,235', tam: 0.46, ritmo: 'pulso' }],
      ojos: [{ x: 0.395, y: 0.40, w: 0.17, h: 0.04 }],
      emisores: [
        { tipo: 'sube', x: 0.036, y: 0.385, w: 0.03, h: 0.01, colores: AMBAR, ritmo: 0.55, vida: [9, 21] },
        { tipo: 'flota', x: 0.60, y: 0.03, w: 0.26, h: 0.16, colores: ['184,251,255', '63,183,201'], ritmo: 0.3, vida: [4, 9] }
      ],
      /* El tentáculo de la trampa: de dónde sale a cada lado y los colores exactos de los del retrato. */
      tentaculo: { izq: [0.1368, 0.6595], der: [0.8945, 0.6688], cuerpo: '#51222b', sombra: '#301624', luz: '#653040', contorno: '#06050f', ventosa: '#674245', ventosaCentro: '#46282e' },
      botin: true, luz3d: '#ffa040'
    },
    tema: { claro: '#8fb3b8', oscuro: '#17384a', marco: '#0d1420', filete: '#c9933a', piezaJugador: '#efe3c8', piezaJefe: '#7a2b3a', mesa: '#3a2a3a', acento: '#49d7e6', calido: '#e8a33d' },
    frases: { entra: 'En mi camarote, las reglas las pongo yo.', jaque: 'Jaque, grumete.', gana: 'Otro náufrago para mi colección.', pierde: '¡Maldición! Mis tentáculos no bastaron.' },
    umbral() { return -Infinity; },
    opciones(st) {
      const out = [];
      for (let sq = 0; sq < 64; sq++) {
        if (st.b[sq] !== (8 | M.P)) continue;
        const n = M.clonar(st);
        n.b[sq] = 8 | M.B;
        if (reyBlancoASalvo(n)) out.push({ tipo: 'capitan', sq, estado: n });
      }
      return out;
    },
    fraseTrampa() { return '¿Un peón? Mis tentáculos opinan que ahí va mejor un alfil.'; }
  });

  /* ------------------------------------------------------------------ 2 */
  lista.push({
    id: 'arena', nombre: 'Diablo de Arena', titulo: 'La tormenta del desierto',
    trampa: 'Una tormenta de arena esconde sus piezas en medio tablero durante 3 turnos.',
    recarga: 6, retrato: 'arte/diablo-arena.png',
    ambiente: {
      ondas: [
        { x: 0.82, y: 0.42, rx: 0.17, ry: 0.16, ax: 2.0, ay: 1.0, vel: 2.2, fase: 0 },
        { x: 0.74, y: 0.53, rx: 0.14, ry: 0.07, ax: 2.0, ay: 0.8, vel: 2.6, fase: 1 },
        { x: 0.50, y: 0.25, rx: 0.20, ry: 0.08, ax: 1.2, ay: 0.6, vel: 1.8, fase: 2 },
        { x: 0.18, y: 0.60, rx: 0.16, ry: 0.08, ax: 1.4, ay: 0.6, vel: 2.0, fase: 3 }
      ],
      luces: [{ x: 0.155, y: 0.125, color: '255,140,40', tam: 0.34, ritmo: 'pulso' }],
      ojos: [{ x: 0.40, y: 0.35, w: 0.20, h: 0.045 }],
      emisores: [{ tipo: 'viento', x: 0, y: 0.08, w: 1, h: 0.6, colores: ['214,176,104', '160,118,62', '236,200,128'], ritmo: 2.2, vida: [10, 22], vx: 1.6 }],
      luz3d: '#ffb060'
    },
    tema: { claro: '#d9b36c', oscuro: '#6b3f24', marco: '#1a0f0c', filete: '#c9933a', piezaJugador: '#f1e6cc', piezaJefe: '#2b2f52', mesa: '#4a2f22', acento: '#f2c46b', calido: '#ff9a3d' },
    frases: { entra: 'El desierto se traga a los impacientes.', jaque: 'Jaque. ¿Lo viste venir?', gana: 'Solo queda arena.', pierde: 'El viento… cambió de dueño.' },
    /* No cambia el tablero: esconde. La usa cuando está por atacar, y tapa el lado donde va a golpear. */
    decidirPropio(st, espera, ctx) {
      if (ctx.niebla) return null;
      const r = M.buscar(st, 2);
      if (!r.move) return null;
      const n = M.mover(st, r.move);
      const ataca = !!r.move.cap || M.enJaque(n);
      if (!ataca && espera < 1) return null;
      return { tipo: 'arena', zona: (r.move.to & 7) < 4 ? 'izq' : 'der', turnos: 3, estado: st };
    },
    fraseTrampa() { return 'No puedes parar lo que no ves.'; }
  });

  /* ------------------------------------------------------------------ 3 */
  lista.push({
    id: 'piedra', nombre: 'Rey de Piedra', titulo: 'El señor de la cantera',
    trampa: 'Convierte en piedra una pieza tuya durante 3 turnos.',
    recarga: 5, retrato: 'arte/rey-piedra.png',
    ambiente: {
      ondas: [{ x: 0.27, y: 0.52, rx: 0.10, ry: 0.20, ax: 1.0, ay: 0.6, vel: 0.8, fase: 0 }],
      luces: [{ x: 0.905, y: 0.575, color: '255,180,60', tam: 0.22, ritmo: 'llama' }, { x: 0.50, y: 0.32, color: '60,230,120', tam: 0.34, ritmo: 'pulso' }],
      ojos: [{ x: 0.385, y: 0.315, w: 0.07, h: 0.035 }, { x: 0.565, y: 0.30, w: 0.07, h: 0.035 }, { x: 0.53, y: 0.14, w: 0.07, h: 0.10 }, { x: 0.62, y: 0.38, w: 0.07, h: 0.12 }],
      emisores: [{ tipo: 'cae', x: 0, y: 0, w: 1, h: 0.05, colores: ['120,160,200', '84,112,150'], ritmo: 3, vida: [14, 26], vx: -0.35, vy: 2.3 }],
      luz3d: '#58e08a'
    },
    tema: { claro: '#9aa3ad', oscuro: '#4a5361', marco: '#11151c', filete: '#4fd18a', piezaJugador: '#efe3c8', piezaJefe: '#2f6b4f', mesa: '#2c2f36', acento: '#5fe39a', calido: '#e8a33d' },
    frases: { entra: 'Nada se mueve si yo no quiero.', jaque: 'Jaque. No tiembles.', gana: 'Quedarás muy bien de estatua.', pierde: 'Hasta la roca se agrieta…' },
    umbral(espera) { return espera >= 4 ? -Infinity : espera >= 2 ? 15 : 70; },
    bono(op) { return op.quitaJaque ? 120 : 0; },          // librarse de un jaque ya es motivo suficiente
    opciones(st) {
      const out = [], enJaque = M.enJaque(st);
      for (let sq = 0; sq < 64; sq++) {
        const p = st.b[sq];
        if (!p || p === M.OBST || M.color(p) !== 0 || M.tipo(p) === M.K || st.stone[sq]) continue;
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

  /* ------------------------------------------------------------------ 4 */
  lista.push({
    id: 'conde', nombre: 'El Conde', titulo: 'El anfitrión del castillo',
    trampa: 'Sus murciélagos muerden un peón tuyo y pasa a su bando.',
    recarga: 7, retrato: 'arte/conde.png',
    ambiente: {
      ondas: [
        { x: 0.85, y: 0.50, rx: 0.14, ry: 0.14, ax: 1.0, ay: 0.8, vel: 0.9, fase: 0 },
        { x: 0.215, y: 0.535, rx: 0.09, ry: 0.03, ax: 1.0, ay: 0.3, vel: 1.4, fase: 1 },
        { x: 0.52, y: 0.19, rx: 0.20, ry: 0.07, ax: 0.7, ay: 0.4, vel: 0.8, fase: 2 }
      ],
      luces: [{ x: 0.08, y: 0.30, color: '255,170,60', tam: 0.22, ritmo: 'llama' }, { x: 0.165, y: 0.245, color: '255,170,60', tam: 0.22, ritmo: 'llama' }, { x: 0.72, y: 0.12, color: '230,30,50', tam: 0.5, ritmo: 'pulso' }],
      ojos: [{ x: 0.40, y: 0.37, w: 0.17, h: 0.05 }],
      emisores: [
        { tipo: 'sube', x: 0.07, y: 0.25, w: 0.02, h: 0.01, colores: AMBAR, ritmo: 0.25, vida: [7, 14] },
        { tipo: 'sube', x: 0.155, y: 0.20, w: 0.02, h: 0.01, colores: AMBAR, ritmo: 0.25, vida: [7, 14] },
        { tipo: 'flota', x: 0.55, y: 0.02, w: 0.38, h: 0.24, colores: ['220,50,70', '140,20,40'], ritmo: 0.25, vida: [6, 12] }
      ],
      luz3d: '#ff5060'
    },
    tema: { claro: '#b9a79a', oscuro: '#4a1420', marco: '#12080c', filete: '#b8893a', piezaJugador: '#efe3c8', piezaJefe: '#20233a', mesa: '#2a1820', acento: '#ff4d5e', calido: '#e8a33d' },
    frases: { entra: 'Pasa, pasa. La noche es joven.', jaque: 'Jaque. Qué pulso tan acelerado.', gana: 'Exquisito. Hasta la última gota.', pierde: 'Qué… indigesto.' },
    umbral() { return -Infinity; },
    opciones(st) {
      const out = [];
      for (let sq = 8; sq < 56; sq++) {
        if (st.b[sq] !== M.P || st.stone[sq]) continue;
        const n = M.clonar(st);
        n.b[sq] = 8 | M.P; n.ep = -1;
        if (reyBlancoASalvo(n)) out.push({ tipo: 'conde', sq, estado: n });
      }
      return out;
    },
    fraseTrampa() { return 'Ese peón ya bebe de mi copa.'; }
  });

  /* ------------------------------------------------------------------ 5 */
  lista.push({
    id: 'cuervo', nombre: 'Rey Cuervo', titulo: 'El dueño de la bandada',
    trampa: 'Sus cuervos mueven una pieza extra: juega dos veces.',
    recarga: 5, retrato: 'arte/rey-cuervo.png',
    ambiente: {
      ondas: [
        { x: 0.10, y: 0.30, rx: 0.12, ry: 0.26, ax: 1.2, ay: 1.0, vel: 1.0, fase: 0 },
        { x: 0.90, y: 0.36, rx: 0.12, ry: 0.26, ax: 1.2, ay: 1.0, vel: 1.0, fase: 2 },
        { x: 0.28, y: 0.63, rx: 0.20, ry: 0.09, ax: 1.0, ay: 0.8, vel: 0.9, fase: 1 },
        { x: 0.76, y: 0.62, rx: 0.20, ry: 0.09, ax: 1.0, ay: 0.8, vel: 0.9, fase: 3 }
      ],
      luces: [{ x: 0.32, y: 0.20, color: '230,120,70', tam: 0.5, ritmo: 'pulso' }],
      ojos: [{ x: 0.43, y: 0.36, w: 0.07, h: 0.045 }, { x: 0.41, y: 0.24, w: 0.045, h: 0.055 }],
      emisores: [
        { tipo: 'viento', x: 0, y: 0.03, w: 0.1, h: 0.28, colores: ['18,14,32', '30,24,50'], ritmo: 0.12, vida: [60, 90], vx: 0.9 },
        { tipo: 'flota', x: 0.55, y: 0.07, w: 0.3, h: 0.1, colores: ['255,190,90'], ritmo: 0.06, vida: [3, 6] }
      ],
      luz3d: '#b070ff'
    },
    tema: { claro: '#a99bbd', oscuro: '#33254d', marco: '#120d1c', filete: '#c9933a', piezaJugador: '#efe3c8', piezaJefe: '#1b2a4a', mesa: '#241a2e', acento: '#ffb347', calido: '#e8a33d' },
    frases: { entra: 'Mis cuervos ya vieron cómo pierdes.', jaque: 'Jaque. ¿Lo oyes graznar?', gana: 'La bandada cena esta noche.', pierde: 'Volveré… con más cuervos.' },
    umbral(espera) { return espera >= 4 ? -Infinity : espera >= 2 ? 40 : 120; },
    opciones(st) {
      const out = [];
      for (const m of M.legales(st)) {
        if (m.cap || m.promo || m.flag === 2 || m.flag === 3) continue;   // los cuervos solo cargan piezas: no capturan
        const n = M.mover(st, m);
        n.turn = 1; n.ep = -1;
        if (reyBlancoASalvo(n)) out.push({ tipo: 'cuervo', mov: m, estado: n });      // y no pueden dar jaque
      }
      return out;
    },
    fraseTrampa() { return 'Mis cuervos mueven primero. Luego muevo yo.'; }
  });

  /* ------------------------------------------------------------------ 6 */
  lista.push({
    id: 'bosque', nombre: 'Rey del Bosque', titulo: 'El dios ciervo',
    trampa: 'Hace crecer raíces en casillas vacías: nadie pasa por ahí durante 4 turnos.',
    recarga: 5, retrato: 'arte/rey-bosque.png',
    ambiente: {
      ondas: [
        { x: 0.30, y: 0.58, rx: 0.12, ry: 0.12, ax: 1.0, ay: 0.8, vel: 0.8, fase: 0 },
        { x: 0.64, y: 0.57, rx: 0.10, ry: 0.12, ax: 1.0, ay: 0.8, vel: 0.8, fase: 2 },
        { x: 0.125, y: 0.42, rx: 0.05, ry: 0.09, ax: 1.3, ay: 0.3, vel: 1.3, fase: 0 },
        { x: 0.205, y: 0.37, rx: 0.04, ry: 0.07, ax: 1.2, ay: 0.3, vel: 1.5, fase: 1 },
        { x: 0.775, y: 0.385, rx: 0.06, ry: 0.08, ax: 1.2, ay: 0.3, vel: 1.2, fase: 2 },
        { x: 0.865, y: 0.36, rx: 0.04, ry: 0.08, ax: 1.3, ay: 0.3, vel: 1.4, fase: 3 }
      ],
      luces: [{ x: 0.50, y: 0.13, color: '80,220,110', tam: 0.6, ritmo: 'pulso' }],
      ojos: [{ x: 0.40, y: 0.39, w: 0.19, h: 0.04 }],
      emisores: [{ tipo: 'flota', x: 0, y: 0.03, w: 1, h: 0.6, colores: ['140,255,100', '70,200,70'], ritmo: 0.22, vida: [14, 30] }],
      luz3d: '#70e060'
    },
    tema: { claro: '#b9b08a', oscuro: '#2f4a30', marco: '#0f1710', filete: '#7fbf4a', piezaJugador: '#efe3c8', piezaJefe: '#5a3a22', mesa: '#2a2218', acento: '#7dff5a', calido: '#c9a23d' },
    frases: { entra: 'Pisas mi bosque. Pisa con cuidado.', jaque: 'Jaque. Las raíces ya te rodean.', gana: 'El bosque guarda lo que cae.', pierde: 'Volveré a brotar.' },
    umbral(espera) { return paciencia(espera, 60, 20); },
    opciones(st) {
      const out = [];
      for (let sq = 16; sq < 48; sq++) {                    // solo en las cuatro filas del centro
        if (st.b[sq]) continue;
        const cas = [sq];
        if ((sq & 7) > 0 && !st.b[sq - 1]) cas.push(sq - 1);
        if ((sq & 7) < 7 && !st.b[sq + 1]) cas.push(sq + 1);
        const n = M.clonar(st);
        for (const c of cas) { n.b[c] = M.OBST; n.stone[c] = 4; }
        if (n.ep >= 0 && n.b[n.ep]) n.ep = -1;
        out.push({ tipo: 'bosque', casillas: cas, estado: n });
      }
      return out;
    },
    fraseTrampa() { return 'El bosque crece donde yo digo.'; }
  });

  /* ------------------------------------------------------------------ 7 */
  lista.push({
    id: 'inframundo', nombre: 'Rey del Inframundo', titulo: 'El guardián de la llave',
    trampa: 'Revive una de sus piezas capturadas.',
    recarga: 7, retrato: 'arte/rey-inframundo.png',
    ambiente: {
      ondas: [
        { x: 0.55, y: 0.16, rx: 0.20, ry: 0.13, ax: 1.6, ay: 1.4, vel: 2.2, fase: 0 },
        { x: 0.21, y: 0.11, rx: 0.07, ry: 0.07, ax: 1.0, ay: 1.2, vel: 1.2, fase: 1 },
        { x: 0.85, y: 0.23, rx: 0.06, ry: 0.08, ax: 1.0, ay: 1.2, vel: 1.1, fase: 2 },
        { x: 0.89, y: 0.36, rx: 0.05, ry: 0.06, ax: 1.0, ay: 1.0, vel: 1.3, fase: 3 }
      ],
      luces: [{ x: 0.55, y: 0.15, color: '50,210,230', tam: 0.55, ritmo: 'pulso' }, { x: 0.05, y: 0.31, color: '255,170,60', tam: 0.2, ritmo: 'llama' }],
      ojos: [{ x: 0.44, y: 0.34, w: 0.20, h: 0.045 }],
      emisores: [
        { tipo: 'sube', x: 0.30, y: 0.30, w: 0.5, h: 0.02, colores: ['120,240,250', '60,170,190', '30,100,120'], ritmo: 0.5, vida: [10, 22] },
        { tipo: 'sube', x: 0.03, y: 0.28, w: 0.05, h: 0.01, colores: AMBAR, ritmo: 0.25, vida: [6, 12] }
      ],
      luz3d: '#40d8e8'
    },
    tema: { claro: '#8fa3a8', oscuro: '#2a2340', marco: '#0c0a14', filete: '#39c8d8', piezaJugador: '#efe3c8', piezaJefe: '#4a3070', mesa: '#1d1a26', acento: '#3fe0e8', calido: '#c9933a' },
    frases: { entra: 'Aquí abajo nadie descansa.', jaque: 'Jaque. Escucha cómo te llaman.', gana: 'Una llave más para mi colección.', pierde: 'La puerta… se cierra.' },
    umbral() { return -Infinity; },
    /* ctx.caidas = tipos de piezas suyas que has capturado. Vuelven a su última fila (los peones, a la suya). */
    opciones(st, ctx) {
      const out = [], caidas = (ctx && ctx.caidas) || [];
      let tipos = [...new Set(caidas.filter(t => t !== M.P))];
      const fila = tipos.length ? 56 : 48;
      if (!tipos.length && caidas.includes(M.P)) tipos = [M.P];
      for (const t of tipos)
        for (let sq = fila; sq < fila + 8; sq++) {
          if (st.b[sq]) continue;
          const n = M.clonar(st);
          n.b[sq] = 8 | t;
          if (reyBlancoASalvo(n)) out.push({ tipo: 'inframundo', sq, pieza: t, estado: n });
        }
      return out;
    },
    fraseTrampa(op) { return 'Mi ' + NOMBRE_PIEZA[op.pieza] + ' no había terminado contigo.'; }
  });

  /* ------------------------------------------------------------------ 8 */
  lista.push({
    id: 'relojero', nombre: 'El Relojero', titulo: 'El dueño de la hora',
    trampa: 'Retrocede el tiempo: deshace tu última jugada y tienes que elegir otra.',
    recarga: 5, retrato: 'arte/relojero.png',
    ambiente: {
      ondas: [{ x: 0.075, y: 0.22, rx: 0.06, ry: 0.10, ax: 1.0, ay: 0.3, vel: 1.2, fase: 0 }, { x: 0.33, y: 0.72, rx: 0.07, ry: 0.10, ax: 1.5, ay: 0.3, vel: 1.6, fase: 1 }],
      luces: [{ x: 0.077, y: 0.255, color: '255,180,60', tam: 0.26, ritmo: 'llama' }, { x: 0.535, y: 0.425, color: '255,170,40', tam: 0.24, ritmo: 'pulso' }],
      ojos: [{ x: 0.47, y: 0.40, w: 0.13, h: 0.05 }],
      emisores: [{ tipo: 'flota', x: 0.55, y: 0.06, w: 0.42, h: 0.5, colores: ['255,205,100', '190,140,60'], ritmo: 0.16, vida: [4, 9] }],
      luz3d: '#ffb040'
    },
    tema: { claro: '#c9c2a6', oscuro: '#1f4a4a', marco: '#0c1414', filete: '#c9933a', piezaJugador: '#efe3c8', piezaJefe: '#6b4a1f', mesa: '#2a2018', acento: '#f2a93b', calido: '#e8a33d' },
    frases: { entra: 'Llegas tarde. O temprano. Ya lo arreglo.', jaque: 'Jaque. Tic, tac.', gana: 'Se te acabó el tiempo.', pierde: 'Se me… paró el reloj.' },
    /* ctx.antes = { st, m }: cómo estaba la partida antes de tu jugada y cuál fue. La deshace si esa jugada era
       mucho mejor que cualquier otra que tuvieras. */
    decidirPropio(st, espera, ctx) {
      const a = ctx.antes;
      if (!a) return null;
      const otras = M.legales(a.st).filter(m => !(m.from === a.m.from && m.to === a.m.to));
      if (!otras.length) return null;
      const ahora = M.buscar(st, 2).score;                                   // cómo le va tras tu jugada
      let mejorOtra = -Infinity;                                             // lo mejor que te quedaría a ti
      for (const m of otras) mejorOtra = Math.max(mejorOtra, -M.buscar(M.mover(a.st, m), 1).score);
      const ganancia = -mejorOtra - ahora;
      if (ganancia < (espera >= 3 ? 30 : espera >= 1 ? 80 : 130)) return null;
      return { tipo: 'relojero', estado: a.st, vetada: a.m, devuelveTurno: true, ganancia };
    },
    fraseTrampa() { return 'Esa jugada no me gustó. Otra vez.'; }
  });

  /* ------------------------------------------------------------------ 9 */
  lista.push({
    id: 'bruja', nombre: 'Bruja del Pantano', titulo: 'La del fuego fatuo',
    trampa: 'Intercambia de lugar dos piezas tuyas, las que más le convengan.',
    recarga: 6, retrato: 'arte/bruja-pantano.png',
    ambiente: {
      ondas: [
        { x: 0.47, y: 0.66, rx: 0.10, ry: 0.08, ax: 1.6, ay: 1.6, vel: 2.6, fase: 0 },
        { x: 0.25, y: 0.52, rx: 0.08, ry: 0.14, ax: 1.0, ay: 0.8, vel: 0.9, fase: 1 },
        { x: 0.72, y: 0.55, rx: 0.06, ry: 0.13, ax: 1.0, ay: 0.8, vel: 0.9, fase: 2 },
        { x: 0.08, y: 0.30, rx: 0.06, ry: 0.10, ax: 1.0, ay: 0.3, vel: 0.8, fase: 3 },
        { x: 0.83, y: 0.52, rx: 0.07, ry: 0.05, ax: 0.5, ay: 0.9, vel: 1.4, fase: 0 }
      ],
      luces: [{ x: 0.47, y: 0.70, color: '150,240,60', tam: 0.55, ritmo: 'pulso' }, { x: 0.86, y: 0.155, color: '255,190,70', tam: 0.26, ritmo: 'llama' }],
      ojos: [{ x: 0.395, y: 0.41, w: 0.21, h: 0.045 }, { x: 0.74, y: 0.455, w: 0.13, h: 0.04 }],
      emisores: [
        { tipo: 'sube', x: 0.40, y: 0.66, w: 0.14, h: 0.02, colores: ['190,255,90', '110,210,50', '50,120,30'], ritmo: 0.6, vida: [9, 20] },
        { tipo: 'flota', x: 0.02, y: 0.05, w: 0.96, h: 0.4, colores: ['120,220,90'], ritmo: 0.08, vida: [10, 20] }
      ],
      luz3d: '#a0f040'
    },
    tema: { claro: '#a9b08a', oscuro: '#2f3d2a', marco: '#0d120c', filete: '#9be03a', piezaJugador: '#efe3c8', piezaJefe: '#5a2f44', mesa: '#231c1a', acento: '#b6f23a', calido: '#e8b23d' },
    frases: { entra: 'Acércate, que no muerdo. El sapo sí.', jaque: 'Jaque, corazón.', gana: 'Al caldero contigo.', pierde: '¡Se me cortó el hechizo!' },
    umbral(espera) { return paciencia(espera, 70, 20); },
    opciones(st) {
      const out = [], mias = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = st.b[sq];
        if (p && p !== M.OBST && M.color(p) === 0 && M.tipo(p) !== M.K && !st.stone[sq]) mias.push(sq);
      }
      const filaMala = (p, sq) => p === M.P && ((sq >> 3) === 0 || (sq >> 3) === 7);
      for (let i = 0; i < mias.length; i++)
        for (let j = i + 1; j < mias.length; j++) {
          const a = mias[i], b = mias[j], pa = st.b[a], pb = st.b[b];
          if (pa === pb || (pa === M.P && pb === M.P) || filaMala(pa, b) || filaMala(pb, a)) continue;
          const n = M.clonar(st);
          n.b[a] = pb; n.b[b] = pa; n.ep = -1;
          if (a === 0 || b === 0) n.castle &= ~2;
          if (a === 7 || b === 7) n.castle &= ~1;
          if (reyBlancoASalvo(n)) out.push({ tipo: 'bruja', a, b, estado: n });
        }
      return out;
    },
    fraseTrampa() { return 'Un soplo de niebla… y tus piezas ya no saben dónde estaban.'; }
  });

  /* ----------------------------------------------------------------- 10 */
  lista.push({
    id: 'sirena', nombre: 'La Sirena', titulo: 'La voz del abismo',
    trampa: 'Su canto arrastra una pieza tuya una casilla hacia ella.',
    recarga: 5, retrato: 'arte/sirena.png',
    ambiente: {
      ondas: [
        { x: 0.50, y: 0.10, rx: 0.30, ry: 0.10, ax: 1.4, ay: 1.0, vel: 1.0, fase: 0 },
        { x: 0.20, y: 0.30, rx: 0.12, ry: 0.14, ax: 1.4, ay: 1.0, vel: 0.9, fase: 1 },
        { x: 0.80, y: 0.20, rx: 0.12, ry: 0.14, ax: 1.4, ay: 1.0, vel: 1.1, fase: 2 },
        { x: 0.20, y: 0.47, rx: 0.10, ry: 0.07, ax: 1.0, ay: 0.6, vel: 1.3, fase: 3 },
        { x: 0.83, y: 0.47, rx: 0.09, ry: 0.07, ax: 1.0, ay: 0.6, vel: 1.3, fase: 0 },
        { x: 0.15, y: 0.60, rx: 0.10, ry: 0.08, ax: 1.2, ay: 0.8, vel: 0.9, fase: 2 }
      ],
      luces: [{ x: 0.475, y: 0.388, color: '80,240,250', tam: 0.38, ritmo: 'pulso' }],
      ojos: [{ x: 0.37, y: 0.435, w: 0.22, h: 0.045 }, { x: 0.44, y: 0.36, w: 0.075, h: 0.055 }],
      emisores: [{ tipo: 'sube', x: 0, y: 0.66, w: 1, h: 0.02, colores: ['110,170,205', '70,120,160'], ritmo: 0.4, vida: [40, 70], lento: true }],
      luz3d: '#40e0f0'
    },
    tema: { claro: '#9fc2bd', oscuro: '#15324a', marco: '#081018', filete: '#3fd8e0', piezaJugador: '#efe3c8', piezaJefe: '#8a3a3a', mesa: '#1a2230', acento: '#58e6f0', calido: '#d9a04a' },
    frases: { entra: 'Qué bonito nadas. Ven más hondo.', jaque: 'Jaque. No te resistas.', gana: 'Otro barco para mi jardín.', pierde: 'Se me… fue la voz.' },
    umbral(espera) { return paciencia(espera, 70, 20); },
    opciones(st) {
      const out = [];
      for (let sq = 0; sq < 56; sq++) {
        const p = st.b[sq];
        if (!p || p === M.OBST || M.color(p) !== 0 || M.tipo(p) === M.K || st.stone[sq] || st.b[sq + 8]) continue;
        if (p === M.P && (sq >> 3) === 6) continue;          // el canto no corona peones
        const n = M.clonar(st);
        n.b[sq + 8] = p; n.b[sq] = 0; n.ep = -1;
        if (sq === 0) n.castle &= ~2;
        if (sq === 7) n.castle &= ~1;
        if (reyBlancoASalvo(n)) out.push({ tipo: 'sirena', de: sq, a: sq + 8, pieza: M.tipo(p), estado: n });
      }
      return out;
    },
    fraseTrampa(op) { return 'Ven, ' + NOMBRE_PIEZA[op.pieza] + '… acércate un poco más.'; }
  });

  /* ------------------------------------------------------------------
     Los otros quince. Sus trampas (y el poder que les robas) salen de un mismo "molde": dado el tablero y quién
     la usa (yo: 1 = el jefe, 0 = tú), cada molde da todas las formas de usarla: cómo queda el tablero (n), qué
     casillas hay que tocar para elegirla (toca) y los datos para mostrarla (extra). */
  const esDe = (p, c) => p > 0 && p !== M.OBST && M.color(p) === c;
  const peonDe = c => (c << 3) | M.P;
  function quitaEnroque(n, sq) { if (sq === 0) n.castle &= ~2; else if (sq === 7) n.castle &= ~1; else if (sq === 56) n.castle &= ~8; else if (sq === 63) n.castle &= ~4; }
  function pasa(n, de, a) {                     // lleva una pieza de una casilla a otra vacía
    const p = n.b[de];
    n.b[a] = p; n.b[de] = 0; n.stone[a] = n.stone[de]; n.stone[de] = 0; n.ep = -1;
    quitaEnroque(n, de); quitaEnroque(n, a);
    if (M.tipo(p) === M.K) n.castle &= M.color(p) === 0 ? ~3 : ~12;
  }
  const BAJA = { 5: 4, 4: 3, 3: 2, 2: 1 };      // dama -> torre -> alfil -> caballo -> peón
  const RECTAS = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAGONALES = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const MOLDES = {
    /* Reina de Hielo: una pieza del rival resbala en línea recta hasta chocar */
    hielo(st, yo) {
      const out = [], b = st.b;
      for (let sq = 0; sq < 64; sq++) {
        const p = b[sq];
        if (!esDe(p, 1 - yo) || M.tipo(p) === M.K || st.stone[sq]) continue;
        for (const [df, dr] of (M.tipo(p) === M.P ? RECTAS.slice(0, 2) : RECTAS)) {      // los peones solo resbalan de lado
          let f = sq & 7, r = sq >> 3;
          while (f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8 && !b[(r + dr) * 8 + f + df]) { f += df; r += dr; }
          const a = r * 8 + f;
          if (a === sq) continue;
          const n = M.clonar(st); pasa(n, sq, a);
          out.push({ n, toca: [sq, a], extra: { de: sq, a, pieza: M.tipo(p) } });
        }
      }
      return out;
    },
    /* El Bufón: una pieza del rival baja de rango */
    bufon(st, yo) {
      const out = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = st.b[sq], t = M.tipo(p), nuevo = BAJA[t];
        if (!esDe(p, 1 - yo) || !nuevo || st.stone[sq]) continue;
        if (nuevo === M.P && ((sq >> 3) === 0 || (sq >> 3) === 7)) continue;
        const n = M.clonar(st);
        n.b[sq] = (p & 8) | nuevo; n.ep = -1; quitaEnroque(n, sq);
        out.push({ n, toca: [sq], extra: { sq, pieza: t, nueva: nuevo } });
      }
      return out;
    },
    /* El Espejista: dos piezas propias cambian de lugar */
    espejista(st, yo) {
      const out = [], b = st.b, mias = [];
      for (let sq = 0; sq < 64; sq++) if (esDe(b[sq], yo) && M.tipo(b[sq]) !== M.K && !st.stone[sq]) mias.push(sq);
      const filaMala = (p, sq) => M.tipo(p) === M.P && ((sq >> 3) === 0 || (sq >> 3) === 7);
      for (let i = 0; i < mias.length; i++)
        for (let j = i + 1; j < mias.length; j++) {
          const x = mias[i], y = mias[j], px = b[x], py = b[y];
          if (px === py || filaMala(px, y) || filaMala(py, x)) continue;
          const n = M.clonar(st);
          n.b[x] = py; n.b[y] = px; n.ep = -1; quitaEnroque(n, x); quitaEnroque(n, y);
          out.push({ n, toca: [x, y], extra: { a: x, b: y } });
          out.push({ n, toca: [y, x], extra: { a: x, b: y } });
        }
      return out;
    },
    /* La Tejedora: atrapa una pieza del rival y a sus vecinas de al lado, dos turnos */
    tejedora(st, yo) {
      const out = [], b = st.b, presa = sq => esDe(b[sq], 1 - yo) && M.tipo(b[sq]) !== M.K && !st.stone[sq];
      for (let sq = 0; sq < 64; sq++) {
        if (!presa(sq)) continue;
        const cas = [sq];
        if ((sq & 7) > 0 && presa(sq - 1)) cas.push(sq - 1);
        if ((sq & 7) < 7 && presa(sq + 1)) cas.push(sq + 1);
        const n = M.clonar(st);
        for (const c of cas) n.stone[c] = 2;
        out.push({ n, toca: [sq], extra: { sq, casillas: cas, quitaJaque: M.enJaque(st) && !M.enJaque(n) } });
      }
      return out;
    },
    /* Señor del Volcán: la lava se traga un peón del rival y cierra esa casilla tres turnos */
    volcan(st, yo) {
      const out = [];
      for (let sq = 0; sq < 64; sq++) {
        if (st.b[sq] !== peonDe(1 - yo) || st.stone[sq]) continue;
        const n = M.clonar(st);
        n.b[sq] = M.OBST; n.stone[sq] = 3; n.ep = -1;
        out.push({ n, toca: [sq], extra: { sq } });
      }
      return out;
    },
    /* La Dama Blanca: una torre, alfil o dama propia atraviesa lo que tenga delante y se para en una casilla vacía */
    dama(st, yo) {
      const out = [], b = st.b;
      for (let sq = 0; sq < 64; sq++) {
        const p = b[sq], t = M.tipo(p);
        if (!esDe(p, yo) || st.stone[sq] || (t !== M.R && t !== M.B && t !== M.Q)) continue;
        for (const [df, dr] of (t === M.R ? RECTAS : t === M.B ? DIAGONALES : RECTAS.concat(DIAGONALES))) {
          let f = (sq & 7) + df, r = (sq >> 3) + dr, cruzo = 0;
          for (; f >= 0 && f < 8 && r >= 0 && r < 8; f += df, r += dr) {
            const a = r * 8 + f;
            if (b[a]) { cruzo++; continue; }
            if (!cruzo) continue;
            const n = M.clonar(st); pasa(n, sq, a);
            out.push({ n, toca: [sq, a], extra: { mov: { from: sq, to: a }, pieza: t } });
          }
        }
      }
      return out;
    },
    /* Rey Topo: un peón propio se mete bajo tierra y sale por otra casilla de su misma fila */
    topo(st, yo) {
      const out = [];
      for (let sq = 8; sq < 56; sq++) {
        if (st.b[sq] !== peonDe(yo) || st.stone[sq]) continue;
        for (let a = (sq >> 3) * 8; a < (sq >> 3) * 8 + 8; a++) {
          if (st.b[a]) continue;
          const n = M.clonar(st); pasa(n, sq, a);
          out.push({ n, toca: [sq, a], extra: { de: sq, a } });
        }
      }
      return out;
    },
    /* General de Hojalata: aparece un peón propio en su segunda fila */
    hojalata(st, yo) {
      const out = [];
      if (st.b.filter(p => p === peonDe(yo)).length >= 8) return out;
      for (let a = (yo === 1 ? 48 : 8), fin = a + 8; a < fin; a++) {
        if (st.b[a]) continue;
        const n = M.clonar(st);
        n.b[a] = peonDe(yo); n.ep = -1;
        out.push({ n, toca: [a], extra: { sq: a } });
      }
      return out;
    },
    /* El Alquimista: funde dos peones propios vecinos en una torre */
    alquimista(st, yo) {
      const out = [], mio = sq => st.b[sq] === peonDe(yo) && !st.stone[sq];
      for (let x = 8; x < 56; x++) {
        if (!mio(x)) continue;
        for (const y of [(x & 7) < 7 ? x + 1 : -1, x + 8]) {
          if (y < 0 || y > 55 || !mio(y)) continue;
          for (const [quita, en] of [[x, y], [y, x]]) {
            const n = M.clonar(st);
            n.b[quita] = 0; n.b[en] = (yo << 3) | M.R; n.ep = -1;
            out.push({ n, toca: [quita, en], extra: { quita: [x, y], en } });
          }
        }
      }
      return out;
    },
    /* Reina del Enjambre: todos los peones propios que puedan dan un paso */
    enjambre(st, yo) {
      const n = M.clonar(st), pasos = [], paso = yo === 1 ? -8 : 8;
      for (let i = 0; i < 64; i++) {
        const sq = yo === 1 ? i : 63 - i, a = sq + paso;         // empiezan los de adelante, para dejar sitio a los de atrás
        if (n.b[sq] !== peonDe(yo) || n.stone[sq] || a < 0 || a > 63 || n.b[a]) continue;
        n.b[a] = (a >> 3) === 0 || (a >> 3) === 7 ? (yo << 3) | M.Q : n.b[sq]; n.b[sq] = 0;
        pasos.push([sq, a]);
      }
      n.ep = -1;
      return pasos.length >= 2 ? [{ n, toca: [], extra: { pasos } }] : [];
    },
    /* El Gigante: empuja una fila entera una casilla hacia el lado que tenga la orilla libre */
    gigante(st, yo) {
      const out = [];
      for (let r = 0; r < 8; r++)
        for (const dir of [1, -1]) {
          const orilla = r * 8 + (dir > 0 ? 7 : 0);
          if (st.b[orilla]) continue;
          let hay = 0;
          const n = M.clonar(st);
          for (let f = 0; f < 8; f++) {
            const de = f - dir, sq = r * 8 + f;
            n.b[sq] = de >= 0 && de < 8 ? st.b[r * 8 + de] : 0;
            n.stone[sq] = de >= 0 && de < 8 ? st.stone[r * 8 + de] : 0;
            if (n.b[sq]) hay++;
          }
          if (!hay) continue;
          n.ep = -1;
          if (r === 0) n.castle &= ~3;
          if (r === 7) n.castle &= ~12;
          out.push({ n, toca: [orilla], extra: { fila: r, dir } });
        }
      return out;
    }
  };
  /* La trampa de un jefe sacada de su molde: no puede dejar en jaque a tu rey. */
  const delMolde = id => st => MOLDES[id](st, 1).filter(o => reyBlancoASalvo(o.n)).map(o => Object.assign({ tipo: id, estado: o.n }, o.extra));

  /* Para el Titiritero y el Tahúr: lo mejor que puedes hacer con cada grupo de jugadas (por pieza o por clase de pieza).
     Devuelve { libre, grupos: Map(clave -> valor) }, visto desde quien mueve. */
  function porGrupos(st, clave) {
    const grupos = new Map();
    let libre = -Infinity;
    for (const m of M.legales(st)) {
      const v = -M.buscar(M.mover(st, m), 1).score, k = clave(m);
      if (v > libre) libre = v;
      if (!grupos.has(k) || v > grupos.get(k)) grupos.set(k, v);
    }
    return { libre, grupos };
  }
  function peorGrupo(st, clave) {
    const { libre, grupos } = porGrupos(st, clave);
    let peor = null;
    for (const [k, v] of grupos) if (!peor || v < peor.v) peor = { k, v };
    return peor && grupos.size > 1 ? { clave: peor.k, ganancia: libre - peor.v } : null;
  }

  const TEMAS = {
    hielo: ['#cfe6f2', '#3a6a94', '#0c1826', '#8fd8f0', '#8fe4ff'], bufon: ['#d8c0c8', '#6a2a5a', '#160a18', '#e0b040', '#ff5a7a'],
    espejista: ['#c0bce0', '#3c2c7a', '#0e0a20', '#b8c0e0', '#e070ff'], titiritero: ['#d0b8a8', '#6a2430', '#160a0c', '#c9933a', '#ff5040'],
    tejedora: ['#c8b8c0', '#4a1830', '#12060e', '#b0a0a8', '#ff3a5a'], volcan: ['#c8a088', '#5a1c14', '#140806', '#ff8a30', '#ff7a20'],
    dama: ['#d0d8e0', '#56687a', '#10161c', '#c8d4e0', '#bfe0ff'], topo: ['#c8ac80', '#5a3c22', '#160e08', '#e0b040', '#5ae08a'],
    tahur: ['#c8c0a0', '#1e4a34', '#0a140e', '#d0a840', '#ffcf4a'], hojalata: ['#c8ccd0', '#7a2028', '#140a0c', '#d0a840', '#ffc94a'],
    tormenta: ['#bcc4e0', '#34307a', '#0c0a20', '#d0b050', '#b48cff'], alquimista: ['#b8c8a0', '#2c4a30', '#0a140c', '#c9933a', '#8cff4a'],
    enjambre: ['#e8cf80', '#7a4a10', '#160e04', '#ffb020', '#ffb020'], gigante: ['#c0b8a0', '#4a5a3a', '#12140c', '#b09060', '#ffd070'],
    tramposo: ['#d8b8b0', '#6a141c', '#14060a', '#e0b040', '#ff3a4a']
  };
  const temaDe = id => { const t = TEMAS[id]; return { claro: t[0], oscuro: t[1], marco: t[2], filete: t[3], piezaJugador: '#efe3c8', piezaJefe: '#3a2f44', mesa: '#221c24', acento: t[4], calido: '#e8a33d' }; };
  const nuevo = (id, nombre, titulo, archivo, recarga, trampa, frases, resto) =>
    lista.push(Object.assign({ id, nombre, titulo, trampa, recarga, retrato: 'arte/' + archivo + '.png', tema: temaDe(id), frases }, MOLDES[id] ? { opciones: delMolde(id) } : {}, resto));

  nuevo('hielo', 'Reina de Hielo', 'La que no perdona', 'reina-hielo', 5, 'Hiela el tablero: una pieza tuya resbala en línea recta hasta chocar.',
    { entra: 'Pasa. Aquí todo se queda quieto… menos tú.', jaque: 'Jaque. Qué frío, ¿no?', gana: 'Una estatua más para mi jardín de hielo.', pierde: 'Me… estoy derritiendo.' },
    { umbral: e => paciencia(e, 70, 20), fraseTrampa: op => 'Cuidado, ' + NOMBRE_PIEZA[op.pieza] + ': el hielo no perdona.' });

  nuevo('bufon', 'El Bufón', 'La risa de la corte', 'bufon', 6, 'Le pone su gorro a una pieza tuya, que baja de rango: dama, torre, alfil, caballo, peón.',
    { entra: '¡Pasen, pasen! Hoy el chiste eres tú.', jaque: 'Jaque. ¿No te ríes?', gana: '¡Y el público se muere de risa!', pierde: 'Ese… no me lo sabía.' },
    { umbral: e => paciencia(e, 90, 30), fraseTrampa: op => 'Tu ' + NOMBRE_PIEZA[op.pieza] + ' hoy hace de ' + NOMBRE_PIEZA[op.nueva] + '. ¡Ja!' });

  nuevo('espejista', 'El Espejista', 'El de las mil caras', 'espejista', 5, 'Cambia de lugar dos piezas suyas: la que ibas a comerte era un reflejo.',
    { entra: '¿A cuál de mis caras le vas a ganar?', jaque: 'Jaque. Mírate la cara.', gana: 'Te quedarás del otro lado del espejo.', pierde: 'Me rompí… en mil pedazos.' },
    { umbral: e => paciencia(e, 80, 25), fraseTrampa: () => 'Eso que ibas a comerte era un reflejo.' });

  nuevo('titiritero', 'El Titiritero', 'El que mueve los hilos', 'titiritero', 6, 'Te cuelga sus hilos: él elige qué pieza tuya mueves; tú solo eliges adónde.',
    { entra: 'Qué bonita marioneta me trajeron hoy.', jaque: 'Jaque. Baila.', gana: 'A la caja, con las demás.', pierde: 'Se me… enredaron los hilos.' },
    { despues: true, umbral: e => paciencia(e, 80, 25),
      decidirDespues(st, espera) {
        const p = peorGrupo(st, m => m.from);
        return p && p.ganancia >= this.umbral(espera) ? { tipo: 'titiritero', obliga: { sq: p.clave }, pieza: M.tipo(st.b[p.clave]), estado: st } : null;
      },
      fraseTrampa: op => 'Ahora baila tu ' + NOMBRE_PIEZA[op.pieza] + '. Yo jalo, tú obedeces.' });

  nuevo('tejedora', 'La Tejedora', 'La que hila destinos', 'tejedora', 6, 'Envuelve en telaraña una pieza tuya y a sus vecinas de al lado: dos turnos sin moverse.',
    { entra: 'Acércate. Mi tela ya te estaba esperando.', jaque: 'Jaque. No te muevas tanto.', gana: 'Qué bien envuelto quedaste.', pierde: 'Se soltó… el último hilo.' },
    { umbral: e => (e >= 4 ? -Infinity : e >= 2 ? 15 : 70), bono: op => (op.quitaJaque ? 120 : 0),
      fraseTrampa: op => (op.casillas.length > 1 ? 'Cayeron ' + op.casillas.length + ' en mi tela. Dos turnos quietas.' : 'Cayó en mi tela. Dos turnos quieta.') });

  nuevo('volcan', 'Señor del Volcán', 'El titán de obsidiana', 'senor-volcan', 7, 'La lava se traga un peón tuyo y deja esa casilla ardiendo tres turnos.',
    { entra: 'Pisas mi montaña. Ella decide si sales.', jaque: 'Jaque. ¿Sientes el calor?', gana: 'Solo quedan cenizas.', pierde: 'Me… apagaron.' },
    { umbral: e => paciencia(e, 110, 60), fraseTrampa: () => 'Tu peón pisó donde no debía.' });

  nuevo('dama', 'La Dama Blanca', 'La novia del cementerio', 'dama-blanca', 5, 'Una pieza suya atraviesa lo que tenga delante, como un fantasma, sin capturar.',
    { entra: 'Llegas tarde a la boda. Ya nadie respira.', jaque: 'Jaque. ¿Me acompañas?', gana: 'Hasta que la muerte nos una.', pierde: 'Por fin… puedo descansar.' },
    { umbral: e => paciencia(e, 70, 20), fraseTrampa: () => 'Las paredes son para los vivos.' });

  nuevo('topo', 'Rey Topo', 'El rey de abajo', 'rey-topo', 5, 'Un peón suyo se mete bajo tierra y sale por otra casilla de su misma fila.',
    { entra: 'Arriba mandas tú. Aquí abajo, yo.', jaque: 'Jaque. Ni lo viste salir.', gana: 'Otro tesoro para mi madriguera.', pierde: 'Se me… derrumbó el túnel.' },
    { umbral: e => paciencia(e, 60, 15), fraseTrampa: () => 'Mis túneles llegan a todas partes.' });

  nuevo('tahur', 'El Tahúr', 'La mano de hueso', 'tahur', 6, 'Tira sus dados cargados: este turno solo puedes mover la clase de pieza que salga.',
    { entra: 'Siéntate. La casa invita… y la casa gana.', jaque: 'Jaque. ¿Doblas la apuesta?', gana: 'La casa siempre gana.', pierde: 'Me… vieron la carta en la manga.' },
    { despues: true, umbral: e => paciencia(e, 80, 25),
      decidirDespues(st, espera) {
        const p = peorGrupo(st, m => M.tipo(m.piece));
        return p && p.ganancia >= this.umbral(espera) ? { tipo: 'tahur', obliga: { tipo: p.clave }, pieza: p.clave, estado: st } : null;
      },
      fraseTrampa: op => 'Los dados dicen ' + NOMBRE_PIEZA[op.pieza] + '. Qué suerte la mía.' });

  nuevo('hojalata', 'General de Hojalata', 'El juguete roto', 'general-hojalata', 6, 'Le da cuerda a un soldado nuevo: aparece un peón suyo en su segunda fila.',
    { entra: '¡Firmes! Aquí nadie rompe filas.', jaque: 'Jaque. ¡Ríndase, soldado!', gana: 'Victoria. De vuelta a la caja.', pierde: 'Se me… acabó la cuerda.' },
    { umbral: e => paciencia(e, 110, 60), fraseTrampa: () => '¡Refuerzos! A mí nunca se me acaban los soldados.' });

  nuevo('tormenta', 'Señor de la Tormenta', 'El dios del trueno', 'senor-tormenta', 6, 'Marca una casilla: en su siguiente turno cae un rayo y destruye lo que haya ahí.',
    { entra: 'Subiste muy alto, mortal. Aquí caen rayos.', jaque: 'Jaque. ¿Oíste el trueno?', gana: 'Así cae el que desafía al cielo.', pierde: 'El cielo… se despejó.' },
    { /* No cambia el tablero todavía: amenaza. Apunta a tu pieza más valiosa, y de esas a la que menos puede huir. */
      decidirPropio(st, espera, ctx) {
        if (ctx.rayo) return null;
        const blancas = M.clonar(st); blancas.turn = 0;
        const huidas = new Map();
        if (reyNegroASalvoDe(blancas)) for (const m of M.legales(blancas)) huidas.set(m.from, (huidas.get(m.from) || 0) + 1);
        let mejor = null;
        for (let sq = 0; sq < 64; sq++) {
          const p = st.b[sq];
          if (!esDe(p, 0) || M.tipo(p) === M.K) continue;
          const v = M.VAL[M.tipo(p)] * 10 - (huidas.get(sq) || 0);
          if (!mejor || v > mejor.v) mejor = { sq, v, pieza: M.tipo(p) };
        }
        return mejor ? { tipo: 'tormenta', sq: mejor.sq, pieza: mejor.pieza, estado: st } : null;
      },
      fraseTrampa: op => 'Tu ' + NOMBRE_PIEZA[op.pieza] + ' tiene un turno para correr.' });

  nuevo('alquimista', 'El Alquimista', 'El doctor de la peste', 'alquimista', 7, 'Funde dos peones suyos vecinos en una torre.',
    { entra: 'No te asustes. Solo es un experimento.', jaque: 'Jaque. Respira hondo.', gana: 'El experimento fue un éxito.', pierde: 'La fórmula… estaba mal.' },
    { umbral: e => paciencia(e, 150, 60), fraseTrampa: () => 'Dos peones de plomo… y una torre de oro.' });

  nuevo('enjambre', 'Reina del Enjambre', 'La madre del panal', 'reina-enjambre', 6, 'Todo su enjambre avanza: cada peón suyo que pueda da un paso.',
    { entra: 'Mis hijas tienen hambre. Qué bueno que viniste.', jaque: 'Jaque. ¿Oyes el zumbido?', gana: 'El panal siempre crece.', pierde: 'Sin reina… no hay panal.' },
    { umbral: e => paciencia(e, 40, 0), fraseTrampa: () => '¡Adelante, hijas mías! Todas a una.' });

  nuevo('gigante', 'El Gigante', 'El cíclope de la cordillera', 'gigante', 6, 'Empuja una fila entera una casilla hacia un lado.',
    { entra: 'Qué tablero tan chiquito. Qué rival tan chiquito.', jaque: 'Jaque. No te muevas, que te piso.', gana: 'Ni sentí cuando te aplasté.', pierde: 'El… más chiquito me tumbó.' },
    { umbral: e => paciencia(e, 80, 25), fraseTrampa: () => 'Estorbaban. Las recorrí tantito.' });

  nuevo('tramposo', 'El Gran Tramposo', 'El jefe final', 'gran-tramposo', 5, 'Usa las trampas de los demás jefes: cada vez saca tres al azar y elige la que más le conviene.',
    { entra: 'Les enseñé a todos a hacer trampa. A ti, no.', jaque: 'Jaque. ¿Con cuál de todas te gano?', gana: 'Nadie le gana al que inventó las trampas.', pierde: 'Aprendiste… demasiado bien.' },
    { /* Saca tres jefes al azar y usa, de todas sus trampas, la que mejor le deja la partida. */
      decidirPropio(st, espera, ctx) {
        const mazo = lista.filter(j => j.opciones && j.id !== 'tramposo');
        for (let i = mazo.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [mazo[i], mazo[k]] = [mazo[k], mazo[i]]; }
        const base = M.buscar(st, 2).score;
        let mejor = null;
        for (const j of mazo.slice(0, 3))
          for (const op of j.opciones(st, ctx)) {
            const r = M.buscar(op.estado, 2);
            if (!r.move) continue;
            const puntos = r.score + (j.bono ? j.bono(op) : 0);
            if (!mejor || puntos > mejor.puntos) mejor = { op, puntos, de: j };
          }
        if (!mejor || mejor.puntos - base < paciencia(espera, 60, 10)) return null;
        mejor.op.imita = mejor.de.nombre; mejor.op.ganancia = mejor.puntos - base;
        return mejor.op;
      },
      fraseTrampa: op => 'Esta se la enseñé yo ' + (/^(La |Reina|Bruja)/.test(op.imita) ? 'a la ' : 'al ') + op.imita.replace(/^(El|La) /, '') + '.' });

    /* ---------- ¿Conviene usar la trampa ahora? ---------- */
  function decidir(jefe, st, espera, ctx) {
    ctx = ctx || {};
    if (jefe.decidirPropio) return jefe.decidirPropio(st, espera, ctx);
    const ops = jefe.opciones(st, ctx);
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

  /* Las trampas que se hacen DESPUÉS de mover (te atan las manos para tu turno): con el tablero ya en tu turno. */
  const decidirDespues = (jefe, st, espera) => (jefe.decidirDespues ? jefe.decidirDespues(st, espera) : null);

  /* Tus Dados cargados: la clase de pieza que peor le viene mover al jefe (null si le da igual). */
  function dadoPara(st) {
    const negras = M.clonar(st); negras.turn = 1; negras.ep = -1;
    if (M.atacada(negras, M.rey(negras, 0), 1)) return null;
    const p = peorGrupo(negras, m => M.tipo(m.piece));
    return p ? p.clave : null;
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

  /* La jugada normal del jefe según el nivel. vetada = una jugada que no puede repetir (se la deshicieron).
     filtro = solo puede jugar las que lo pasen (tus Hilos, tus Dados, huir de tu Rayo); si ninguna pasa, no cuenta. */
  function jugada(st, nivel, vetada, filtro) {
    const n = niveles[nivel], vale = m => !(vetada && m.from === vetada.from && m.to === vetada.to) && (!filtro || filtro(m));
    const todas = M.legales(st), buenas = todas.filter(vale);
    if (filtro && !buenas.length) return jugada(st, nivel, vetada);
    if (n.azar && Math.random() < n.azar && buenas.length) return buenas[Math.floor(Math.random() * buenas.length)];
    const mejor = M.buscar(st, n.prof, n.ruido).move;
    if (!mejor || vale(mejor)) return mejor;
    let otra = null, puntos = -Infinity;                       // la mejor de las que sí puede jugar
    for (const m of buenas) {
      const v = -M.buscar(M.mover(st, m), Math.max(1, n.prof - 1), 0).score + Math.random() * n.ruido;
      if (v > puntos) { puntos = v; otra = m; }
    }
    return otra;
  }

  /* Pasa el turno de quien acaba de mover: a sus piezas de piedra les queda un turno menos, y cuando mueves tú
     también se van secando las raíces. */
  function pasarTurno(s, movio) {
    const stone = s.stone.slice(), b = s.b.slice();
    for (let i = 0; i < 64; i++) {
      if (!stone[i]) continue;
      if (b[i] === M.OBST) { if (movio === 0 && --stone[i] === 0) b[i] = 0; }
      else if (M.color(b[i]) === movio) stone[i]--;
    }
    return { b, turn: s.turn, castle: s.castle, ep: s.ep, stone };
  }

  /* ---------- Los poderes que le robas a cada jefe ----------
     Son la misma trampa vista desde tu lado. Cada opción dice qué casillas hay que tocar ("toca") y cómo queda
     la partida. Igual que las de ellos, ninguna da jaque por sí sola ni toca al rey. Tras usarla sigues moviendo tú. */
  const reyNegroASalvo = n => !M.atacada(n, M.rey(n, 1), 0);
  const poderes = {
    capitan: { nombre: 'Tentáculo', texto: 'Cambia uno de tus peones por un alfil.', pide: 'Toca un peón tuyo' },
    arena: { nombre: 'Tormenta', texto: 'Tu rival juega a ciegas durante dos turnos.', directo: true },
    piedra: { nombre: 'Mirada de piedra', texto: 'Una pieza suya queda de piedra 3 turnos.', pide: 'Toca una pieza suya' },
    conde: { nombre: 'Mordisco', texto: 'Un peón suyo pasa a tu bando.', pide: 'Toca un peón suyo' },
    cuervo: { nombre: 'Bandada', texto: 'Mueves dos veces; la primera, sin capturar ni dar jaque.', directo: true },
    bosque: { nombre: 'Raíces', texto: 'Cierra el paso en una casilla vacía durante 4 turnos.', pide: 'Toca una casilla vacía del centro' },
    inframundo: { nombre: 'Resurrección', texto: 'Revive tu mejor pieza capturada.', pide: 'Toca dónde revive' },
    relojero: { nombre: 'Rebobinar', texto: 'Deshace su última jugada: tiene que elegir otra.', directo: true },
    bruja: { nombre: 'Trueque', texto: 'Intercambia de lugar dos piezas suyas.', pide: 'Toca dos piezas suyas' },
    sirena: { nombre: 'Canto', texto: 'Jala una pieza suya una casilla hacia ti.', pide: 'Toca una pieza suya' },
    hielo: { nombre: 'Ventisca', texto: 'Una pieza suya resbala en línea recta hasta chocar.', pide: 'Toca una pieza suya y luego adónde resbala' },
    bufon: { nombre: 'Burla', texto: 'Una pieza suya baja de rango: dama, torre, alfil, caballo, peón.', pide: 'Toca una pieza suya' },
    espejista: { nombre: 'Reflejo', texto: 'Intercambia de lugar dos piezas tuyas.', pide: 'Toca dos piezas tuyas' },
    titiritero: { nombre: 'Hilos', texto: 'En su turno solo puede mover la pieza que tú elijas.', pide: 'Toca una pieza suya' },
    tejedora: { nombre: 'Telaraña', texto: 'Atrapa una pieza suya y a sus vecinas de al lado durante 2 turnos.', pide: 'Toca una pieza suya' },
    volcan: { nombre: 'Lava', texto: 'La lava se traga un peón suyo y cierra esa casilla 3 turnos.', pide: 'Toca un peón suyo' },
    dama: { nombre: 'Paso fantasma', texto: 'Una torre, alfil o dama tuya atraviesa lo que tenga delante, sin capturar.', pide: 'Toca tu pieza y luego adónde va' },
    topo: { nombre: 'Túnel', texto: 'Un peón tuyo sale por otra casilla de su misma fila.', pide: 'Toca un peón tuyo y luego dónde sale' },
    tahur: { nombre: 'Dados cargados', texto: 'En su turno solo puede mover la clase de pieza que peor le venga.', directo: true },
    hojalata: { nombre: 'Refuerzo', texto: 'Aparece un peón tuyo en tu segunda fila.', pide: 'Toca una casilla vacía de tu segunda fila' },
    tormenta: { nombre: 'Rayo', texto: 'Marca una pieza suya: si sigue ahí en tu próximo turno, el rayo la destruye.', pide: 'Toca una pieza suya' },
    alquimista: { nombre: 'Transmutación', texto: 'Funde dos peones tuyos vecinos en una torre.', pide: 'Toca el peón que se funde y luego el que se vuelve torre' },
    enjambre: { nombre: 'Enjambre', texto: 'Todos tus peones que puedan avanzan un paso.', directo: true },
    gigante: { nombre: 'Empujón', texto: 'Empuja una fila entera una casilla hacia un lado.', pide: 'Toca la casilla vacía de la orilla hacia donde empujas' },
    tramposo: { nombre: 'Comodín', texto: 'Usa al azar el poder de otro jefe.', directo: true }
  };

  function misOpciones(id, st, ctx) {
    ctx = ctx || {};
    const out = [], b = st.b;
    const agrega = (n, toca, extra) => { if (reyNegroASalvo(n)) out.push(Object.assign({ tipo: id, mio: true, toca, estado: n }, extra)); };
    const suyas = sq => b[sq] && b[sq] !== M.OBST && M.color(b[sq]) === 1 && M.tipo(b[sq]) !== M.K && !st.stone[sq];
    if (id === 'capitan') {
      for (let sq = 0; sq < 64; sq++) if (b[sq] === M.P && !st.stone[sq]) { const n = M.clonar(st); n.b[sq] = M.B; agrega(n, [sq], { sq }); }
    } else if (id === 'piedra') {
      for (let sq = 0; sq < 64; sq++) if (suyas(sq)) { const n = M.clonar(st); n.stone[sq] = 3; agrega(n, [sq], { sq, pieza: M.tipo(b[sq]) }); }
    } else if (id === 'conde') {
      for (let sq = 8; sq < 56; sq++) if (b[sq] === (8 | M.P) && !st.stone[sq]) { const n = M.clonar(st); n.b[sq] = M.P; n.ep = -1; agrega(n, [sq], { sq }); }
    } else if (id === 'bosque') {
      for (let sq = 16; sq < 48; sq++) {
        if (b[sq]) continue;
        const cas = [sq];
        if ((sq & 7) > 0 && !b[sq - 1]) cas.push(sq - 1);
        if ((sq & 7) < 7 && !b[sq + 1]) cas.push(sq + 1);
        const n = M.clonar(st);
        for (const c of cas) { n.b[c] = M.OBST; n.stone[c] = 4; }
        if (n.ep >= 0 && n.b[n.ep]) n.ep = -1;
        agrega(n, [sq], { casillas: cas });
      }
    } else if (id === 'inframundo') {
      const caidas = ctx.caidasMias || [];
      if (caidas.length) {
        const pieza = caidas.reduce((a, t) => (M.VAL[t] > M.VAL[a] ? t : a), caidas[0]), fila = pieza === M.P ? 8 : 0;
        for (let sq = fila; sq < fila + 8; sq++) if (!b[sq]) { const n = M.clonar(st); n.b[sq] = pieza; agrega(n, [sq], { sq, pieza }); }
      }
    } else if (id === 'bruja') {
      const lista2 = [];
      for (let sq = 0; sq < 64; sq++) if (suyas(sq)) lista2.push(sq);
      const filaMala = (p, sq) => p === (8 | M.P) && ((sq >> 3) === 0 || (sq >> 3) === 7);
      for (let i = 0; i < lista2.length; i++)
        for (let j = i + 1; j < lista2.length; j++) {
          const x = lista2[i], y = lista2[j], px = b[x], py = b[y];
          if (px === py || filaMala(px, y) || filaMala(py, x)) continue;
          const n = M.clonar(st);
          n.b[x] = py; n.b[y] = px; n.ep = -1;
          if (x === 56 || y === 56) n.castle &= ~8;
          if (x === 63 || y === 63) n.castle &= ~4;
          agrega(n, [x, y], { a: x, b: y });
          agrega(n, [y, x], { a: x, b: y });
        }
    } else if (id === 'sirena') {
      for (let sq = 8; sq < 64; sq++) {
        if (!suyas(sq) || b[sq - 8]) continue;
        if (b[sq] === (8 | M.P) && (sq >> 3) === 1) continue;
        const n = M.clonar(st);
        n.b[sq - 8] = b[sq]; n.b[sq] = 0; n.ep = -1;
        if (sq === 56) n.castle &= ~8;
        if (sq === 63) n.castle &= ~4;
        agrega(n, [sq], { de: sq, a: sq - 8, pieza: M.tipo(b[sq]) });
      }
    } else if (id === 'titiritero') {
      for (let sq = 0; sq < 64; sq++) if (suyas(sq)) agrega(M.clonar(st), [sq], { obliga: { sq }, pieza: M.tipo(b[sq]) });
    } else if (id === 'tormenta') {
      for (let sq = 0; sq < 64; sq++) if (suyas(sq)) agrega(M.clonar(st), [sq], { sq, pieza: M.tipo(b[sq]) });
    } else if (id === 'tahur') {
      const t = dadoPara(st);
      if (t) agrega(M.clonar(st), [], { obliga: { tipo: t }, pieza: t });
    } else if (MOLDES[id]) {
      for (const o of MOLDES[id](st, 0)) agrega(o.n, o.toca, o.extra);
    }
    return out;
  }

  /* Qué te llevas al ganar, según el nivel (0 = Muy fácil … 4 = Complicadísimo). */
  const premio = nivel => ({ piezas: nivel >= 1, poder: nivel >= 2, rapido: nivel >= 3 });

  /* ------------------------------------------------------------------
     La arena de cada jefe: de qué es el suelo, qué hay tirado en él y qué flota en el aire.
       suelo    dibujo del piso (tablones, arena, losas, alfombra, musgo, placas, lodo)
       colores  base, sombra, luz y detalle del piso
       cosas    [qué, cuántas, [color, sombra, luz, detalle]]: lo que hay regado alrededor del tablero
       clima    partículas que cruzan todo el escenario: cae, sube, viento o flota
       flota    el jefe no pisa el suelo: se mece en el aire
       corte    qué parte del jefe se ve sobre la mesa, de la cabeza hacia abajo (0.56 = hasta la cintura) */
  const ARENAS = {
    capitan: { suelo: 'tablones', colores: ['#5a3a3c', '#2c1a22', '#74504a', '#c9933a'],
      cosas: [['moneda', 9, ['#e8b23a', '#a86a1c', '#fff0a8']], ['concha', 4, ['#d9c7b0', '#8a6a70', '#fff4e0']], ['estrella', 2, ['#c2503c', '#7a2430', '#f08a60']]],
      clima: [{ tipo: 'flota', n: 9, colores: ['255,214,120', '201,147,58'] }] },
    arena: { suelo: 'arena', colores: ['#b98a4c', '#7c5430', '#dcb672', '#f2d79a'],
      cosas: [['hueso', 5, ['#efe3c4', '#a8946c', '#ffffff']], ['piedra', 6, ['#a07a4a', '#5e4228', '#d2a86a']], ['moneda', 3, ['#f2c46b', '#a8742a', '#fff4c0']]],
      clima: [{ tipo: 'viento', n: 22, vel: 1.5, colores: ['242,196,107', '201,160,92', '255,236,180'] }] },
    piedra: { suelo: 'losas', colores: ['#4c5562', '#262b34', '#687382', '#4fd18a'],
      cosas: [['grieta', 5, ['#5fe39a', '#12161c', '#c8ffe0']], ['piedra', 8, ['#7b8592', '#3c434e', '#a9b3bf']], ['hoja', 5, ['#4f8a4a', '#274a2c', '#86c06a']]],
      clima: [{ tipo: 'cae', n: 7, vel: .5, colores: ['150,160,172', '110,120,132'] }, { tipo: 'flota', n: 6, colores: ['95,227,154', '200,255,224'] }] },
    conde: { suelo: 'alfombra', colores: ['#5a1622', '#330a14', '#7a2432', '#b8893a'],
      cosas: [['petalo', 12, ['#d8283c', '#7a0f20', '#ff6a78']], ['moneda', 3, ['#b8893a', '#6a4a1c', '#f2d79a']], ['runa', 2, ['#ff4d5e']]],
      clima: [{ tipo: 'cae', n: 8, vel: .45, forma: 'hoja', colores: ['216,40,60', '122,15,32'] }] },
    cuervo: { suelo: 'losas', colores: ['#3a2e52', '#1c1430', '#52446e', '#c9933a'],
      cosas: [['pluma', 9, ['#2a2440', '#0e0a1a', '#6a5a9a']], ['moneda', 4, ['#e8b23a', '#a86a1c', '#fff0a8']], ['hueso', 3, ['#d9d2c0', '#8a8272', '#ffffff']]],
      clima: [{ tipo: 'cae', n: 7, vel: .6, forma: 'hoja', colores: ['40,34,66', '90,76,140'] }] },
    bosque: { suelo: 'musgo', colores: ['#33502e', '#1a2c1a', '#4c7040', '#d9c24a'],
      cosas: [['hongo', 6, ['#c8342c', '#701a1c', '#fff2e0']], ['hoja', 10, ['#8a9a3a', '#4a5a20', '#c8d060']], ['piedra', 4, ['#6a7260', '#383e34', '#96a088']]],
      clima: [{ tipo: 'cae', n: 9, vel: .5, forma: 'hoja', colores: ['150,220,90', '201,180,70', '90,150,60'] }, { tipo: 'flota', n: 7, colores: ['200,255,120', '125,255,90'] }] },
    inframundo: { suelo: 'losas', colores: ['#2c2640', '#120e1e', '#40385a', '#39c8d8'],
      cosas: [['grieta', 6, ['#3fe0e8', '#0a0812', '#c0fbff']], ['hueso', 7, ['#cfd8dc', '#77848c', '#ffffff']], ['runa', 3, ['#3fe0e8']]],
      clima: [{ tipo: 'sube', n: 14, vel: .8, colores: ['160,250,255', '63,224,232', '30,110,130'] }] },
    relojero: { suelo: 'placas', colores: ['#3a4a48', '#1a2424', '#53685f', '#c9933a'],
      cosas: [['engrane', 8, ['#d9a53c', '#8a5a1c', '#ffe6a0']], ['engrane', 4, ['#8a9aa0', '#4a5a60', '#c8d4d8']], ['moneda', 3, ['#d9a53c', '#8a5a1c', '#ffe6a0']]],
      clima: [{ tipo: 'flota', n: 10, colores: ['255,196,84', '242,169,59'] }] },
    bruja: { suelo: 'lodo', colores: ['#3a3a26', '#1c2014', '#525236', '#9be03a'],
      cosas: [['charco', 4, ['#2a3a1e', '#141c10', '#9be03a']], ['nenufar', 7, ['#5a9a3a', '#2c5a24', '#a0d860']], ['hongo', 4, ['#8a4aa0', '#4a2460', '#f0d8ff']]],
      clima: [{ tipo: 'sube', n: 8, vel: .35, colores: ['200,255,110', '120,215,60'] }, { tipo: 'flota', n: 6, colores: ['182,242,58', '230,255,170'] }] },
    hielo: { suelo: 'losas', colores: ['#5a86a8', '#2c4a66', '#86b4d0', '#d8f4ff'],
      cosas: [['grieta', 6, ['#d8f4ff', '#1c344a', '#ffffff']], ['piedra', 8, ['#b0dcf0', '#5a90b4', '#ffffff']]],
      clima: [{ tipo: 'cae', n: 16, vel: .5, colores: ['255,255,255', '200,232,250'] }] },
    bufon: { suelo: 'alfombra', colores: ['#5a1c5a', '#34103a', '#7a2c6a', '#e0b040'],
      cosas: [['petalo', 12, ['#ff5a7a', '#a02848', '#ffc0cc']], ['petalo', 10, ['#e0b040', '#906818', '#fff0a0']], ['estrella', 4, ['#e0b040', '#a87020', '#fff0a0']]],
      clima: [{ tipo: 'cae', n: 10, vel: .5, forma: 'hoja', colores: ['255,90,122', '224,176,64', '150,90,220'] }] },
    espejista: { suelo: 'losas', colores: ['#3a3470', '#1c1840', '#544c94', '#e070ff'],
      cosas: [['grieta', 5, ['#e070ff', '#140e2c', '#ffffff']], ['runa', 3, ['#e070ff']], ['piedra', 6, ['#b8c0e8', '#6a70a8', '#ffffff']]],
      clima: [{ tipo: 'flota', n: 10, colores: ['224,112,255', '200,210,255'] }] },
    titiritero: { suelo: 'tablones', colores: ['#5a2c28', '#2c1414', '#74403a', '#c9933a'],
      cosas: [['moneda', 6, ['#c03030', '#701818', '#ff8a8a']], ['moneda', 5, ['#3a5a9a', '#1c2c56', '#8ab0ff']], ['hueso', 3, ['#c8a070', '#7a5a34', '#f0d0a0']]],
      clima: [{ tipo: 'flota', n: 8, colores: ['255,200,150', '200,140,100'] }] },
    tejedora: { suelo: 'losas', colores: ['#3c2430', '#1c1018', '#56364a', '#ff3a5a'],
      cosas: [['piedra', 7, ['#e0d8dc', '#9a8a94', '#ffffff']], ['hueso', 5, ['#d9d2c0', '#8a8272', '#ffffff']], ['runa', 2, ['#ff3a5a']]],
      clima: [{ tipo: 'flota', n: 9, colores: ['240,232,236', '180,170,176'] }] },
    volcan: { suelo: 'losas', colores: ['#3a2420', '#180c0a', '#52342c', '#ff7a20'],
      cosas: [['grieta', 7, ['#ff8a30', '#140604', '#fff0a0']], ['piedra', 7, ['#4a3430', '#221412', '#6a4a40']]],
      clima: [{ tipo: 'sube', n: 14, vel: .7, colores: ['255,200,90', '255,122,32', '150,50,20'] }] },
    dama: { suelo: 'losas', colores: ['#56646e', '#2a343c', '#74848e', '#bfe0ff'],
      cosas: [['petalo', 12, ['#f0f4f8', '#a8b4c0', '#ffffff']], ['hueso', 4, ['#d9d2c0', '#8a8272', '#ffffff']], ['hoja', 6, ['#8a8a70', '#4a4a38', '#b0b090']]],
      clima: [{ tipo: 'cae', n: 9, vel: .4, forma: 'hoja', colores: ['240,244,248', '190,210,230'] }] },
    topo: { suelo: 'lodo', colores: ['#4a3422', '#241810', '#644a30', '#5ae08a'],
      cosas: [['piedra', 7, ['#7a6a58', '#3c3228', '#a8947c']], ['moneda', 6, ['#5ae08a', '#1c7a44', '#c0ffd8']], ['hongo', 4, ['#c89a4a', '#6a4a1c', '#fff0c0']]],
      clima: [{ tipo: 'cae', n: 8, vel: .7, colores: ['150,116,80', '100,74,48'] }] },
    tahur: { suelo: 'alfombra', colores: ['#1e4a34', '#0e2a1c', '#2c6446', '#d0a840'],
      cosas: [['moneda', 9, ['#e8b23a', '#a86a1c', '#fff0a8']], ['moneda', 6, ['#d03a3a', '#7a1818', '#ff9090']], ['moneda', 4, ['#e8e8f0', '#8a8a9a', '#ffffff']]],
      clima: [{ tipo: 'flota', n: 8, colores: ['255,207,74', '200,160,60'] }] },
    hojalata: { suelo: 'placas', colores: ['#5a5e66', '#2c3036', '#7a808a', '#d0a840'],
      cosas: [['engrane', 6, ['#d9a53c', '#8a5a1c', '#ffe6a0']], ['engrane', 5, ['#a8b0b8', '#5a6068', '#e0e6ea']], ['moneda', 4, ['#c03030', '#701818', '#ff8a8a']]],
      clima: [{ tipo: 'flota', n: 8, colores: ['255,201,74', '255,240,190'] }] },
    tormenta: { suelo: 'losas', colores: ['#3c3c6a', '#1c1c3a', '#56568c', '#d0b050'],
      cosas: [['grieta', 5, ['#c8a8ff', '#12102a', '#ffffff']], ['piedra', 6, ['#7a7aa8', '#3c3c60', '#b0b0d8']], ['runa', 2, ['#b48cff']]],
      clima: [{ tipo: 'cae', n: 20, vel: 1.6, colores: ['150,170,230', '110,130,200'] }] },
    alquimista: { suelo: 'tablones', colores: ['#3c3426', '#1c1810', '#524834', '#8cff4a'],
      cosas: [['charco', 4, ['#2a4a1c', '#142a0c', '#8cff4a']], ['moneda', 5, ['#e8b23a', '#a86a1c', '#fff0a8']], ['hongo', 4, ['#6aa03a', '#345a1c', '#e0ffc0']]],
      clima: [{ tipo: 'sube', n: 10, vel: .4, forma: 'burbuja', colores: ['170,255,110', '110,200,70'] }] },
    enjambre: { suelo: 'arena', colores: ['#b07a20', '#6a4410', '#d8a040', '#ffe080'],
      cosas: [['charco', 4, ['#e0a020', '#a06a10', '#ffe080']], ['piedra', 6, ['#e8c060', '#a07820', '#fff0b0']], ['moneda', 4, ['#ffcf4a', '#b07a10', '#fff6c0']]],
      clima: [{ tipo: 'flota', n: 12, colores: ['255,200,60', '60,40,10'] }] },
    gigante: { suelo: 'musgo', colores: ['#44583a', '#222e1c', '#607850', '#d0c060'],
      cosas: [['piedra', 10, ['#8a8a80', '#44443c', '#b8b8ac']], ['hueso', 5, ['#e0d8c0', '#8a8270', '#ffffff']], ['hoja', 6, ['#7a8a3a', '#3c4a1c', '#b0c060']]],
      clima: [{ tipo: 'cae', n: 7, vel: .5, forma: 'hoja', colores: ['150,170,90', '110,120,60'] }] },
    tramposo: { suelo: 'alfombra', colores: ['#5a1018', '#30080c', '#7a1c24', '#e0b040'],
      cosas: [['moneda', 7, ['#e8b23a', '#a86a1c', '#fff0a8']], ['petalo', 10, ['#ff3a4a', '#8a1420', '#ff9aa0']], ['runa', 3, ['#ff3a4a']]],
      clima: [{ tipo: 'sube', n: 12, vel: .6, colores: ['255,150,90', '255,58,74', '120,20,30'] }] },
    sirena: { suelo: 'arena', colores: ['#2c5a6a', '#16303e', '#40808a', '#8fe6e0'], flota: true,
      cosas: [['concha', 8, ['#e8c8d0', '#9a6a80', '#fff4f6']], ['estrella', 4, ['#e8744a', '#9a3a2c', '#ffb08a']], ['piedra', 5, ['#4a7a82', '#24444c', '#7ab0b4']]],
      clima: [{ tipo: 'sube', n: 14, vel: .6, forma: 'burbuja', colores: ['200,250,255', '120,220,235'] }] }
  };

  const CORTES = { arena: .56, piedra: .6, conde: .5, cuervo: .6, bosque: .56, inframundo: .56, relojero: .52, bruja: .6, sirena: .58, topo: .7, tejedora: .64, enjambre: .6, gigante: .6 };

  lista.forEach(j => {
    j.piezas = j.retrato.replace('arte/', 'arte/piezas/');
    j.cuerpo = j.id === 'capitan' ? null : j.retrato.replace('arte/', 'arte/cuerpos/');      // el Capitán aún no tiene cuerpo completo
    j.arena = ARENAS[j.id] || null;
    if (j.arena && CORTES[j.id]) j.arena.corte = CORTES[j.id];
  });

  const Jefes = { lista, decidir, decidirDespues, dadoPara, niveles, jugada, pasarTurno, poderes, misOpciones, premio, NOMBRE_PIEZA };
  g.Jefes = Jefes;
  if (typeof module !== 'undefined' && module.exports) module.exports = Jefes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
