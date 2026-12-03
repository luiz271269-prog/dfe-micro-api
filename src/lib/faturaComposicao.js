// Composição da fatura: pagamentos antecipados/anteriores não são despesa e não
// entram na soma que precisa fechar com o total impresso. Linhas de tipo indefinido
// permanecem na soma até a revisão.
const tipo = (l) => l?.tipo_linha || 'despesa';
const r2 = (v) => Math.round(v * 100) / 100;

export function resumirFatura(lancamentos, totalInformado) {
  const rows = Array.isArray(lancamentos) ? lancamentos : [];
  const soma = (f) => r2(rows.filter(f).reduce((s, r) => s + Number(r.valor || 0), 0));
  const despesas = soma((l) => tipo(l) === 'despesa');
  const creditos = soma((l) => tipo(l) === 'credito');
  const pagamentos = soma((l) => tipo(l) === 'pagamento');
  const indefinidos = soma((l) => tipo(l) === 'indefinido');
  const total = r2(Number(totalInformado || 0));
  const semPagamento = r2(despesas + creditos + indefinidos);
  const comPagamento = r2(semPagamento + pagamentos);
  const fechaSemPagamento = Math.abs(semPagamento - total) <= 0.02;
  const somaConsiderada = fechaSemPagamento ? semPagamento : comPagamento;
  return {
    despesas,
    creditos,
    pagamentos,
    indefinidos,
    total,
    semPagamento,
    comPagamento,
    somaConsiderada,
    diferenca: r2(total - somaConsiderada),
    ok: Math.abs(total - somaConsiderada) <= 0.02,
    quantidade: rows.length,
    quantidadePagamentos: rows.filter((l) => tipo(l) === 'pagamento').length,
    quantidadeIndefinidos: rows.filter((l) => tipo(l) === 'indefinido').length,
  };
}

export const ORDEM_TIPO_LINHA = { despesa: 0, credito: 1, pagamento: 2, indefinido: 3 };

export function ordenarLancamentos(lancamentos) {
  return [...(lancamentos || [])].sort((a, b) => (ORDEM_TIPO_LINHA[tipo(a)] ?? 0) - (ORDEM_TIPO_LINHA[tipo(b)] ?? 0));
}