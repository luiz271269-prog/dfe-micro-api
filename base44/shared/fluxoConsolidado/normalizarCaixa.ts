// Classifica cada LancamentoBancario para o regime de caixa (decisões 7, 11, 12, 13, 14, 15).
import { perimetroDaConta } from './evidencia.ts';

const VINCULO_PARA_CLASSE = {
  TituloCobranca: ['recebimento', 'recebimentos'],
  NotaFiscal: ['recebimento', 'recebimentos'],
  ItemCompra: ['pagamento_operacional', 'compras'],
  FaturaCartao: ['pagamento_operacional', 'cartao'],
  Tributo: ['pagamento_operacional', 'tributos'],
  FolhaPagamento: ['pagamento_operacional', 'folha'],
  DespesaOperacional: ['pagamento_operacional', 'despesas'],
  TransferenciaInterna: ['transferencia', 'transferencia'],
};

const CATEGORIA_PARA_CLASSE = {
  recebimento: ['recebimento', 'recebimentos'],
  fornecedor: ['pagamento_operacional', 'compras'],
  despesa_operacional: ['pagamento_operacional', 'despesas'],
  tributo: ['pagamento_operacional', 'tributos'],
  folha: ['pagamento_operacional', 'folha'],
  pro_labore: ['retirada', 'pro_labore'],
  pessoal: ['retirada', 'pessoal'],
  obras_reforma: ['investimento', 'obras'],
  financeiro: ['financeiro', 'financeiro'],
  transferencia: ['transferencia', 'transferencia'],
};

// decisão 15: classificação unificada específica (tipo_compra/origem_compra) prevalece sobre a categoria genérica
const TIPO_COMPRA_PARA_CLASSE = {
  estoque: ['pagamento_operacional', 'compras'],
  fretes: ['pagamento_operacional', 'compras'],
  impostos: ['pagamento_operacional', 'tributos'],
  folha: ['pagamento_operacional', 'folha'],
  despesas: ['pagamento_operacional', 'despesas'],
  pro_labore: ['retirada', 'pro_labore'],
  obras: ['investimento', 'obras'],
  financeiro: ['financeiro', 'financeiro'], // devoluções de PIX, tarifas, juros — decisão 13
};

// decisão 6 (pendente: fundos como caixa e equivalentes) — aplicação/resgate fica em linha própria e visível
const APLICACAO_RE = /APLIC\.?\s*FINANC|RESGATE|RESG\.?\s*APLIC/i;
// Tarifas bancárias e IOF entram como despesa operacional na DRE (decisão do usuário, nov/2026)
const TARIFA_RE = /\bTARIFA|\bIOF\b/i;
const AMORTIZACAO_RE = /AMORTIZ/i; // principal de empréstimo nunca é despesa

const SAQUE_RE = /\bSAQUE\b/i;

function classeSemVinculo(l) {
  if (APLICACAO_RE.test(l.descricao || '')) return ['aplicacao', l.valor < 0 ? 'aplicacao' : 'resgate'];
  if (l.valor < 0 && !AMORTIZACAO_RE.test(l.descricao || '') && (l.categoria === 'tarifas' || TARIFA_RE.test(l.descricao || ''))) return ['pagamento_operacional', 'despesas'];
  if (l.valor < 0 && l.origem_compra === 'pessoal') return ['retirada', 'pessoal'];
  if (l.valor < 0 && TIPO_COMPRA_PARA_CLASSE[l.tipo_compra]) return TIPO_COMPRA_PARA_CLASSE[l.tipo_compra];
  if (CATEGORIA_PARA_CLASSE[l.categoria]) return CATEGORIA_PARA_CLASSE[l.categoria];
  return ['nao_classificado', l.categoria || 'sem_categoria'];
}

function classeDaObra(obra) {
  // decisão 12: sem natureza → investimento
  return obra?.natureza === 'manutencao' ? ['pagamento_operacional', 'despesas'] : ['investimento', 'obras'];
}

export function normalizarCaixa(dados, perimetro, hoje) {
  const vinculosPorLanc = new Map();
  for (const v of dados.VinculoExtrato) {
    if (!vinculosPorLanc.has(v.lancamento_bancario_id)) vinculosPorLanc.set(v.lancamento_bancario_id, []);
    vinculosPorLanc.get(v.lancamento_bancario_id).push(v);
  }
  const obras = new Map(dados.ObraReforma.map((o) => [o.id, o]));
  const tributos = new Map(dados.Tributo.map((t) => [t.id, t]));
  const contas = new Map(dados.LancamentoBancario.map((l) => [l.id, l.conta_bancaria]));

  // decisão 7: transferência neutralizada só quando origem e destino estão no perímetro
  const neutralizados = new Set();
  for (const t of dados.TransferenciaInterna) {
    const pOrig = perimetroDaConta(contas.get(t.lancamento_debito_id) || t.conta_origem);
    const pDest = perimetroDaConta(contas.get(t.lancamento_credito_id) || t.conta_destino);
    const ambosDentro = perimetro === 'grupo' || (pOrig === perimetro && pDest === perimetro);
    if (ambosDentro) { neutralizados.add(t.lancamento_debito_id); neutralizados.add(t.lancamento_credito_id); }
  }

  return dados.LancamentoBancario
    .filter((l) => l.data && l.data <= hoje)
    .filter((l) => perimetro === 'grupo' || perimetroDaConta(l.conta_bancaria) === perimetro)
    .flatMap((l) => {
      let classe, sub;
      const vinc = vinculosPorLanc.get(l.id);
      // Saque pago a pedidos (forma dinheiro): rateio — parte casada vira compras, câmbio fica separado, sobra mantém a classificação do saque
      if (l.valor < 0 && SAQUE_RE.test(l.descricao || '') && vinc?.length && vinc.every((v) => v.entidade_tipo === 'ItemCompra')) {
        const empresa_perimetro = perimetroDaConta(l.conta_bancaria);
        const total = Math.abs(l.valor);
        const alocado = Math.min(total, vinc.reduce((s, v) => s + Number(v.valor_alocado || 0), 0));
        const cambio = Math.min(total - alocado, Number(l.diferenca_cambio || 0));
        const resto = Math.round((total - alocado - cambio) * 100) / 100;
        const linhas = [{ ...l, valor: -alocado, classe: 'pagamento_operacional', sub: 'compras', empresa_perimetro }];
        if (cambio > 0.009) linhas.push({ ...l, id: `${l.id}:cambio`, valor: -cambio, classe: 'financeiro', sub: 'diferenca_cambio', empresa_perimetro });
        if (resto > 0.009) { const [c, s] = classeSemVinculo(l); linhas.push({ ...l, id: `${l.id}:sobra`, valor: -resto, classe: c, sub: s, empresa_perimetro }); }
        return linhas;
      }
      if (neutralizados.has(l.id)) { [classe, sub] = ['transferencia_neutralizada', 'transferencia']; }
      else if (vinc?.length) {
        // Cada débito bancário entra uma vez. A fatura prevalece sobre vínculos legados dos componentes.
        const v = vinc.find(v => v.entidade_tipo === 'FaturaCartao') || vinc[0];
        if (v.entidade_tipo === 'ObraReforma') [classe, sub] = classeDaObra(obras.get(v.entidade_id));
        else if (v.entidade_tipo === 'Tributo') [classe, sub] = ['pagamento_operacional', tributos.get(v.entidade_id)?.tipo === 'DAS' ? 'das' : 'tributos'];
        else [classe, sub] = VINCULO_PARA_CLASSE[v.entidade_tipo] || ['nao_classificado', 'sem_regra'];
      } else { [classe, sub] = classeSemVinculo(l); }
      // crédito classificado como pagamento é inconsistente → financeiro (estorno) — decisão 13
      if (l.valor > 0 && classe === 'pagamento_operacional') { classe = 'financeiro'; sub = 'estorno'; }
      return { ...l, classe, sub, empresa_perimetro: perimetroDaConta(l.conta_bancaria) };
    });
}