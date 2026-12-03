import { tipoGastoValido } from '@/lib/classificacaoUnificada';

const POR_TIPO = { estoque: 'cmv', despesas: 'despesas', folha: 'folha', pro_labore: 'prolabore', obras: 'obras' };
const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Linha da DRE em que cada lançamento de cartão cai, pela classificação do próprio cartão.
// Pagamentos, créditos e estornos ficam fora, como no resumo da composição.
export function linhaDRECartao(l) {
  const texto = norm(`${l.estabelecimento || ''} ${l.observacao || ''}`);
  if (l.tipo_linha === 'pagamento' || (l.valor || 0) < 0 || l.observacao?.includes('Não faz parte')
    || /pagamento.*fatura|pgto.*fatura|pagto.*fatura|credito.*pagamento/.test(texto)) return 'fora';
  if (l.tipo_linha === 'indefinido' || !tipoGastoValido(l.tipo_compra)) return 'pendente';
  if (l.tipo_compra === 'impostos') return /\bdas\b|simples nacional/.test(norm(`${l.estabelecimento || ''} ${l.categoria || ''}`)) ? 'das' : 'outros_tributos';
  return POR_TIPO[l.tipo_compra] || 'fora';
}

export const LINHAS_DRE_CARTAO = [
  { key: 'das', label: 'Impostos sobre vendas · DAS', kind: 'item', deduz: true },
  { key: 'cmv', label: 'Custo das mercadorias · CMV', kind: 'item', deduz: true },
  { key: 'total_despesas_operacionais', label: 'Despesas operacionais', kind: 'grupo', deduz: true },
  { key: 'folha', label: 'Folha de pagamento', kind: 'detalhe', deduz: true },
  { key: 'despesas', label: 'Despesas administrativas e operacionais', kind: 'detalhe', deduz: true },
  { key: 'outros_tributos', label: 'Outros tributos', kind: 'detalhe', deduz: true },
  { key: 'prolabore', label: 'Pró-labore', kind: 'detalhe', deduz: true },
  { key: 'obras', label: 'Obras e reformas', kind: 'detalhe', deduz: true },
  { key: 'total', label: 'Total classificado na DRE', kind: 'total', deduz: true },
  { key: 'pendente', label: 'Pendente de classificação', kind: 'item', deduz: true },
  { key: 'fora', label: 'Fora da DRE · pagamentos e créditos', kind: 'item' },
];

export const LINHAS_FILTRO_DRE_CARTAO = LINHAS_DRE_CARTAO.filter((l) => ['item', 'detalhe'].includes(l.kind));