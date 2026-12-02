import { chamarImportacao } from '@/components/importar/salvarImportacao';

// Preenche sugestões na ordem: histórico conferido sem conflito, regra aprendida, leitura do arquivo.
// Pagamentos ficam de fora; nada aqui conta como conferência.
export default async function sugerirClassificacaoFatura(records) {
  const alvo = (r) => r.data.__type === 'LancamentoCartao' && r.data.tipo_linha !== 'pagamento';
  const nomes = [...new Set(records.filter(alvo).map((r) => r.data.estabelecimento).filter(Boolean))];
  let sugestoes = [], erro = '';
  try {
    if (nomes.length) sugestoes = (await chamarImportacao({ acao: 'sugerir_classificacao', estabelecimentos: nomes })).sugestoes || [];
  } catch (e) { erro = e.response?.data?.error || e.message; }
  const mapa = new Map(sugestoes.map((s) => [s.estabelecimento, s]));
  let aplicados = 0, conflitos = 0;
  const out = records.map((r) => {
    if (!alvo(r)) return r;
    const d = r.data, s = mapa.get(d.estabelecimento);
    if (s?.status === 'unica') {
      aplicados++;
      return { ...r, data: { ...d, origem_compra: s.origem_compra, tipo_compra: s.tipo_compra, categoria: s.categoria, natureza: s.natureza || d.natureza,
        classificacao_origem: 'historico_conferido', classificacao_confianca: 95,
        classificacao_motivo: `Mesma classificação conferida em ${s.quantidade} compra(s) anterior(es) deste estabelecimento` } };
    }
    const regra = d._categoriaPorHistorico;
    const base = { ...d,
      classificacao_origem: regra ? 'regra' : 'extracao', classificacao_confianca: regra ? 80 : 50,
      classificacao_motivo: regra ? 'Classificação aprendida na tela de Cartões para este estabelecimento' : 'Sugestão da leitura do arquivo, sem confirmação' };
    if (s?.status === 'conflito') { conflitos++; base._revisar = 'Histórico com classificações diferentes'; }
    return { ...r, data: base };
  });
  return { records: out, aplicados, conflitos, erro };
}