// Identificação do cartão pelo que está impresso na fatura, comparando com os
// cartões já cadastrados. Bandeira sozinha nunca decide: duas bandeiras iguais
// podem ser titulares diferentes.
const GENERICOS = new Set([
  'cartao', 'credito', 'debito', 'banco', 'empresa', 'empresas', 'empresarial', 'final',
  'internacional', 'platinum', 'gold', 'black', 'infinite', 'business', 'ltda', 'eireli',
  'comercio', 'servicos', 'tecnologia', 'distribuicao', 'dist', 'pessoa', 'fisica', 'juridica',
  'fatura', 'pagamento', 'vencimento', 'total', 'visa', 'mastercard', 'master', 'elo',
  'hipercard', 'amex', 'american', 'express', 'sicredi', 'sicoob', 'acentra', 'magalu',
  'luizacred', 'itau', 'bradesco', 'santander', 'caixa', 'nubank', 'inter', 'will', 'next',
  'original', 'neon', 'pagseguro', 'mercadopago', 'conta', 'titular', 'portador',
]);

export function normalizarTexto(v) {
  return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function tokensTexto(v) {
  return [...new Set(normalizarTexto(v).split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !GENERICOS.has(t)))];
}

export function identidadeCartao(fatura = {}) {
  const c = fatura?.cartao || {};
  return {
    nome: String(c.nome_impresso || fatura?.nome_cartao || '').slice(0, 120),
    titular: String(c.titular || fatura?.titular || fatura?.portador || '').slice(0, 120),
    bandeira: String(c.bandeira || fatura?.bandeira || fatura?.operadora || '').slice(0, 40),
    final: String(c.final || fatura?.final || '').replace(/\D/g, '').slice(0, 4),
  };
}

export function tokensCartao(cartao) {
  return tokensTexto(`${cartao?.titular || ''} ${cartao?.nome || ''}`);
}

export function casarCartoes(identidade, cartoes = []) {
  const alvo = tokensTexto(`${identidade?.nome || ''} ${identidade?.titular || ''}`);
  const bandeira = normalizarTexto(identidade?.bandeira);
  const avaliados = (cartoes || []).map((cartao) => {
    const comuns = tokensCartao(cartao).filter((t) => alvo.includes(t));
    const doCartao = normalizarTexto(cartao?.bandeira);
    const mesmaBandeira = !!bandeira && !!doCartao && (bandeira.includes(doCartao) || doCartao.includes(bandeira));
    return { cartao, comuns, mesmaBandeira };
  });
  const candidatos = avaliados.filter((a) => a.comuns.length > 0);
  return {
    identificado: alvo.length > 0,
    tokens: alvo,
    candidatos,
    sugestoes: avaliados.filter((a) => a.comuns.length === 0 && a.mesmaBandeira),
    unico: candidatos.length === 1 ? candidatos[0].cartao : null,
    ambiguo: candidatos.length > 1,
  };
}

// Sem identificação no arquivo não há o que bloquear; com identificação, só o
// cartão que casa com o documento pode receber a fatura.
export function cartaoCompativel(casamento, cartaoId) {
  if (!casamento?.candidatos?.length) return true;
  return casamento.candidatos.some((c) => c.cartao.id === cartaoId);
}