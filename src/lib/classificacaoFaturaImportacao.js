// Regras da revisão de classificação na importação de faturas (espelham a validação do servidor).
export const NATUREZAS = { empresarial: 'Empresarial', pessoal: 'Pessoal', reembolso: 'Reembolso' };
export const TIPOS_LINHA = { despesa: 'Despesa', credito: 'Crédito / estorno', pagamento: 'Pagamento', indefinido: 'A revisar' };
export const ORIGENS_CLASSIFICACAO = {
  manual: 'Escolha manual',
  historico_conferido: 'Histórico conferido',
  regra: 'Regra aprendida',
  vinculo: 'Vínculo',
  extracao: 'Sugestão da leitura',
  padrao: 'Padrão',
};
const GENERICA = 'Categoria genérica';

// Só despesas (compras, tarifas, anuidades, encargos, IOF) exigem classificação.
export const exigeClassificacao = (d) => (d.tipo_linha || 'despesa') === 'despesa';

export function pendenciasLinha(d, opcoes) {
  if (!exigeClassificacao(d)) return [];
  const faltas = [];
  if (!d.categoria || !opcoes.categoria[d.categoria]) faltas.push('Categoria');
  else if (d.categoria === 'outro' && d.classificacao_origem !== 'manual') faltas.push(GENERICA);
  if (!NATUREZAS[d.natureza]) faltas.push('Natureza');
  if (!opcoes.origem[d.origem_compra]) faltas.push('Quem comprou');
  if (!opcoes.tipo[d.tipo_compra]) faltas.push('Tipo de compra');
  if (d._revisar) faltas.push(d._revisar);
  return faltas;
}

// Linha preenchida que só aguarda a confirmação humana (categoria genérica ou histórico em conflito).
export const confirmavel = (d, opcoes) => {
  const faltas = pendenciasLinha(d, opcoes);
  return faltas.length > 0 && faltas.every((f) => f === GENERICA || f === d._revisar);
};

export const classificarManual = (d, patch = {}) => ({
  ...d, ...patch, _revisar: undefined,
  classificacao_origem: 'manual', classificacao_confianca: 100, classificacao_motivo: 'Escolhido na revisão da importação',
});

// Preenchimento em lote: só completa o que ainda falta, sem trocar o que já foi escolhido.
export function preencherFaltantes(d, valores, opcoes) {
  const patch = {};
  if (valores.origem_compra && !opcoes.origem[d.origem_compra]) patch.origem_compra = valores.origem_compra;
  if (valores.tipo_compra && !opcoes.tipo[d.tipo_compra]) patch.tipo_compra = valores.tipo_compra;
  return Object.keys(patch).length ? classificarManual(d, patch) : d;
}