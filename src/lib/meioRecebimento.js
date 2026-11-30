// Meio de recebimento: rótulos e identificação pela descrição do extrato.
export const MEIOS_RECEBIMENTO = {
  cobranca: 'Cobrança / boleto',
  pix: 'PIX',
  deposito: 'Depósito',
  cartao: 'Cartão',
  transferencia: 'Transferência (TED/DOC)',
  dinheiro: 'Dinheiro',
  cheque: 'Cheque',
};

export const MEIOS_SEM_CONTA = ['dinheiro', 'cheque'];

export function meioDaDescricao(descricao) {
  const d = String(descricao || '').toLowerCase();
  if (/pix/.test(d)) return 'pix';
  if (/cobran|liquida|boleto|t[ií]tulo/.test(d)) return 'cobranca';
  if (/dep[oó]s/.test(d)) return 'deposito';
  if (/cart[aã]o|cielo|stone|getnet|pagseguro|maquin|rede\b/.test(d)) return 'cartao';
  if (/\bted\b|\bdoc\b|transf/.test(d)) return 'transferencia';
  return null;
}

// Busca sem diferenciar maiúsculas, compatível com o filtro do servidor.
export function regexSemCaixa(termo) {
  return [...termo.trim()].map(c => /[a-z]/i.test(c) ? `[${c.toLowerCase()}${c.toUpperCase()}]` : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
}