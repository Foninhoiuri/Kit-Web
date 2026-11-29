// Rode: node componentes/kit/formato.teste.ts (Node 22.18+ executa TypeScript direto)
import assert from 'node:assert/strict';
import { centavosParaTexto, dataPorExtenso, digitosParaCentavos, gradeDoMes, limitar, simboloMoeda, somarDias } from './formato.ts';

assert.equal(digitosParaCentavos('1'), 1);
assert.equal(digitosParaCentavos('R$ 1.234,56'), 123456);
assert.equal(digitosParaCentavos('0,0'), null);
assert.equal(digitosParaCentavos(''), null);
assert.equal(centavosParaTexto(123456), '1.234,56');
assert.equal(centavosParaTexto(5), '0,05');
assert.equal(centavosParaTexto(null), '');
assert.equal(simboloMoeda('BRL'), 'R$');
assert.equal(limitar(12, 0, 10), 10);
assert.equal(limitar(-3, 0, 10), 0);
assert.equal(limitar(0.30000000000000004, 0, 1, 0.1), 0.3);
assert.equal(limitar(7, 0, 100, 5), 5);
assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
assert.equal(somarDias('2026-03-01', -1), '2026-02-28');
const nov = gradeDoMes(2026, 10);
assert.equal(nov.length, 42);
assert.equal(nov[0], '2026-11-01'); // 1/11/2026 é domingo
assert.equal(nov.filter(Boolean).length, 30);
assert.equal(dataPorExtenso('2026-11-28'), '28 de nov. de 2026');
import { caminhoCurva, ticksBonitos } from './formato.ts';
assert.deepEqual(ticksBonitos(100), [0, 20, 40, 60, 80, 100]);
assert.deepEqual(ticksBonitos(13200, 4).at(-1) >= 13200, true);
assert.deepEqual(ticksBonitos(0), [0, 1]);
const platô = caminhoCurva([[0, 0], [30, 10], [60, 10], [90, 0]]);
assert.ok(platô.includes('C40,10 50,10 60,10'), 'suave não passa do platô: ' + platô); // tangente zero nas pontas do platô
assert.equal(caminhoCurva([[0, 1], [1, 2]]), 'M0,1L1,2');
assert.equal(caminhoCurva([[0, 0], [10, 5]], 'degrau'), 'M0,0H5V5H10');
assert.equal(caminhoCurva([]), '');
import { hexParaHsv, hexValido, hsvParaHex } from './formato.ts';
assert.equal(hsvParaHex({ h: 0, s: 1, v: 1 }), '#ff0000');
assert.equal(hexParaHsv('#00ff00')?.h, 120);
assert.equal(hexValido('abc'), '#aabbcc');
assert.equal(hexValido('#12'), null);
for (const c of ['#3d7bff', '#d77bf2', '#ffbe1a', '#000000', '#ffffff', '#808080']) assert.equal(hsvParaHex(hexParaHsv(c)!), c, c);
import { fecharHora, mascaraHora, somarMinutos } from './formato.ts';
assert.deepEqual(['7', '830', '0830', '08:305', ''].map(mascaraHora), ['7', '8:30', '08:30', '08:30', '']);
assert.deepEqual(['8', '8:30', '2359', '24:00', '12:60', ''].map(fecharHora), ['08:00', '08:30', '23:59', '', '', '']);
assert.equal(somarMinutos('23:50', 15), '00:05');
assert.equal(somarMinutos('', -5), '23:55');
console.log('ok: formato do kit');
