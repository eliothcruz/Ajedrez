/* Motor de ajedrez de Reyes Tramposos.
   Reglas completas (enroque, al paso, coronación a dama) más una regla propia: las piezas "de piedra".
   Una pieza de piedra no se mueve, no ataca y no se puede capturar; solo estorba.
   Tablero: 64 casillas, índice = fila * 8 + columna, con a1 = 0. Blancas: 1..6. Negras: 9..14. */
(function (g) {
  'use strict';
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  /* 7 = obstáculo (raíces, etc.): ocupa la casilla y no es de nadie. Siempre lleva su contador en "stone",
     así que el motor lo trata como una pieza de piedra: no se mueve, no ataca y no se captura. */
  const OBST = 7;
  const VAL = [0, 100, 320, 330, 500, 900, 0, 0];
  const tipo = p => p & 7;
  const color = p => p >> 3;            // 0 = blancas, 1 = negras
  const DN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const DB = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const DR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DK = DB.concat(DR);

  function nuevo() {
    const s = { b: new Int8Array(64), turn: 0, castle: 15, ep: -1, stone: new Int8Array(64) };
    const fila = [R, N, B, Q, K, B, N, R];
    for (let f = 0; f < 8; f++) {
      s.b[f] = fila[f]; s.b[8 + f] = P;
      s.b[48 + f] = 8 | P; s.b[56 + f] = 8 | fila[f];
    }
    return s;
  }

  function desdeFEN(fen) {
    const [pos, turno, enr, ep] = fen.split(' ');
    const s = { b: new Int8Array(64), turn: turno === 'b' ? 1 : 0, castle: 0, ep: -1, stone: new Int8Array(64) };
    const mapa = { p: P, n: N, b: B, r: R, q: Q, k: K };
    let r = 7, f = 0;
    for (const ch of pos) {
      if (ch === '/') { r--; f = 0; }
      else if (ch >= '1' && ch <= '8') f += +ch;
      else { s.b[r * 8 + f] = (ch === ch.toLowerCase() ? 8 : 0) | mapa[ch.toLowerCase()]; f++; }
    }
    if (enr.includes('K')) s.castle |= 1;
    if (enr.includes('Q')) s.castle |= 2;
    if (enr.includes('k')) s.castle |= 4;
    if (enr.includes('q')) s.castle |= 8;
    if (ep && ep !== '-') s.ep = (ep.charCodeAt(0) - 97) + (+ep[1] - 1) * 8;
    return s;
  }

  function clonar(s) {
    return { b: s.b.slice(), turn: s.turn, castle: s.castle, ep: s.ep, stone: s.stone.slice() };
  }

  function rey(s, c) {
    const k = (c << 3) | K;
    for (let i = 0; i < 64; i++) if (s.b[i] === k) return i;
    return -1;
  }

  /* ¿La casilla sq está atacada por el color "por"? Las piezas de piedra no atacan. */
  function atacada(s, sq, por) {
    if (sq < 0) return false;
    const b = s.b, st = s.stone, f = sq & 7, r = sq >> 3, base = por << 3;
    const pr = por === 0 ? r - 1 : r + 1;
    if (pr >= 0 && pr < 8) {
      if (f > 0 && b[pr * 8 + f - 1] === (base | P) && !st[pr * 8 + f - 1]) return true;
      if (f < 7 && b[pr * 8 + f + 1] === (base | P) && !st[pr * 8 + f + 1]) return true;
    }
    for (let i = 0; i < 8; i++) {
      const nf = f + DN[i][0], nr = r + DN[i][1];
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
        const q = nr * 8 + nf;
        if (b[q] === (base | N) && !st[q]) return true;
      }
    }
    for (let i = 0; i < 8; i++) {
      const nf = f + DK[i][0], nr = r + DK[i][1];
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && b[nr * 8 + nf] === (base | K)) return true;
    }
    for (let i = 0; i < 4; i++) {
      let nf = f + DB[i][0], nr = r + DB[i][1];
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
        const q = nr * 8 + nf, p = b[q];
        if (p) { if (!st[q] && (p === (base | B) || p === (base | Q))) return true; break; }
        nf += DB[i][0]; nr += DB[i][1];
      }
    }
    for (let i = 0; i < 4; i++) {
      let nf = f + DR[i][0], nr = r + DR[i][1];
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
        const q = nr * 8 + nf, p = b[q];
        if (p) { if (!st[q] && (p === (base | R) || p === (base | Q))) return true; break; }
        nf += DR[i][0]; nr += DR[i][1];
      }
    }
    return false;
  }

  /* Jugadas sin comprobar si dejan al propio rey en jaque. flag: 1 al paso, 2 enroque corto, 3 largo, 4 peón doble. */
  function pseudo(s, soloCapturas) {
    const b = s.b, st = s.stone, c = s.turn, ms = [];
    const add = (from, to, piece, cap, promo, flag) => ms.push({ from, to, piece, cap, promo, flag });
    const ajena = (q) => { const x = b[q]; return x && color(x) !== c && !st[q] && tipo(x) !== K; };
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p || color(p) !== c || st[sq]) continue;
      const t = tipo(p), f = sq & 7, r = sq >> 3;
      if (t === P) {
        const d = c === 0 ? 1 : -1, ini = c === 0 ? 1 : 6, fin = c === 0 ? 7 : 0, nr = r + d;
        if (nr < 0 || nr > 7) continue;
        if (!soloCapturas && !b[nr * 8 + f]) {
          add(sq, nr * 8 + f, p, 0, nr === fin ? Q : 0, 0);
          if (r === ini && !b[(r + 2 * d) * 8 + f]) add(sq, (r + 2 * d) * 8 + f, p, 0, 0, 4);
        }
        for (let df = -1; df <= 1; df += 2) {
          const nf = f + df;
          if (nf < 0 || nf > 7) continue;
          const q = nr * 8 + nf;
          if (ajena(q)) add(sq, q, p, b[q], nr === fin ? Q : 0, 0);
          else if (q === s.ep && !b[q]) {
            const cq = r * 8 + nf;
            if (b[cq] === (((1 - c) << 3) | P) && !st[cq]) add(sq, q, p, b[cq], 0, 1);
          }
        }
      } else if (t === N || t === K) {
        const D = t === N ? DN : DK;
        for (let i = 0; i < 8; i++) {
          const nf = f + D[i][0], nr = r + D[i][1];
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          const q = nr * 8 + nf;
          if (!b[q]) { if (!soloCapturas) add(sq, q, p, 0, 0, 0); }
          else if (ajena(q)) add(sq, q, p, b[q], 0, 0);
        }
        if (t === K && !soloCapturas) {
          const r0 = c === 0 ? 0 : 56, kk = c === 0 ? 1 : 4, kq = c === 0 ? 2 : 8, riv = 1 - c, torre = (c << 3) | R;
          if (sq === r0 + 4) {
            if ((s.castle & kk) && !b[r0 + 5] && !b[r0 + 6] && b[r0 + 7] === torre && !st[r0 + 7] &&
                !atacada(s, r0 + 4, riv) && !atacada(s, r0 + 5, riv) && !atacada(s, r0 + 6, riv)) add(sq, r0 + 6, p, 0, 0, 2);
            if ((s.castle & kq) && !b[r0 + 1] && !b[r0 + 2] && !b[r0 + 3] && b[r0] === torre && !st[r0] &&
                !atacada(s, r0 + 4, riv) && !atacada(s, r0 + 3, riv) && !atacada(s, r0 + 2, riv)) add(sq, r0 + 2, p, 0, 0, 3);
          }
        }
      } else {
        const dirs = t === B ? DB : t === R ? DR : DK;
        for (let i = 0; i < dirs.length; i++) {
          let nf = f + dirs[i][0], nr = r + dirs[i][1];
          while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
            const q = nr * 8 + nf;
            if (!b[q]) { if (!soloCapturas) add(sq, q, p, 0, 0, 0); }
            else { if (ajena(q)) add(sq, q, p, b[q], 0, 0); break; }
            nf += dirs[i][0]; nr += dirs[i][1];
          }
        }
      }
    }
    return ms;
  }

  /* Devuelve un estado nuevo. La lista de piedras se comparte: las jugadas nunca la cambian. */
  function mover(s, m) {
    const b = s.b.slice(), c = s.turn;
    let castle = s.castle, ep = -1;
    b[m.from] = 0;
    b[m.to] = m.promo ? ((c << 3) | m.promo) : m.piece;
    if (m.flag === 1) b[(m.from >> 3) * 8 + (m.to & 7)] = 0;
    else if (m.flag === 2) { const r0 = c === 0 ? 0 : 56; b[r0 + 7] = 0; b[r0 + 5] = (c << 3) | R; }
    else if (m.flag === 3) { const r0 = c === 0 ? 0 : 56; b[r0] = 0; b[r0 + 3] = (c << 3) | R; }
    else if (m.flag === 4) ep = (m.from + m.to) >> 1;
    if (tipo(m.piece) === K) castle &= c === 0 ? ~3 : ~12;
    if (m.from === 0 || m.to === 0) castle &= ~2;
    if (m.from === 7 || m.to === 7) castle &= ~1;
    if (m.from === 56 || m.to === 56) castle &= ~8;
    if (m.from === 63 || m.to === 63) castle &= ~4;
    return { b, turn: 1 - c, castle, ep, stone: s.stone };
  }

  function legales(s) {
    const out = [], c = s.turn;
    for (const m of pseudo(s, false)) {
      const n = mover(s, m);
      if (!atacada(n, rey(n, c), 1 - c)) out.push(m);
    }
    return out;
  }

  function enJaque(s) { return atacada(s, rey(s, s.turn), 1 - s.turn); }

  /* Valoración sencilla: material y posición. Positiva si va mejor quien tiene el turno. */
  function evaluar(s) {
    const b = s.b;
    let v = 0;
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p || p === OBST) continue;
      const t = tipo(p), c = color(p), f = sq & 7, r = c === 0 ? (sq >> 3) : 7 - (sq >> 3);
      const cen = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5));
      let x = VAL[t];
      if (t === P) x += r * 6 + (f >= 2 && f <= 5 ? r * 3 : 0);
      else if (t === N) x += cen * 12;
      else if (t === B) x += cen * 6;
      else if (t === Q) x += cen * 2;
      else if (t === R) x += r === 6 ? 15 : 0;
      else x += r === 0 ? ((f <= 2 || f >= 6) ? 25 : 0) : -12 * r;
      v += c === 0 ? x : -x;
    }
    return s.turn === 0 ? v : -v;
  }

  const orden = m => (m.cap ? VAL[tipo(m.cap)] * 10 - VAL[tipo(m.piece)] + 1000 : 0) + (m.promo ? 800 : 0);
  const ordenar = ms => ms.sort((a, b) => orden(b) - orden(a));

  function calma(s, alpha, beta, d) {
    const base = evaluar(s);
    if (d === 0) return base;
    if (base >= beta) return beta;
    if (base > alpha) alpha = base;
    const c = s.turn;
    for (const m of ordenar(pseudo(s, true))) {
      const n = mover(s, m);
      if (atacada(n, rey(n, c), 1 - c)) continue;
      const v = -calma(n, -beta, -alpha, d - 1);
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  function negamax(s, d, alpha, beta, ply) {
    if (d === 0) return calma(s, alpha, beta, 4);
    const c = s.turn;
    let hay = false;
    for (const m of ordenar(pseudo(s, false))) {
      const n = mover(s, m);
      if (atacada(n, rey(n, c), 1 - c)) continue;
      hay = true;
      const v = -negamax(n, d - 1, -beta, -alpha, ply + 1);
      if (v > alpha) { alpha = v; if (alpha >= beta) break; }
    }
    if (!hay) return enJaque(s) ? -100000 + ply : 0;
    return alpha;
  }

  /* Mejor jugada para quien tiene el turno. score: positivo = le va bien. move: null si no hay jugadas.
     ruido: cuánto se puede equivocar al comparar jugadas (en centésimas de peón). Con 8 casi no se nota;
     con 200 regala piezas a menudo. Así se hacen los niveles fáciles. */
  function buscar(s, d, ruido) {
    if (ruido === undefined) ruido = 8;
    const ms = ordenar(legales(s));
    if (!ms.length) return { move: null, score: enJaque(s) ? -100000 : 0 };
    let mejor = ms[0], mv = -Infinity, alpha = -Infinity, criterio = -Infinity;
    for (const m of ms) {
      const v = -negamax(mover(s, m), d - 1, -Infinity, -alpha + ruido + 4, 1);
      const c = v + Math.random() * ruido;
      if (c > criterio) { criterio = c; mejor = m; }
      if (v > mv) mv = v;
      if (v > alpha) alpha = v;
    }
    return { move: mejor, score: mv };
  }

  function perft(s, d) {
    if (d === 0) return 1;
    let n = 0;
    for (const m of legales(s)) n += perft(mover(s, m), d - 1);
    return n;
  }

  const Motor = { P, N, B, R, Q, K, OBST, VAL, tipo, color, nuevo, desdeFEN, clonar, rey, atacada, legales, mover, enJaque, evaluar, buscar, perft };
  g.Motor = Motor;
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
