// Classificação obrigatória na importação de faturas: só linhas de despesa exigem os quatro campos.
// Crédito/estorno e pagamento informativo não são compras e ficam fora da exigência.
import { resolverCadastro } from './classificacaoFinanceira.ts';
import { estaConferido, estabelecimentoChave, estabelecimentoGenerico } from './grupoCartaoRevisao.ts';

const NATUREZAS = ['empresarial', 'pessoal', 'reembolso'];
const ORIGENS = ['manual', 'historico_conferido', 'regra', 'vinculo', 'extracao', 'padrao'];

export async function permitidosClassificacao(db, role) {
  const pagina = await db.CadastroClassificacao.list({ limit: 300, fields: ['eixo', 'chave', 'ativo', 'perfis_permitidos'] });
  if (pagina.has_more) throw new Error('Cadastro de classificação acima do limite de leitura.');
  return resolverCadastro(pagina.items, role);
}

export function pendenciasClassificacaoCartao(r, permitidos) {
  if ((r.tipo_linha || 'despesa') !== 'despesa') return [];
  const faltas = [];
  if (!r.categoria || (permitidos.categorias.length && !permitidos.categorias.includes(r.categoria))) faltas.push('categoria');
  else if (r.categoria === 'outro' && r.classificacao_origem !== 'manual') faltas.push('categoria genérica sem confirmação');
  if (!NATUREZAS.includes(r.natureza)) faltas.push('natureza');
  if (!permitidos.origens.includes(r.origem_compra)) faltas.push('quem comprou');
  if (!permitidos.tipos.includes(r.tipo_compra)) faltas.push('tipo de compra');
  return faltas;
}

export function metadadosClassificacaoCartao(r) {
  const m: any = {};
  if (ORIGENS.includes(r.classificacao_origem)) m.classificacao_origem = r.classificacao_origem;
  const confianca = Number(r.classificacao_confianca);
  if (r.classificacao_confianca != null && Number.isFinite(confianca)) m.classificacao_confianca = Math.max(0, Math.min(100, Math.round(confianca)));
  if (typeof r.classificacao_motivo === 'string' && r.classificacao_motivo) m.classificacao_motivo = r.classificacao_motivo.slice(0, 300);
  return m;
}

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Busca pelo trecho antes do marcador de parcela (02/05), para alcançar as parcelas anteriores da mesma compra.
function prefixoBusca(nome) {
  const limpo = String(nome).trim();
  const antes = limpo.split(/\d{1,2}\s*\/\s*\d{1,2}/)[0].trim();
  return antes.length >= 4 ? antes : limpo;
}

// Só sugere quando todas as compras conferidas do estabelecimento têm a mesma classificação válida.
export async function sugerirClassificacaoCartao(db, nomes, permitidos) {
  const alvos = new Map();
  for (const nome of nomes) {
    const chave = estabelecimentoChave(nome);
    if (chave && !estabelecimentoGenerico(chave)) alvos.set(chave, { assinaturas: new Map(), naturezas: new Set() });
  }
  const prefixos = [...new Set(nomes.filter(n => alvos.has(estabelecimentoChave(n))).map(prefixoBusca))];
  const semBase = new Set();
  const valida = (l) => permitidos.origens.includes(l.origem_compra) && permitidos.tipos.includes(l.tipo_compra) && !!l.categoria && l.categoria !== 'outro' && (!permitidos.categorias.length || permitidos.categorias.includes(l.categoria));
  async function lerLote(lote) {
    let cursor = null;
    for (let pagina = 0; pagina < 4; pagina++) {
      const res = await db.LancamentoCartao.filter({ classificacao_conferida: { $regex: '.' }, $or: lote.map(p => ({ estabelecimento: { $regex: `^\\s*${escapar(p)}`, $options: 'i' } })) }, { limit: 500, fields: ['estabelecimento', 'origem_compra', 'tipo_compra', 'categoria', 'natureza', 'classificacao_conferida'], ...(cursor ? { cursor } : {}) });
      for (const l of res.items) {
        const alvo = alvos.get(estabelecimentoChave(l.estabelecimento));
        if (!alvo || !estaConferido(l) || !valida(l)) continue;
        const assinatura = [l.origem_compra, l.tipo_compra, l.categoria].join('|');
        alvo.assinaturas.set(assinatura, (alvo.assinaturas.get(assinatura) || 0) + 1);
        if (NATUREZAS.includes(l.natureza)) alvo.naturezas.add(l.natureza);
      }
      if (!res.has_more) return;
      cursor = res.next_cursor;
    }
    // Histórico grande demais para ler por inteiro: sem base completa não há sugestão.
    lote.forEach(p => semBase.add(p));
  }
  const lotes = [];
  for (let i = 0; i < prefixos.length; i += 15) lotes.push(prefixos.slice(i, i + 15));
  for (let i = 0; i < lotes.length; i += 5) await Promise.all(lotes.slice(i, i + 5).map(lerLote));
  return nomes.flatMap(nome => {
    const alvo = alvos.get(estabelecimentoChave(nome));
    if (!alvo || !alvo.assinaturas.size || semBase.has(prefixoBusca(nome))) return [];
    if (alvo.assinaturas.size > 1) return [{ estabelecimento: nome, status: 'conflito', opcoes: alvo.assinaturas.size }];
    const [[assinatura, quantidade]] = [...alvo.assinaturas];
    const [origem_compra, tipo_compra, categoria] = assinatura.split('|');
    return [{ estabelecimento: nome, status: 'unica', origem_compra, tipo_compra, categoria, natureza: alvo.naturezas.size === 1 ? [...alvo.naturezas][0] : '', quantidade }];
  });
}