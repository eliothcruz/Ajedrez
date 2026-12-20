/* Pruebas de las trampas. Correr con:  node pruebas/jefes.prueba.js */
const fs = require('fs'), path = require('path');
const M = require('../js/motor.js');
const J = require('../js/jefes.js');
let fallos = 0;
function igual(nombre, obtenido, esperado) {
  const ok = obtenido === esperado;
  if (!ok) fallos++;
  console.log((ok ? 'OK  ' : 'MAL ') + nombre + ' -> ' + obtenido + (ok ? '' : ' (esperaba ' + esperado + ')'));
}
const jefe = id => J.lista.find(j => j.id === id);
const negras = fen => M.desdeFEN(fen);
const reyASalvo = s => !M.atacada(s, M.rey(s, 0), 1);
const inicioNegras = () => { const s = M.nuevo(); s.turn = 1; return s; };

/* ---- Capitán ---- */
let st = inicioNegras();
let ops = jefe('capitan').opciones(st);
igual('capitán: 8 opciones al inicio', ops.length, 8);
st = negras('4k3/8/8/8/8/8/4p3/3K4 b - -');
igual('capitán: descarta el cambio que daría jaque', jefe('capitan').opciones(st).length, 0);
st = negras('4k3/8/8/7p/8/2p5/8/4Q1K1 b - -');
let op = J.decidir(jefe('capitan'), st, 0);
igual('capitán: cambia el peón que ataca a la dama (c3)', op && op.sq, 18);

/* ---- Diablo de Arena ---- */
st = negras('4k3/8/8/8/8/8/2q5/R3K3 b - -');
op = J.decidir(jefe('arena'), st, 0, {});
igual('arena: la usa cuando va a capturar', op && op.tipo, 'arena');
igual('arena: tapa el lado donde ataca (izq)', op && op.zona, 'izq');
igual('arena: no cambia el tablero', op && op.estado === st, true);
igual('arena: no la repite si ya hay tormenta', J.decidir(jefe('arena'), st, 0, { niebla: { zona: 'izq', turnos: 2 } }), null);
igual('arena: tranquila y recién cargada, espera', J.decidir(jefe('arena'), inicioNegras(), 0, {}), null);

/* ---- Rey de Piedra ---- */
st = negras('4k3/8/8/8/8/8/8/4RK2 b - -');
op = J.decidir(jefe('piedra'), st, 0);
igual('piedra: petrifica la torre que da jaque', op && op.sq, 4);
igual('piedra: sabe que quitó el jaque', op && op.quitaJaque, true);
igual('piedra: no la malgasta en el inicio', J.decidir(jefe('piedra'), inicioNegras(), 0), null);
igual('piedra: tras esperar 4 turnos la usa igual', J.decidir(jefe('piedra'), inicioNegras(), 4) !== null, true);

/* ---- El Conde ---- */
ops = jefe('conde').opciones(inicioNegras());
igual('conde: al inicio puede morder 6 peones (los de d2 y f2 darían jaque)', ops.length, 6);
igual('conde: el peón mordido es suyo', ops.every(o => o.estado.b[o.sq] === 9), true);
igual('conde: nunca deja a tu rey en jaque', ops.every(o => reyASalvo(o.estado)), true);
st = negras('4k3/8/8/8/8/8/3P4/4K3 b - -');           // peón en d2: convertido daría jaque al rey en e1
igual('conde: descarta el mordisco que daría jaque', jefe('conde').opciones(st).length, 0);

/* ---- Rey Cuervo ---- */
st = negras('4k3/8/8/8/8/8/3q4/R3K3 b - -');
ops = jefe('cuervo').opciones(st);
igual('cuervo: ningún extra captura ni da jaque', ops.every(o => !o.mov.cap && reyASalvo(o.estado)), true);
st = negras('4k2r/8/8/8/8/Q7/8/6K1 b - -');
igual('cuervo: usa el doble cuando gana algo', J.decidir(jefe('cuervo'), st, 0) !== null, true);

/* ---- Rey del Bosque ---- */
ops = jefe('bosque').opciones(inicioNegras());
igual('bosque: 32 lugares posibles al inicio', ops.length, 32);
igual('bosque: hasta 3 casillas seguidas', ops.every(o => o.casillas.length >= 1 && o.casillas.length <= 3), true);
igual('bosque: las raíces duran 4 turnos', ops.every(o => o.casillas.every(c => o.estado.b[c] === M.OBST && o.estado.stone[c] === 4)), true);
st = M.nuevo(); st.b[20] = M.OBST; st.stone[20] = 4;       // raíz en e3
igual('raíces: el peón de e2 no puede avanzar', M.legales(st).filter(m => m.from === 12).length, 0);
igual('raíces: nada puede capturarlas', M.legales(st).filter(m => m.to === 20).length, 0);
igual('raíces: no cuentan como material', M.evaluar(st), M.evaluar(M.nuevo()));
st = negras('4k3/8/8/8/4R3/8/8/4K3 b - -');           // torre da jaque por la columna e
igual('bosque: puede tapar un jaque con raíces', jefe('bosque').opciones(st).some(o => !M.enJaque(o.estado)), true);
igual('bosque: con paciencia agotada siempre elige algo', J.decidir(jefe('bosque'), st, 3) !== null, true);

/* ---- Rey del Inframundo ---- */
igual('inframundo: sin piezas caídas no hay nada que revivir', jefe('inframundo').opciones(inicioNegras(), { caidas: [] }).length, 0);
st = negras('4k3/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQ -');
ops = jefe('inframundo').opciones(st, { caidas: [M.Q, M.P, M.R] });
igual('inframundo: revive dama o torre antes que peones', ops.every(o => o.pieza === M.Q || o.pieza === M.R), true);
igual('inframundo: en su última fila, en casilla vacía', ops.every(o => (o.sq >> 3) === 7 && !st.b[o.sq]), true);
op = J.decidir(jefe('inframundo'), st, 0, { caidas: [M.Q, M.P, M.R] });
igual('inframundo: elige la dama', op && op.pieza, M.Q);
ops = jefe('inframundo').opciones(negras('4k3/8/8/8/8/8/8/4K3 b - -'), { caidas: [M.P] });
igual('inframundo: si solo cayeron peones, revive uno en su fila', ops.length > 0 && ops.every(o => (o.sq >> 3) === 6), true);

/* ---- El Relojero ---- */
let antes = M.desdeFEN('4k3/8/8/3q4/8/8/8/3RK3 w - -');                 // tu torre puede capturar la dama
let mov = M.legales(antes).find(m => m.from === 3 && m.to === 35);
st = M.mover(antes, mov);
op = J.decidir(jefe('relojero'), st, 0, { antes: { st: antes, m: mov } });
igual('relojero: deshace la jugada que le comió la dama', op && op.tipo, 'relojero');
igual('relojero: te devuelve el turno con el tablero de antes', op && op.estado === antes && op.devuelveTurno, true);
igual('relojero: y prohíbe repetir esa jugada', op && op.vetada === mov, true);
antes = M.nuevo(); mov = M.legales(antes).find(m => m.from === 12 && m.to === 28);
igual('relojero: no malgasta el reloj con una jugada normal', J.decidir(jefe('relojero'), M.mover(antes, mov), 0, { antes: { st: antes, m: mov } }), null);
igual('relojero: sin jugada previa no hace nada', J.decidir(jefe('relojero'), inicioNegras(), 0, {}), null);

/* ---- Bruja del Pantano ---- */
ops = jefe('bruja').opciones(inicioNegras());
igual('bruja: nunca mueve al rey ni deja jaque', ops.every(o => M.tipo(o.estado.b[4]) === M.K && reyASalvo(o.estado)), true);
igual('bruja: no cambia dos piezas iguales', ops.every(o => inicioNegras().b[o.a] !== inicioNegras().b[o.b]), true);
igual('bruja: no deja peones en la primera ni en la última fila', ops.every(o => o.estado.b.every((p, sq) => p !== M.P || ((sq >> 3) > 0 && (sq >> 3) < 7))), true);
st = negras('4k3/6b1/8/8/3P4/8/3Q4/4K3 b - -');        // su alfil apunta a d4: si ahí cae tu dama, se la come
op = J.decidir(jefe('bruja'), st, 0);
igual('bruja: pone tu dama donde su alfil la alcanza', op !== null && op.estado.b[27] === M.Q, true);

/* ---- La Sirena ---- */
ops = jefe('sirena').opciones(inicioNegras());
igual('sirena: al inicio solo puede jalar tus 8 peones', ops.length, 8);
igual('sirena: la pieza avanza una casilla', ops.every(o => o.a === o.de + 8 && o.estado.b[o.a] === M.P && !o.estado.b[o.de]), true);
st = negras('4k3/8/8/3b4/8/8/1N6/6K1 b - -');           // caballo en b2: jalado a b3 queda atacado por el alfil
op = J.decidir(jefe('sirena'), st, 0);
igual('sirena: jala el caballo para comérselo', op && op.de, 9);
st = negras('4k3/3P4/8/8/8/8/8/4K3 b - -');
igual('sirena: no corona peones con su canto', jefe('sirena').opciones(st).length, 0);

/* ---- Los poderes robados: la misma trampa, de tu lado ---- */
const blancas = () => M.nuevo();
const reyNegroASalvo = s => !M.atacada(s, M.rey(s, 1), 0);
for (const id of ['capitan', 'piedra', 'conde', 'bosque', 'bruja', 'sirena']) {
  const o = J.misOpciones(id, blancas(), {});
  igual('poder ' + id + ': hay opciones al inicio y sigue siendo tu turno', o.length > 0 && o.every(x => x.estado.turn === 0 && x.mio), true);
  igual('poder ' + id + ': nunca deja al rey rival en jaque ni lo toca', o.every(x => reyNegroASalvo(x.estado) && x.estado.b[60] === 14), true);
}
ops = J.misOpciones('capitan', blancas(), {});
igual('poder capitán: tu peón se vuelve alfil tuyo', ops.every(o => o.estado.b[o.sq] === M.B && o.toca.length === 1), true);
ops = J.misOpciones('piedra', blancas(), {});
igual('poder piedra: 15 piezas suyas posibles, 3 turnos', ops.length === 15 && ops.every(o => o.estado.stone[o.sq] === 3 && M.color(o.estado.b[o.sq]) === 1), true);
ops = J.misOpciones('conde', blancas(), {});
igual('poder conde: su peón pasa a ser tuyo', ops.every(o => o.estado.b[o.sq] === M.P), true);
igual('poder conde: descarta los que darían jaque (d7 y f7)', ops.length, 6);
ops = J.misOpciones('sirena', blancas(), {});
igual('poder sirena: jala hacia ti (una fila menos)', ops.every(o => o.a === o.de - 8 && !o.estado.b[o.de]), true);
ops = J.misOpciones('bruja', blancas(), {});
igual('poder bruja: pide tocar dos piezas, en cualquier orden', ops.every(o => o.toca.length === 2) && ops.some(o => o.toca[0] === 57 && o.toca[1] === 59) && ops.some(o => o.toca[0] === 59 && o.toca[1] === 57), true);
igual('poder inframundo: sin piezas tuyas caídas no hay nada', J.misOpciones('inframundo', blancas(), { caidasMias: [] }).length, 0);
st = M.desdeFEN('4k3/8/8/8/8/8/8/4K3 w - -');
ops = J.misOpciones('inframundo', st, { caidasMias: [M.P, M.R, M.N] });
igual('poder inframundo: revive la mejor (torre) en tu primera fila', ops.length === 7 && ops.every(o => o.pieza === M.R && (o.sq >> 3) === 0), true);
igual('poderes directos no piden objetivo', ['arena', 'cuervo', 'relojero'].every(id => J.poderes[id].directo && J.misOpciones(id, blancas(), {}).length === 0), true);

/* Piedra por bando: a cada quien le baja el contador cuando mueve él. */
st = M.nuevo(); st.stone[12] = 3; st.stone[52] = 3; st.b[20] = M.OBST; st.stone[20] = 2;
let t1 = J.pasarTurno(st, 0);
igual('pasar turno: tras mover tú baja tu piedra y las raíces, no la suya', '' + t1.stone[12] + t1.stone[52] + t1.stone[20], '231');
t1 = J.pasarTurno(J.pasarTurno(t1, 1), 0);
igual('pasar turno: la raíz se seca al llegar a cero', t1.b[20] === 0 && t1.stone[52] === 2 && t1.stone[12] === 1, true);

/* Jugada prohibida: el jefe elige otra. */
st = negras('4k3/8/8/8/8/8/3q4/R3K3 b - -');
const mejorJ = J.jugada(st, 3);
const otraJ = J.jugada(st, 3, mejorJ);
igual('jefe con jugada vetada elige otra distinta', otraJ !== null && !(otraJ.from === mejorJ.from && otraJ.to === mejorJ.to), true);

igual('premios: Muy fácil no da nada', JSON.stringify(J.premio(0)), '{"piezas":false,"poder":false,"rapido":false}');
igual('premios: Fácil da piezas; Normal, además el poder', J.premio(1).piezas && !J.premio(1).poder && J.premio(2).poder && !J.premio(2).rapido && J.premio(3).rapido, true);

/* ---- Datos de los jefes ---- */
igual('todos tienen hoja de piezas', J.lista.every(j => fs.existsSync(path.join(__dirname, '..', j.piezas))), true);
igual('los 10 jugables tienen poder robable', J.lista.filter(j => !j.pendiente).every(j => J.poderes[j.id]), true);
const jugables = J.lista.filter(j => !j.pendiente);
igual('hay 25 jefes en total', J.lista.length, 25);
igual('10 se pueden jugar', jugables.length, 10);
igual('todos los retratos existen', J.lista.every(j => fs.existsSync(path.join(__dirname, '..', j.retrato))), true);
igual('todo jugable tiene ambiente y frases', jugables.every(j => j.ambiente && j.ambiente.ondas.length && j.frases.entra && j.fraseTrampa), true);

/* ---- Partidas cortas de máquina contra cada jefe: nada debe romperse ---- */
for (const j of jugables) {
  let s = M.nuevo(), carga = 0, espera = 0, trampas = 0, error = '', niebla = null, antesJ = null, vetada = null;
  const caidas = [];
  const descontar = x => J.pasarTurno(x, 0);
  try {
    for (let i = 0; i < 45; i++) {
      let ms = M.legales(s);
      if (vetada) ms = ms.filter(m => !(m.from === vetada.from && m.to === vetada.to));
      if (!ms.length) break;
      const r = M.buscar(s, 2);
      let m = r.move;
      if (vetada && m.from === vetada.from && m.to === vetada.to) m = ms[0];
      vetada = null;
      antesJ = { st: s, m };
      if (m.cap) caidas.push(M.tipo(m.cap));
      s = descontar(M.mover(s, m));
      if (niebla && --niebla.turnos <= 0) niebla = null;
      if (!M.legales(s).length) break;
      carga = Math.min(carga + 1, j.recarga);
      if (carga >= j.recarga) {
        const o = J.decidir(j, s, espera, { caidas, antes: antesJ, niebla });
        if (o) {
          trampas++; carga = 0; espera = 0;
          if (o.tipo === 'arena') niebla = { zona: o.zona, turnos: o.turnos };
          if (o.tipo === 'inframundo') caidas.splice(caidas.indexOf(o.pieza), 1);
          s = o.estado;
          if (o.devuelveTurno) { if (antesJ.m.cap) caidas.pop(); vetada = o.vetada; continue; }
        } else espera++;
      }
      const mv = J.jugada(s, 2);
      if (!mv) break;
      s = M.mover(s, mv);
      if (M.rey(s, 0) < 0 || M.rey(s, 1) < 0) throw new Error('desapareció un rey');
      if (M.atacada(s, M.rey(s, 1), 0)) throw new Error('el jefe dejó a su rey en jaque');
      if (s.b.some((p, q) => p === M.OBST && !s.stone[q])) throw new Error('quedó una raíz sin contador');
    }
  } catch (e) { error = e.message; }
  igual('partida de prueba contra ' + j.nombre + ' (trampas: ' + trampas + ')', error, '');
}

console.log('\nFALLOS: ' + fallos);
process.exit(fallos ? 1 : 0);
