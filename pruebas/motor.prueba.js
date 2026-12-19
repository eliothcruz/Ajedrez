/* Pruebas del motor. Correr con:  node pruebas/motor.prueba.js
   "perft" cuenta todas las partidas posibles a cierta profundidad; los números correctos son conocidos. */
const M = require('../js/motor.js');
let fallos = 0;
function igual(nombre, obtenido, esperado) {
  const ok = obtenido === esperado;
  if (!ok) fallos++;
  console.log((ok ? 'OK  ' : 'MAL ') + nombre + ' -> ' + obtenido + (ok ? '' : ' (esperaba ' + esperado + ')'));
}

const ini = M.nuevo();
igual('inicio, profundidad 1', M.perft(ini, 1), 20);
igual('inicio, profundidad 2', M.perft(ini, 2), 400);
igual('inicio, profundidad 3', M.perft(ini, 3), 8902);
igual('inicio, profundidad 4', M.perft(ini, 4), 197281);

const kiwi = M.desdeFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -');
igual('enroques y clavadas, prof. 1', M.perft(kiwi, 1), 48);
igual('enroques y clavadas, prof. 2', M.perft(kiwi, 2), 2039);
igual('enroques y clavadas, prof. 3', M.perft(kiwi, 3), 97862);

const fin = M.desdeFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -');
igual('final con al paso, prof. 1', M.perft(fin, 1), 14);
igual('final con al paso, prof. 2', M.perft(fin, 2), 191);
igual('final con al paso, prof. 3', M.perft(fin, 3), 2812);
igual('final con al paso, prof. 4', M.perft(fin, 4), 43238);

/* Mate en una: la dama blanca da mate en h7 o similar. */
const mate1 = M.desdeFEN('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - -');
const r = M.buscar(mate1, 2);
igual('encuentra mate en una (Td8)', r.move.to, 59);
igual('y lo valora como mate', r.score > 90000, true);

/* Piedra: una pieza de piedra no se mueve, no ataca y no se captura. */
const p = M.desdeFEN('4k3/8/8/8/4r3/8/8/4K3 w - -');
igual('la torre da jaque', M.enJaque(p), true);
p.stone[28] = 3;
igual('de piedra ya no da jaque', M.enJaque(p), false);
const negras = M.clonar(p); negras.turn = 1;
igual('la torre de piedra no se mueve', M.legales(negras).filter(m => m.from === 28).length, 0);
const q = M.desdeFEN('4k3/8/8/8/4r3/8/8/4RK2 w - -');
q.stone[28] = 3;
igual('y no se puede capturar', M.legales(q).filter(m => m.to === 28).length, 0);

/* Ahogado y mate. */
const ahogado = M.desdeFEN('7k/5Q2/6K1/8/8/8/8/8 b - -');
igual('ahogado: sin jugadas', M.legales(ahogado).length, 0);
igual('ahogado: sin jaque', M.enJaque(ahogado), false);
const mate = M.desdeFEN('7k/6Q1/6K1/8/8/8/8/8 b - -');
igual('mate: sin jugadas', M.legales(mate).length, 0);
igual('mate: con jaque', M.enJaque(mate), true);

const t0 = Date.now();
const b3 = M.buscar(M.nuevo(), 3);
console.log('Búsqueda a profundidad 3 desde el inicio: ' + (Date.now() - t0) + ' ms, jugada ' + b3.move.from + '->' + b3.move.to);

console.log('\nFALLOS: ' + fallos);
process.exit(fallos ? 1 : 0);
