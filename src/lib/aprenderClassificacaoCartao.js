import { base44 } from '@/api/base44Client';
import { extrairTermoChave } from '@/lib/autoCategorizacao';

const CAMPOS = ['origem_compra', 'tipo_compra', 'natureza'];
// Regras já consultadas nesta sessão: reclassificar o mesmo estabelecimento não repete consultas.
const conhecidas = new Map();

// Guarda na regra do estabelecimento quem comprou / tipo de compra escolhidos na tela de Cartões,
// para a próxima fatura importada já chegar classificada. Não altera nenhum lançamento.
export async function aprenderClassificacaoCartao(lancamento, patch) {
  const termo = extrairTermoChave(lancamento?.estabelecimento);
  if (termo.length < 3) return;
  let regra = conhecidas.get(termo);
  if (!regra) [regra] = await base44.entities.RegraCategorizacao.filter({ escopo: 'cartao', termo_chave: termo });
  const dados = Object.fromEntries(CAMPOS.filter((c) => patch[c] && patch[c] !== regra?.[c]).map((c) => [c, patch[c]]));
  if (regra) conhecidas.set(termo, { ...regra, ...dados });
  if (!Object.keys(dados).length) return;
  dados.ultima_atualizacao = new Date().toISOString();
  if (regra) await base44.entities.RegraCategorizacao.update(regra.id, dados);
  else if (lancamento.categoria) {
    conhecidas.set(termo, await base44.entities.RegraCategorizacao.create({
      escopo: 'cartao', termo_chave: termo, categoria: lancamento.categoria, exemplo_descricao: lancamento.estabelecimento, vezes_aplicada: 1, ...dados,
    }));
  }
}