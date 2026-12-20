/* Jefes de Reyes Tramposos: quiénes son, qué retrato usan, cómo se mueve su retrato y cómo deciden su trampa.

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
     Los otros quince: ya tienen retrato, falta programarles la trampa. */
  const TEMA_BASE = { claro: '#9aa3ad', oscuro: '#2a3348', marco: '#0c0f18', filete: '#c9933a', piezaJugador: '#efe3c8', piezaJefe: '#5a2f44', mesa: '#221c24', acento: '#49d7e6', calido: '#e8a33d' };
  [
    ['hielo', 'Reina de Hielo', 'La que no perdona', 'Congela una zona: la pieza que entra resbala hasta chocar.', 'reina-hielo'],
    ['bufon', 'El Bufón', 'La risa de la corte', 'Una pieza tuya se mueve como otra durante un turno.', 'bufon'],
    ['espejista', 'El Espejista', 'El de las mil caras', 'Crea damas falsas; solo una es real.', 'espejista'],
    ['titiritero', 'El Titiritero', 'El que mueve los hilos', 'Elige qué pieza tuya debes mover.', 'titiritero'],
    ['tejedora', 'La Tejedora', 'La que hila destinos', 'Pone telarañas: la pieza que cae queda atrapada.', 'tejedora'],
    ['volcan', 'Señor del Volcán', 'El titán de obsidiana', 'Una casilla se vuelve lava y se va extendiendo.', 'senor-volcan'],
    ['dama', 'La Dama Blanca', 'La novia del cementerio', 'Sus piezas atraviesan a otras como fantasmas.', 'dama-blanca'],
    ['topo', 'Rey Topo', 'El rey de abajo', 'Sus peones entran por un túnel y salen por otro.', 'rey-topo'],
    ['tahur', 'El Tahúr', 'La mano de hueso', 'Los dados deciden qué pieza puedes mover.', 'tahur'],
    ['hojalata', 'General de Hojalata', 'El juguete roto', 'Empieza con una fila extra de peones mecánicos.', 'general-hojalata'],
    ['tormenta', 'Señor de la Tormenta', 'El dios del trueno', 'Un rayo destruye lo que haya en la casilla marcada.', 'senor-tormenta'],
    ['alquimista', 'El Alquimista', 'El doctor de la peste', 'Funde dos de sus peones en una pieza mayor.', 'alquimista'],
    ['enjambre', 'Reina del Enjambre', 'La madre del panal', 'Sus peones coronan dos filas antes.', 'reina-enjambre'],
    ['gigante', 'El Gigante', 'El cíclope de la cordillera', 'Empuja una fila entera una casilla hacia un lado.', 'gigante'],
    ['tramposo', 'El Gran Tramposo', 'El jefe final', 'Usa las trampas de todos los demás.', 'gran-tramposo']
  ].forEach(([id, nombre, titulo, trampa, archivo]) => lista.push({ id, nombre, titulo, trampa, retrato: 'arte/' + archivo + '.png', pendiente: true, tema: TEMA_BASE }));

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

  /* Cinco niveles. prof = jugadas que calcula por adelantado; ruido = cuánto se equivoca al comparar;
     azar = probabilidad de mover cualquier cosa; extra = turnos de más que tarda en cargar la trampa. */
  const niveles = [
    { nombre: 'Muy fácil', prof: 1, ruido: 220, azar: 0.30, extra: 3 },
    { nombre: 'Fácil', prof: 1, ruido: 110, azar: 0.12, extra: 2 },
    { nombre: 'Normal', prof: 2, ruido: 45, azar: 0.03, extra: 1 },
    { nombre: 'Difícil', prof: 3, ruido: 10, azar: 0, extra: 0 },
    { nombre: 'Complicadísimo', prof: 4, ruido: 0, azar: 0, extra: 0 }
  ];

  /* La jugada normal del jefe según el nivel. vetada = una jugada que no puede repetir (se la deshicieron). */
  function jugada(st, nivel, vetada) {
    const n = niveles[nivel], igual = m => !!vetada && m.from === vetada.from && m.to === vetada.to;
    if (n.azar && Math.random() < n.azar) {
      const ms = M.legales(st).filter(m => !igual(m));
      if (ms.length) return ms[Math.floor(Math.random() * ms.length)];
    }
    const mejor = M.buscar(st, n.prof, n.ruido).move;
    if (!mejor || !igual(mejor)) return mejor;
    let otra = null, puntos = -Infinity;                       // la mejor de las que sí puede jugar
    for (const m of M.legales(st)) {
      if (igual(m)) continue;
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
    sirena: { nombre: 'Canto', texto: 'Jala una pieza suya una casilla hacia ti.', pide: 'Toca una pieza suya' }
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
    sirena: { suelo: 'arena', colores: ['#2c5a6a', '#16303e', '#40808a', '#8fe6e0'], flota: true,
      cosas: [['concha', 8, ['#e8c8d0', '#9a6a80', '#fff4f6']], ['estrella', 4, ['#e8744a', '#9a3a2c', '#ffb08a']], ['piedra', 5, ['#4a7a82', '#24444c', '#7ab0b4']]],
      clima: [{ tipo: 'sube', n: 14, vel: .6, forma: 'burbuja', colores: ['200,250,255', '120,220,235'] }] }
  };

  const CORTES = { arena: .56, piedra: .6, conde: .5, cuervo: .6, bosque: .56, inframundo: .56, relojero: .52, bruja: .6, sirena: .58 };

  lista.forEach(j => {
    j.piezas = j.retrato.replace('arte/', 'arte/piezas/');
    j.cuerpo = j.id === 'capitan' ? null : j.retrato.replace('arte/', 'arte/cuerpos/');      // el Capitán aún no tiene cuerpo completo
    j.arena = ARENAS[j.id] || null;
    if (j.arena && CORTES[j.id]) j.arena.corte = CORTES[j.id];
  });

  const Jefes = { lista, decidir, niveles, jugada, pasarTurno, poderes, misOpciones, premio, NOMBRE_PIEZA };
  g.Jefes = Jefes;
  if (typeof module !== 'undefined' && module.exports) module.exports = Jefes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
