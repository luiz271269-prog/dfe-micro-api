// Composição da fatura: pagamentos antecipados/anteriores não são despesa e não
// entram na soma que precisa fechar com o total impresso.
const tipo = (l) => l?.tipo_linha || 'despesa';

export function resumirFatura(lancamentos, totalInformado) {
  const rows = Array.isArray(lancamentos) ? lancamentos : [];
  const soma = (f) => Math.round(rows.filter(f).reduce((s, r) => s + Number(r.valor || 0), 0) * 100) / 100;
  const despesas = soma((l) => tipo(l) === 'despesa');
  const creditos = soma((l) => tipo(l) === 'credito');
  const pagamentos = soma((l) => tipo(l) === 'pagamento');
  const total = Math.round(Number(totalInformado || 0) * 100) / 100;
  const semPagamento = Math.round((despesas + creditos) * 100) / 100;
  const comPagamento = Math.round((semPagamento + pagamentos) * 100) / 100;
  const fechaSemPagamento = Math.abs(semPagamento - total) <= 0.02;
  const somaConsiderada = fechaSemPagamento ? semPagamento : comPagamento;
  return {
    despesas,
    creditos,
    pagamentos,
    total,
    semPagamento,
    comPagamento,
    somaConsiderada,
    diferenca: Math.round((total - somaConsiderada) * 100) / 100,
    ok: Math.abs(total - somaConsiderada) <= 0.02,
    quantidade: rows.length,
    quantidadePagamentos: rows.filter((l) => tipo(l) === 'pagamento').length,
  };
}

export const ORDEM_TIPO_LINHA = { despesa: 0, credito: 1, pagamento: 2 };

export function ordenarLancamentos(lancamentos) {
  return [...(lancamentos || [])].sort((a, b) => (ORDEM_TIPO_LINHA[tipo(a)] ?? 0) - (ORDEM_TIPO_LINHA[tipo(b)] ?? 0));
}