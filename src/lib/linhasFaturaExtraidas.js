// Normaliza as linhas lidas da fatura sem descartar nenhuma: linhas idênticas
// (pedágios em sequência) recebem posição e ocorrência próprias, e o tipo duvidoso fica "indefinido".
const TIPOS = ['despesa', 'credito', 'pagamento', 'indefinido'];
const PAGAMENTO = /PAGAMENTO|PAGTO|PGTO/i;
export const PREFIXO_REVISAR = 'Tipo a revisar';

const chave = (l) => `${l.data_lancamento}|${String(l.estabelecimento || '').toUpperCase().replace(/[^A-Z0-9]/g, '')}|${Math.round(Number(l.valor || 0) * 100)}`;

function tipoLinha(l, valor) {
  const t = l.tipo_linha;
  if (t === 'indefinido') return ['indefinido', 'a leitura não distinguiu despesa, crédito ou pagamento'];
  if (!TIPOS.includes(t)) {
    if (valor >= 0) return ['despesa', ''];
    return PAGAMENTO.test(`${l.estabelecimento || ''} ${l.descricao || ''}`) ? ['pagamento', ''] : ['indefinido', 'valor negativo sem tipo informado'];
  }
  if (t === 'despesa' && valor < 0) return ['indefinido', 'valor negativo lido como despesa'];
  if (t !== 'despesa' && valor > 0) return ['indefinido', 'valor positivo lido como crédito ou pagamento'];
  return [t, ''];
}

export function normalizarLinhasFatura(lancamentos) {
  const vistos = new Map();
  return (lancamentos || []).map((l, i) => {
    const valor = Number(l.valor || 0);
    const [tipo, motivo] = tipoLinha(l, valor);
    const base = {
      __type: 'LancamentoCartao',
      data_lancamento: l.data_lancamento,
      estabelecimento: l.estabelecimento,
      descricao: l.descricao,
      valor,
      parcela_numero: l.parcela_numero,
      parcela_total: l.parcela_total,
      tipo_linha: tipo,
      natureza: l.natureza,
      categoria: l.categoria,
      sequencia_fatura: i + 1,
    };
    const k = chave(base);
    const n = (vistos.get(k) || 0) + 1;
    vistos.set(k, n);
    return { ...base, ocorrencia_fatura: n, ...(motivo ? { observacao: `${PREFIXO_REVISAR}: ${motivo}` } : {}) };
  });
}