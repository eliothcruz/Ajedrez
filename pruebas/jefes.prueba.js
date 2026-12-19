/* Pruebas de las trampas. Correr con:  node pruebas/jefes.prueba.js */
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

/* Capitán: en el inicio tiene 8 peones, 8 opciones; ninguna deja al rey blanco en jaque. */
let st = M.nuevo(); st.turn = 1;
let ops = jefe('capitan').opciones(st);
igual('capitán: 8 opciones al inicio', ops.length, 8);
igual('capitán: ninguna da jaque', ops.every(o => !M.atacada(o.estado, M.rey(o.estado, 0), 1)), true);
/* Un peón en e2... el alfil ahí daría jaque al rey en d1/f1: opción descartada. */
st = negras('4k3/8/8/8/8/8/4p3/3K4 b - -');
igual('capitán: descarta el cambio que daría jaque', jefe('capitan').opciones(st).length, 0);
/* Elige el peón cuyo alfil gana material: peón en c3, dama blanca en e1 en la diagonal... alfil en c3 ataca e1. */
st = negras('4k3/8/8/7p/8/2p5/8/4Q1K1 b - -');
let op = J.decidir(jefe('capitan'), st, 0);
igual('capitán: cambia el peón que ataca a la dama (c3)', op && op.sq, 18);

/* Piedra: nunca al rey; si lo tienen en jaque, petrifica a quien da jaque. */
st = negras('4k3/8/8/8/8/8/8/4RK2 b - -');
ops = jefe('piedra').opciones(st);
igual('piedra: no ofrece al rey', ops.some(o => o.sq === M.rey(st, 0)), false);
op = J.decidir(jefe('piedra'), st, 0);
igual('piedra: petrifica la torre que da jaque', op && op.sq, 4);
igual('piedra: sabe que quitó el jaque', op && op.quitaJaque, true);
igual('piedra: dura 3 turnos', op && op.estado.stone[4], 3);
/* Posición tranquila y recién cargada: no malgasta la trampa. */
st = M.nuevo(); st.turn = 1;
op = J.decidir(jefe('piedra'), st, 0);
igual('piedra: no la malgasta en el inicio', op, null);
op = J.decidir(jefe('piedra'), st, 4);
igual('piedra: tras esperar 4 turnos la usa igual', op !== null, true);

/* Cuervo: el movimiento extra no captura ni da jaque, y sigue siendo turno de las negras. */
st = negras('4k3/8/8/8/8/8/3q4/R3K3 b - -');
ops = jefe('cuervo').opciones(st);
igual('cuervo: ningún extra captura', ops.every(o => !o.mov.cap), true);
igual('cuervo: ningún extra da jaque', ops.every(o => !M.atacada(o.estado, M.rey(o.estado, 0), 1)), true);
igual('cuervo: sigue siendo su turno', ops.every(o => o.estado.turn === 1), true);
/* Doble jugada que gana: la torre baja a la fila 3 y después captura la dama. */
st = negras('4k2r/8/8/8/8/Q7/8/6K1 b - -');
op = J.decidir(jefe('cuervo'), st, 0);
igual('cuervo: usa el doble cuando gana algo', op !== null, true);
st = M.nuevo(); st.turn = 1;
op = J.decidir(jefe('cuervo'), st, 0);
console.log('     (cuervo en el inicio, recién cargado: ' + (op ? 'la usa, ganancia ' + op.ganancia : 'se la guarda') + ')');

/* El retrato de cada jefe, si lo tiene, existe en la carpeta arte/. */
const fs = require('fs'), path = require('path');
for (const j of J.lista) {
  if (!j.retrato) { console.log('     (' + j.nombre + ': sin retrato todavía, aparece bloqueado)'); continue; }
  igual('retrato de ' + j.nombre + ' existe', fs.existsSync(path.join(__dirname, '..', j.retrato)), true);
}

/* Partida corta de máquina contra jefe: no debe romperse nada. */
for (const j of J.lista) {
  let s = M.nuevo(), carga = 0, espera = 0, trampas = 0, error = '';
  try {
    for (let i = 0; i < 40; i++) {
      let r = M.buscar(s, 2);
      if (!r.move) break;
      s = M.mover(s, r.move);
      s = { b: s.b, turn: s.turn, castle: s.castle, ep: s.ep, stone: s.stone.map(v => (v > 0 ? v - 1 : 0)) };
      if (!M.legales(s).length) break;
      carga = Math.min(carga + 1, j.recarga);
      if (carga >= j.recarga) {
        const o = J.decidir(j, s, espera);
        if (o) { s = o.estado; carga = 0; espera = 0; trampas++; } else espera++;
      }
      r = M.buscar(s, 2);
      if (!r.move) break;
      s = M.mover(s, r.move);
      if (M.rey(s, 0) < 0 || M.rey(s, 1) < 0) throw new Error('desapareció un rey');
      if (M.atacada(s, M.rey(s, 1), 0)) throw new Error('el jefe dejó a su rey en jaque');
    }
  } catch (e) { error = e.message; }
  igual('partida de prueba contra ' + j.nombre + ' (trampas usadas: ' + trampas + ')', error, '');
}

console.log('\nFALLOS: ' + fallos);
process.exit(fallos ? 1 : 0);
