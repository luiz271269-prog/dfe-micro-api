import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const hook = registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith('@/')) return next(new URL(`../../../${specifier.slice(2)}.js`, import.meta.url).href, context);
  return next(specifier, context);
} });
const { calcularRascunho } = await import('./rescisaoRascunho.js');
hook.deregister();

const caso = { salarioBase: 3500, mediaVariaveis: 958.61, dataAdmissao: '2019-02-18', dataDesligamento: '2026-11-30', tipo: 'sem_justa_causa', avisoPrevio: 'indenizado', feriasPendentesDias: 210, feriasDobradasDias: 180 };

test('dobra apenas os 180 dias do caso, sem duplicar a verba total', () => {
  assert.equal(calcularRascunho(caso, {}).sugeridas.feriasVencidas, 77282.57);
  assert.equal(calcularRascunho({ ...caso, mediaVariaveis: 0 }, {}).sugeridas.feriasVencidas, 60666.67);
  assert.equal(calcularRascunho({ ...caso, feriasPendentesDias: 170 }, {}), null);
  assert.equal(calcularRascunho({ ...caso, feriasDobradasDias: 181 }, {}), null);
});

test('não presume dias pendentes; ajuste existente é preservado', () => {
  const p = { ...caso, feriasPendentesDias: '', feriasDobradasDias: '' };
  assert.equal(calcularRascunho(p, {}).liquido, null);
  assert.equal(calcularRascunho(p, { feriasVencidas: '1950.30' }).verbas.feriasVencidas, 1950.30);
});

test('saldo salarial respeita admissão no mês e 13º exige 15 dias de calendário', () => {
  const p = { ...caso, mediaVariaveis: 0, dataAdmissao: '2026-01-20', dataDesligamento: '2026-01-31', feriasPendentesDias: 0, feriasDobradasDias: 0 };
  const c = calcularRascunho(p, {});
  assert.equal(c.sugeridas.saldoSalario, 1400);
  assert.equal(c.sugeridas.decimoTerceiro, 0);
  assert.equal(calcularRascunho({ ...p, dataDesligamento: '2026-02-14' }, {}).sugeridas.feriasProporcionais, 388.89);
});

test('projeção conta avos por ano sem alterar o saldo salarial; acordo paga metade do aviso', () => {
  const p = { ...caso, mediaVariaveis: 0, dataDesligamento: '2026-12-20', dataProjetada: '2027-01-20', tipo: 'acordo' };
  const c = calcularRascunho(p, {});
  assert.equal(c.sugeridas.avisoValor, 2975);
  assert.equal(c.sugeridas.saldoSalario, 2333.33);
  assert.equal(c.sugeridas.decimoTerceiro, 3791.67);
  assert.equal(calcularRascunho({ ...p, dataProjetada: '2027-04-01' }, {}), null);
});