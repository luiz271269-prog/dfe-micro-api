// Mesma regra do cliente: o cartão escolhido precisa casar com o titular/nome
// impresso na fatura. Bandeira sozinha não identifica cartão.
const GENERICOS = new Set([
  'cartao', 'credito', 'debito', 'banco', 'empresa', 'empresas', 'empresarial', 'final',
  'internacional', 'platinum', 'gold', 'black', 'infinite', 'business', 'ltda', 'eireli',
  'comercio', 'servicos', 'tecnologia', 'distribuicao', 'dist', 'pessoa', 'fisica', 'juridica',
  'fatura', 'pagamento', 'vencimento', 'total', 'visa', 'mastercard', 'master', 'elo',
  'hipercard', 'amex', 'american', 'express', 'sicredi', 'sicoob', 'acentra', 'magalu',
  'luizacred', 'itau', 'bradesco', 'santander', 'caixa', 'nubank', 'inter', 'will', 'next',
  'original', 'neon', 'pagseguro', 'mercadopago', 'conta', 'titular', 'portador',
]);

export function normalizarTexto(v: any) {
  return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function tokensTexto(v: any) {
  return [...new Set(normalizarTexto(v).split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !GENERICOS.has(t)))];
}

export function tokensCartao(cartao: any) {
  return tokensTexto(`${cartao?.titular || ''} ${cartao?.nome || ''}`);
}

export function cartaoAceitaIdentificacao(identificado: any, cartao: any) {
  const fortes: string[] = (Array.isArray(identificado?.fortes) ? identificado.fortes : [])
    .filter((t: any) => typeof t === 'string' && t.length >= 3 && !GENERICOS.has(t));
  if (!fortes.length) return { ok: true, semIdentificacao: true };
  const comuns = tokensCartao(cartao).filter((t) => fortes.includes(t));
  return comuns.length ? { ok: true, comuns } : { ok: false, esperado: fortes };
}