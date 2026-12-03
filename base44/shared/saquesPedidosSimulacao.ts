import { lerCompleto } from './conciliacaoLeitura.ts';
import { casarSaques, SAQUE_RE, EVIDENCIA_RE, PARAGUAI_RE, centavos, dataPedido, pedidoElegivel, moedaDe, cambioPendente } from './casamentoSaques.ts';
import { dataMaisDias } from './conciliacaoLeitura.ts';

const reais = (c: number) => Math.round(c) / 100;

// Classificação atual do saque, sem considerar vínculos (situação "antes")
export function bucketOriginal(l: any) {
  if (l.tipo_compra === 'folha') return 'salarios';
  if (l.tipo_compra === 'pro_labore') return 'pro_labore';
  if (['estoque', 'fretes'].includes(l.tipo_compra)) return 'cmv_caixa';
  if (l.origem_compra === 'pessoal' || ['pro_labore', 'saque', 'pessoal'].includes(l.categoria)) return 'pro_labore';
  if (['salarios_comissoes', 'folha'].includes(l.categoria)) return 'salarios';
  if (l.categoria === 'fornecedor') return 'cmv_caixa';
  return 'outros';
}
const ROTULO_BUCKET: Record<string, string> = { salarios: 'Salários', pro_labore: 'Pró-labore', cmv_caixa: 'CMV', outros: 'Outros' };

export async function simularSaquesPedidos(db: any, inicio: string, fim: string) {
  const dIni = `${inicio}-01`, dFim = `${fim}-31`;
  const brutos = await lerCompleto(db, 'LancamentoBancario', { data: { $gte: dIni, $lte: dFim }, valor: { $lt: 0 }, $or: [{ descricao: { $regex: 'SAQUE', $options: 'i' } }, { categoria: 'saque_caixa' }] },
    ['data', 'descricao', 'valor', 'categoria', 'tipo_compra', 'origem_compra', 'status_conciliacao', 'alerta_duplicidade', 'duplicidade_ref', 'diferenca_cambio', 'conta_bancaria']);
  const saques = brutos.filter((l: any) => (SAQUE_RE.test(l.descricao || '') || l.categoria === 'saque_caixa') && l.status_conciliacao !== 'ignorar' && !l.alerta_duplicidade && !l.duplicidade_ref);
  const vinculos = saques.length ? await lerCompleto(db, 'VinculoExtrato', { lancamento_bancario_id: { $in: saques.map((s: any) => s.id) } }) : [];
  const pedidosTodos = (await lerCompleto(db, 'ItemCompra', { $or: [{ fornecedor: { $regex: 'direto|paragu', $options: 'i' } }, { forma_pagamento: 'dinheiro' }] }))
    .map((p: any) => ({ ...p, data: dataPedido(p) }))
    .filter((p: any) => p.data && p.data >= dataMaisDias(dIni, -12) && p.data <= dataMaisDias(dFim, 12));
  const pedidoPorId = new Map(pedidosTodos.map((p: any) => [p.id, p]));

  const vincPorSaque = new Map<string, any[]>();
  for (const v of vinculos) { if (!vincPorSaque.has(v.lancamento_bancario_id)) vincPorSaque.set(v.lancamento_bancario_id, []); vincPorSaque.get(v.lancamento_bancario_id)!.push(v); }
  const outroModulo = new Set(saques.filter((s: any) => (vincPorSaque.get(s.id) || []).some(v => v.entidade_tipo !== 'ItemCompra')).map((s: any) => s.id));
  const jaAlocado = (id: string) => (vincPorSaque.get(id) || []).filter(v => v.entidade_tipo === 'ItemCompra').reduce((t, v) => t + centavos(v.valor_alocado), 0);

  const elegiveis = pedidosTodos.filter((p: any) => pedidoElegivel(p) && !cambioPendente(p) && centavos(p.valor_total) - centavos(p.valor_pago) > 0);
  const { alocacoes, ambiguos, saldo } = casarSaques(
    saques.filter((s: any) => !outroModulo.has(s.id)).map((s: any) => ({ id: s.id, data: s.data, livre: Math.max(0, centavos(-s.valor) - jaAlocado(s.id) - centavos(s.diferenca_cambio)) })),
    elegiveis.map((p: any) => ({ id: p.id, data: p.data, saldo: centavos(p.valor_total) - centavos(p.valor_pago) })),
  );

  const grupos: any[] = [];
  for (const s of saques) {
    const valor = centavos(-s.valor);
    const existentes = (vincPorSaque.get(s.id) || []).filter(v => v.entidade_tipo === 'ItemCompra').map(v => ({ pedido: v.entidade_id, valor: centavos(v.valor_alocado), novo: false }));
    const novos = alocacoes.filter(a => a.saque === s.id).map(a => ({ pedido: a.pedido, valor: a.valor, novo: true, modo: a.modo }));
    const linhas = [...existentes, ...novos];
    const pedidos = linhas.map(x => { const p: any = pedidoPorId.get(x.pedido) || {}; return { id: x.pedido, pedido: p.pedido_central_id || p.numero_nota || '—', fornecedor: (p.fornecedor || '').trim(), data: p.data, valor: reais(x.valor), moeda: moedaDe(p), novo: x.novo, evidencia: EVIDENCIA_RE.test(p.fornecedor || ''), paraguai: PARAGUAI_RE.test(p.fornecedor || ''), integral: x.valor >= centavos(p.valor_total) - centavos(p.valor_pago) - (x.novo ? 0 : x.valor) }; });
    const alocado = linhas.reduce((t, x) => t + x.valor, 0);
    const estrangeiro = linhas.filter(x => moedaDe(pedidoPorId.get(x.pedido) || {}) !== 'BRL').reduce((t, x) => t + x.valor, 0);
    let cambio = centavos(s.diferenca_cambio);
    if (novos.length && estrangeiro) cambio = Math.min(valor - alocado, Math.round(estrangeiro * 0.1));
    const sobra = outroModulo.has(s.id) ? 0 : Math.max(0, valor - alocado - cambio);
    const todosEvidencia = pedidos.length > 0 && pedidos.every(p => p.evidencia);
    const variosSaques = novos.some(n => n.modo === 'varios_saques');
    const alta = novos.length > 0 && !ambiguos.has(s.id) && todosEvidencia && (variosSaques || alocado >= valor * 0.5 || estrangeiro > 0);
    const motivo = outroModulo.has(s.id) ? 'Saque já conciliado em outro módulo (folha, despesa…)'
      : !linhas.length ? 'Nenhum pedido Direto/Paraguai ou em dinheiro na janela de −2 a +10 dias'
      : !novos.length ? 'Casamento aplicado anteriormente'
      : ambiguos.has(s.id) ? 'Outra combinação de pedidos fecha o mesmo valor — escolha manual'
      : !todosEvidencia ? 'Pedido sem fornecedor Direto/Paraguai — confirmar que foi pago em dinheiro'
      : !alta ? 'Pedidos cobrem menos da metade do saque — confirmar'
      : variosSaques ? 'Pedido grande pago por vários saques na janela' : 'Fornecedor Direto/Paraguai, soma ≤ saque, datas na janela';
    grupos.push({
      saque: { id: s.id, data: s.data, descricao: s.descricao, valor: reais(valor), versao: s.updated_date },
      classificacao: ROTULO_BUCKET[bucketOriginal(s)], bucket: bucketOriginal(s), outro_modulo: outroModulo.has(s.id),
      pedidos, alocado: reais(alocado), cambio: reais(cambio), sobra: reais(sobra), novos: novos.length,
      confianca: alta ? 'alta' : 'media', estado: !novos.length ? (existentes.length ? 'aplicada' : 'sem_pedido') : alta ? 'proposta' : 'revisao', motivo,
    });
  }

  // Resumo: "depois" considera vínculos aplicados + propostas de alta confiança
  const meses: Record<string, any> = {}, dre: Record<string, any> = {};
  const mes = (d: string) => d.slice(0, 7);
  const zeroMes = (m: string) => meses[m] ||= { mes: m, total_saques: 0, casado_direto: 0, casado_paraguai: 0, diferenca_cambio: 0, sem_compra: 0, pedidos_sem_saque: 0, revisao: 0 };
  const zeroDre = (m: string) => dre[m] ||= { mes: m, antes: { salarios: 0, pro_labore: 0, cmv_caixa: 0, outros: 0 }, depois: { salarios: 0, pro_labore: 0, cmv_caixa: 0, outros: 0 }, cmv_competencia: 0 };
  for (let d = new Date(`${inicio}-01T12:00:00Z`); d.toISOString().slice(0, 7) <= fim; d.setUTCMonth(d.getUTCMonth() + 1)) { zeroMes(d.toISOString().slice(0, 7)); zeroDre(d.toISOString().slice(0, 7)); }
  for (const g of grupos) {
    const m = mes(g.saque.data), r = zeroMes(m), d = zeroDre(m);
    const conta = g.estado === 'aplicada' || g.estado === 'proposta';
    const casado = conta ? g.alocado : g.pedidos.filter((p: any) => !p.novo).reduce((t: number, p: any) => t + p.valor, 0);
    const cambio = conta ? g.cambio : 0;
    r.total_saques += g.saque.valor;
    for (const p of g.pedidos) if (conta || !p.novo) r[p.paraguai ? 'casado_paraguai' : 'casado_direto'] += p.valor;
    r.diferenca_cambio += cambio;
    if (!g.outro_modulo) r.sem_compra += Math.max(0, g.saque.valor - casado - cambio);
    if (g.estado === 'revisao') r.revisao += 1;
    d.antes[g.bucket] += g.saque.valor;
    d.depois[g.bucket] += Math.max(0, g.saque.valor - casado - cambio);
    d.depois.cmv_caixa += casado;
  }
  const pedidosSemSaque = elegiveis.filter((p: any) => saldo.get(p.id)! > 0 && p.data >= dIni && p.data <= dFim);
  for (const p of pedidosSemSaque) if (meses[mes(p.data)]) meses[mes(p.data)].pedidos_sem_saque += reais(saldo.get(p.id)!);
  for (const p of pedidosTodos) if (dre[mes(p.data)] && (p.forma_pagamento === 'dinheiro' || EVIDENCIA_RE.test(p.fornecedor || ''))) dre[mes(p.data)].cmv_competencia += Number(p.valor_total || 0);

  const arred = (o: any) => { for (const k of Object.keys(o)) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 100) / 100; else if (o[k] && typeof o[k] === 'object') arred(o[k]); return o; };
  const listaMeses = Object.values(meses).sort((a: any, b: any) => a.mes.localeCompare(b.mes)).map(arred);
  const soma = (k: string) => listaMeses.reduce((t: number, m: any) => t + m[k], 0);
  const paraguai2026 = (await lerCompleto(db, 'ItemCompra', { fornecedor: { $regex: 'paragu', $options: 'i' } }, ['data_emissao', 'data_vencimento', 'moeda_original', 'taxa_cambio'])).filter((p: any) => (dataPedido(p) || '').startsWith('2026'));
  const exemplos = grupos.filter(g => [5000, 10000].includes(g.saque.valor)).sort((a, b) => b.pedidos.length - a.pedidos.length).slice(0, 3).map(g => g.saque.id);
  const pedidoResumo = (p: any) => ({ id: p.id, pedido: p.pedido_central_id || '—', fornecedor: (p.fornecedor || '').trim(), data: p.data, valor: Number(p.valor_total || 0) - Number(p.valor_pago || 0), paraguai: PARAGUAI_RE.test(p.fornecedor || ''), moeda: moedaDe(p) });

  return arred({
    periodo: { inicio, fim },
    kpis: { total_saques: soma('total_saques'), casado_direto: soma('casado_direto'), casado_paraguai: soma('casado_paraguai'), diferenca_cambio: soma('diferenca_cambio'), sem_compra: soma('sem_compra'), pedidos_sem_saque: soma('pedidos_sem_saque'), revisao: grupos.filter(g => g.estado === 'revisao').length, aplicadas: grupos.filter(g => g.estado === 'aplicada').length, alta: grupos.filter(g => g.estado === 'proposta').length },
    paraguai: { total: paraguai2026.length, com_cambio: paraguai2026.filter((p: any) => moedaDe(p) !== 'BRL' && Number(p.taxa_cambio) > 0).length },
    meses: listaMeses,
    dre: Object.values(dre).sort((a: any, b: any) => a.mes.localeCompare(b.mes)),
    grupos: grupos.sort((a, b) => b.saque.data.localeCompare(a.saque.data)),
    exemplos,
    alocacoes,
    excecoes: {
      saques_sem_compra: grupos.filter(g => g.sobra > 0 && g.estado !== 'proposta').map(g => ({ id: g.saque.id, data: g.saque.data, descricao: g.saque.descricao, sobra: g.sobra, classificacao: g.classificacao })),
      pedidos_sem_saque: pedidosSemSaque.map(pedidoResumo),
      cambio_pendente: pedidosTodos.filter(cambioPendente).map(pedidoResumo),
    },
  });
}