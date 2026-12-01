import test from 'node:test';
import assert from 'node:assert/strict';
import { feriasPorPeriodo } from './feriasPorPeriodo.js';

const func = { id: '1', nome: 'Exemplo', data_admissao: '2023-02-18' };
const registro = { funcionario_id: '1', periodo_aquisitivo_inicio: '2024-02-18', periodo_aquisitivo_fim: '2025-02-17', data_inicio_gozo: '2025-03-01', dias_gozo: 15, dias_abono: 10 };

test('30 dias por ciclo, descontando gozo e abono apenas do ciclo indicado', () => {
  const { periodos } = feriasPorPeriodo(func, [registro], '2025-04-01');
  assert.deepEqual(periodos.map(p => [p.gozados, p.vendidos, p.saldo]), [[0, 0, 30], [15, 10, 5], [0, 0, null]]);
});

test('gozo futuro reserva saldo sem contar como gozado', () => {
  const { periodos } = feriasPorPeriodo(func, [registro], '2025-02-20');
  assert.deepEqual([periodos[1].gozados, periodos[1].programados, periodos[1].saldo, periodos[1].disponivel], [0, 15, 20, 5]);
});

test('reconhece fim legado, mas não presume vínculo ausente nem usa canceladas', () => {
  const { periodos, semPeriodo } = feriasPorPeriodo(func, [
    { ...registro, periodo_aquisitivo_fim: '2025-02-18' },
    { ...registro, periodo_aquisitivo_fim: null },
    { ...registro, status: 'cancelada' },
    { ...registro, funcionario_id: '2', funcionario_nome: func.nome },
  ], '2025-04-01');
  assert.equal(periodos[1].saldo, 5);
  assert.equal(semPeriodo.length, 1);
});

test('excesso em um ciclo é sinalizado sem consumir o saldo de outro', () => {
  const { periodos } = feriasPorPeriodo(func, [registro, { ...registro, dias_gozo: 6, dias_abono: 0 }], '2025-04-01');
  assert.equal(periodos[0].saldo, 30);
  assert.equal(periodos[1].saldo, 0);
  assert.equal(periodos[1].divergente, true);
});