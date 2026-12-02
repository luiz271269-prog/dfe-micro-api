import { base44 } from '@/api/base44Client';
import { extrairTermoChave } from '@/lib/autoCategorizacao';

// Aplica as regras de categorização aprendidas (RegraCategorizacao) a um lote de
// registros recém-extraídos, ANTES de depender da IA para a categoria.
// Tudo que o histórico já conhece é resolvido localmente — economiza IA.
//
// escopo: 'extrato' (LancamentoBancario) ou 'cartao' (LancamentoCartao)
// records: array de { data: {...} } (formato da tela de importação) ou objetos crus.
// Retorna { records, aplicados, totalComCategoria }.
const CAMPOS_REGRA = ['categoria', 'origem_compra', 'tipo_compra', 'natureza'];

export async function aplicarRegrasHistorico({ escopo, records }) {
  if (!records?.length) return { records, aplicados: 0, totalComCategoria: 0 };

  // Carrega todas as regras do escopo uma única vez e indexa por termo.
  const regras = await base44.entities.RegraCategorizacao.filter({ escopo }).catch(() => []);
  const mapa = new Map();
  for (const r of regras) {
    if (r.termo_chave) mapa.set(r.termo_chave, r);
  }
  if (mapa.size === 0) return { records, aplicados: 0, totalComCategoria: 0 };

  const campoDesc = escopo === 'cartao' ? 'estabelecimento' : 'descricao';
  let aplicados = 0;
  let totalComCategoria = 0;

  const out = records.map(rec => {
    const data = rec?.data ? rec.data : rec;
    const desc = data?.[campoDesc];
    const jaTem = data?.categoria && String(data.categoria).trim() !== '';
    if (jaTem) totalComCategoria++;

    const termo = extrairTermoChave(desc);
    const regra = termo ? mapa.get(termo) : null;
    // A regra leva a categoria e, quando já aprendidos, quem comprou, tipo de compra e natureza.
    const patch = regra ? Object.fromEntries(CAMPOS_REGRA.filter(c => regra[c] && regra[c] !== data[c]).map(c => [c, regra[c]])) : {};

    if (Object.keys(patch).length) {
      aplicados++;
      const novoData = { ...data, ...patch, _categoriaPorHistorico: true };
      return rec?.data ? { ...rec, data: novoData } : novoData;
    }
    return rec;
  });

  return { records: out, aplicados, totalComCategoria: totalComCategoria + aplicados };
}