import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { secrets } from 'base44:runtime';
import { eixosDoVinculo, TIPO_POR_ENTIDADE } from '../../shared/classificacaoPadrao.ts';
import { baixarTributo } from '../../shared/tributoBaixa.ts';
import { baixarDespesa } from '../../shared/despesaBaixa.ts';
import { erroDirecao, RECEBIVEIS, recalcularRecebivel } from '../../shared/direcaoFinanceira.ts';
import { baixarBancoGeral } from '../../shared/baixasBancoGeral.ts';
import { bloquearBaixaAutomaticaImportada } from '../../shared/importacaoProtecao.ts';
import { reservarRegistroBaixa,liberarRegistroBaixa } from '../../shared/baixasReserva.ts';
import { carregarRecebimentosExatos, notaAceitaRecebimentoExato } from '../../shared/recebimentosExatos.ts';
import { centavos } from '../../shared/recebimentosExtrato.ts';

/**
 * SERVIÇO CENTRAL DE VÍNCULO (fonte única de verdade da conciliação).
 * Toda baixa — manual ou automática — deve passar por aqui.
 *
 * Garantias:
 *  - Trava de sobrealocação: Σ vínculos ≤ |valor do lançamento|
 *  - Vínculo duplicado bloqueado
 *  - Status da obrigação derivado dos vínculos (baixa E reabertura)
 *  - Cache do lançamento sempre recalculado dos vínculos reais
 *
 * Ações:
 *  { acao:"criar", lancamento_bancario_id, entidade_tipo, entidade_id, valor_alocado, tipo_vinculo?, observacao?, conciliado_por?, confianca? }
 *  { acao:"remover", vinculo_id }
 *  { acao:"recalcular", lancamento_bancario_id }
 */

// Configuração de baixa por tipo de obrigação: valor devido, tolerância e status
const OBRIGACOES = {
  ItemCompra: { devido: r => r.valor_total || 0, tol: 0.01, pago: 'pago', aberto: 'pendente', campos: (data, cobre, soma) => ({ status_pagamento: cobre ? 'pago' : soma > 0 ? 'parcial' : 'pendente', valor_pago: soma }) },
  FolhaPagamento:     { devido: r => r.salario_liquido || 0, tol: 50,  pago: 'pago',       aberto: 'pendente',  campos: (data, cobre) => cobre ? { status: 'pago', data_pagamento: data } : { status: 'pendente', data_pagamento: null } },
  DespesaOperacional: { devido: r => r.valor || 0,           tol: 0.5, pago: 'pago',       aberto: 'pendente',  campos: (data, cobre) => cobre ? { status: 'pago' } : { status: 'pendente' } },
  Tributo:            { devido: r => r.valor_original || 0,  tol: 0.5, pago: 'pago',       aberto: 'a_vencer',  campos: (data, cobre, soma) => cobre ? { status: 'pago', data_pagamento: data, valor_pago: soma } : { status: 'a_vencer', data_pagamento: null, valor_pago: soma } },
  FaturaCartao:       { devido: r => r.valor_total || 0,     tol: 1,   pago: 'paga_total', aberto: 'aberta',    campos: (data, cobre, soma) => cobre ? { status: 'paga_total', data_pagamento: data, valor_pago: soma } : { status: 'aberta', data_pagamento: null, valor_pago: soma } },
  TituloCobranca:     { devido: r => r.valor_titulo || 0,    tol: 0.5, pago: 'pago',       aberto: 'em_aberto', campos: (data, cobre, soma) => cobre ? { status: 'pago', data_pagamento: data, valor_pago: soma } : { status: 'em_aberto', valor_pago: soma } },
};

export default async function(req) {
  const reservas=[];let dbReservas;
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    const internoOk = !!body?.internal_token && body.internal_token === secrets.get('NEXUS_HUB_TOKEN');
    if (!internoOk) {
      const user = await base44.auth.me().catch(() => null);
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      body.usuario_id = user.id;
      if (user.role !== 'admin') {
        if (body.acao !== 'criar' || body.entidade_tipo !== 'Tributo') return Response.json({ error: 'Forbidden' }, { status: 403 });
        const [guia, banco] = await Promise.all([base44.entities.Tributo.get(body.entidade_id), base44.entities.LancamentoBancario.get(body.lancamento_bancario_id)]);
        if (guia.created_by_id !== user.id || banco.created_by_id !== user.id) return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const svc = base44.asServiceRole.entities;dbReservas=svc;
    if (body?.validate_only) return Response.json({ success: true, mode: 'validation', regra: body.regra ? { erro: erroDirecao(body.regra.lancamento, body.regra.entidade_tipo, body.regra.tipo_vinculo) } : null });
    let recebimentoExato;
    if (body.acao === 'criar') {
      const automatico = body.conciliado_por === 'auto' || internoOk;
      const exato = body.recebimento_exato === true && body.entidade_tipo === 'TituloCobranca' && body.conciliado_por === 'auto';
      if (automatico && RECEBIVEIS.includes(body.entidade_tipo) && !exato) return Response.json({ error: 'Baixa automática de recebível exige correspondência bancária exata e única.' }, { status: 409 });
      // Para recebíveis importados, somente este caminho revalida a autorização de baixa exata sob reserva.
      if (!exato) await bloquearBaixaAutomaticaImportada(svc,body);
      if(RECEBIVEIS.includes(body.entidade_tipo)&&body.lancamento_bancario_id&&body.entidade_id){
        const banco=await reservarRegistroBaixa(svc,'LancamentoBancario',body.lancamento_bancario_id,body.versao_banco);reservas.push({tipo:'LancamentoBancario',id:body.lancamento_bancario_id,token:banco.token});
        const doc=await reservarRegistroBaixa(svc,body.entidade_tipo,body.entidade_id,body.versao_documento);reservas.push({tipo:body.entidade_tipo,id:body.entidade_id,token:doc.token});
      }
      if (!body.lancamento_bancario_id || !body.entidade_id || !body.entidade_tipo || !Number.isFinite(body.valor_alocado) || body.valor_alocado <= 0) return Response.json({ error: 'Informe lançamento, destino e valor positivo.' }, { status: 400 });
      const banco = await svc.LancamentoBancario.get(body.lancamento_bancario_id);
      const erro = erroDirecao(banco, body.entidade_tipo, body.tipo_vinculo);
      if (erro) return Response.json({ error: erro }, { status: 422 });
      const destino = await svc[body.entidade_tipo].get(body.entidade_id);
      if (!destino) return Response.json({ error: 'Documento de origem não encontrado.' }, { status: 404 });
      if (body.entidade_tipo === 'MovimentoFinanceiro' && Math.sign(Number(destino.valor)) !== Math.sign(Number(banco.valor))) return Response.json({ error: 'Movimento financeiro tem direção incompatível com o extrato.' }, { status: 422 });
      if (exato) {
        if (!banco.data || centavos(body.valor_alocado) !== centavos(banco.valor)) return Response.json({ error: 'Valor do crédito divergente.' }, { status: 409 });
        let nota;
        if (destino.nota_fiscal_id) {
          const n = await reservarRegistroBaixa(svc, 'NotaFiscal', destino.nota_fiscal_id);
          nota = n.registro;
          reservas.push({ tipo: 'NotaFiscal', id: destino.nota_fiscal_id, token: n.token });
        }
        const [{ pares }, bancoLinks, tituloLinks, notaLinks, totais] = await Promise.all([
          carregarRecebimentosExatos(svc, banco.data),
          svc.VinculoExtrato.count({ lancamento_bancario_id: banco.id }),
          svc.VinculoExtrato.count({ entidade_tipo: 'TituloCobranca', entidade_id: destino.id }),
          nota ? svc.VinculoExtrato.count({ entidade_tipo: 'NotaFiscal', entidade_id: nota.id }) : 0,
          nota ? svc.TituloCobranca.aggregate({ query: { nota_fiscal_id: nota.id }, sum: ['valor_pago'] }) : null,
        ]);
        recebimentoExato = pares.find(({ c, t }) => c.id === banco.id && t.id === destino.id);
        if (!recebimentoExato || bancoLinks || tituloLinks || notaLinks || (nota && !notaAceitaRecebimentoExato(nota, destino, banco, Math.max(nota.valor_recebido || 0, totais?.rows[0]?.sum_valor_pago || 0)))) {
          return Response.json({ error: 'Recebimento não é mais elegível à baixa automática. Mantido para revisão.' }, { status: 409 });
        }
        body.valor_alocado = centavos(banco.valor) / 100;
        body.tipo_vinculo = 'recebimento_integral';
        body.confianca = 100;
        body.observacao = `Baixa automática: crédito e parcela exatos e únicos${recebimentoExato.e ? ` · Evidência ${recebimentoExato.e.id}` : ''}.`;
      } else if (body.entidade_tipo === 'TituloCobranca' && destino.nota_fiscal_id) await svc.NotaFiscal.get(destino.nota_fiscal_id);
      if (body.entidade_tipo === 'NotaFiscal' && await svc.TituloCobranca.count({ nota_fiscal_id: destino.id }) > 0) return Response.json({ error: 'Concilie a parcela da nota para evitar recebimento em duplicidade.' }, { status: 409 });
      if (RECEBIVEIS.includes(body.entidade_tipo)) {
        const total = await svc.VinculoExtrato.aggregate({ query: { entidade_tipo: body.entidade_tipo, entidade_id: destino.id }, sum: 'valor_alocado' });
        const devido = Number(destino.valor_titulo ?? destino.valor_total ?? 0);
        const manual = (destino.pagamentos_manuais || []).reduce((s, p) => s + Number(p.valor || 0), 0);
        if (Number(total.rows[0]?.sum_valor_alocado || 0) + manual + body.valor_alocado > devido + 0.01) return Response.json({ error: 'Valor excede o saldo do recebível.' }, { status: 422 });
        if (!banco.data) return Response.json({ error: 'Crédito sem data de contabilização.' }, { status: 422 });
      }
    }
    if (body.acao === 'criar' && ['ItemCompra','FolhaPagamento','FaturaCartao','ObraReforma'].includes(body.entidade_tipo)) return Response.json(await baixarBancoGeral(svc, body));
    if (body.acao === 'criar' && body.entidade_tipo === 'Tributo') return Response.json(await baixarTributo(svc, body));
    if (body.acao === 'criar' && body.entidade_tipo === 'DespesaOperacional') return Response.json(await baixarDespesa(svc, body));
    if (body.acao === 'remover' && body.vinculo_id) {
      const vinculo = await svc.VinculoExtrato.get(body.vinculo_id);
      if (['ItemCompra','FolhaPagamento','FaturaCartao','ObraReforma'].includes(vinculo.entidade_tipo)) return Response.json(await baixarBancoGeral(svc, body));
      if (vinculo.entidade_tipo === 'Tributo') return Response.json(await baixarTributo(svc, body));
      if (vinculo.entidade_tipo === 'DespesaOperacional') return Response.json(await baixarDespesa(svc, body));
    }

    async function recalcularCache(lancId) {
      if (!lancId) return null;
      const [lanc] = await svc.LancamentoBancario.filter({ id: lancId });
      if (!lanc) return null;
      const vinculos = await svc.VinculoExtrato.filter({ lancamento_bancario_id: lancId });
      const valorConc = Math.round(vinculos.reduce((s, v) => s + (v.valor_alocado || 0), 0) * 100) / 100;
      const valorAbs = Math.abs(lanc.valor || 0);
      let status = 'nao_conciliado';
      if (vinculos.length > 0) status = valorConc >= valorAbs - 0.5 ? 'conciliado' : 'parcial';
      if (lanc.status_conciliacao === 'ignorar') status = 'ignorar';
      await svc.LancamentoBancario.update(lancId, {
        status_conciliacao: status,
        vinculos_count: vinculos.length,
        valor_conciliado: valorConc,
      });
      return { status, vinculos_count: vinculos.length, valor_conciliado: valorConc };
    }

    // Deriva o status da obrigação a partir dos vínculos reais (baixa e reabertura)
    async function recalcularObrigacao(entidadeTipo, entidadeId, dataPagamento) {
      if (RECEBIVEIS.includes(entidadeTipo)) return await recalcularRecebivel(svc, entidadeTipo, entidadeId);
      const cfg = OBRIGACOES[entidadeTipo];
      if (!cfg) return null; // tipos sem baixa automática (ObraReforma, NotaFiscal, ...)
      const [reg] = await svc[entidadeTipo].filter({ id: entidadeId });
      if (!reg) return null;
      const vincs = await svc.VinculoExtrato.filter({ entidade_tipo: entidadeTipo, entidade_id: entidadeId });
      const soma = Math.round(vincs.filter(v => v.tipo_vinculo !== 'adiantamento')
        .reduce((s, v) => s + (v.valor_alocado || 0), 0) * 100) / 100;
      const devido = cfg.devido(reg);
      const cobre = soma > 0 && devido - soma <= cfg.tol;
      const statusAtual = reg.status;
      const alvo = cobre ? cfg.pago : cfg.aberto;
      if (statusAtual !== alvo || entidadeTipo === 'Tributo' || entidadeTipo === 'FaturaCartao' || entidadeTipo === 'TituloCobranca') {
        await svc[entidadeTipo].update(entidadeId, cfg.campos(dataPagamento || null, cobre, soma));
      }
      return { soma, devido, status: alvo };
    }

    if (body.acao === 'criar') {
      const { lancamento_bancario_id, entidade_tipo, entidade_id, valor_alocado, tipo_vinculo, observacao, conciliado_por, confianca } = body;
      if (!lancamento_bancario_id || !entidade_tipo || !entidade_id || valor_alocado == null) {
        return Response.json({ error: 'Faltam parâmetros: lancamento_bancario_id, entidade_tipo, entidade_id, valor_alocado' }, { status: 400 });
      }

      const [lanc] = await svc.LancamentoBancario.filter({ id: lancamento_bancario_id });
      if (!lanc) return Response.json({ error: 'Lançamento não encontrado' }, { status: 404 });

      const vincsAtuais = await svc.VinculoExtrato.filter({ lancamento_bancario_id });
      const tiposExclusivos = new Set(['estoque', 'despesas', 'impostos', 'folha', 'obras', 'pro_labore']);
      const tipoDestino = TIPO_POR_ENTIDADE[entidade_tipo];
      if (tiposExclusivos.has(tipoDestino) && lanc.tipo_compra && lanc.tipo_compra !== tipoDestino) {
        return Response.json({ error: `Conciliação bloqueada: o extrato está classificado como ${lanc.tipo_compra} e este módulo aceita apenas ${tipoDestino}` }, { status: 409 });
      }
      const destinoConflitante = vincsAtuais.find(v => {
        const tipoAtual = TIPO_POR_ENTIDADE[v.entidade_tipo];
        return tiposExclusivos.has(tipoAtual) && tiposExclusivos.has(tipoDestino) && tipoAtual !== tipoDestino;
      });
      if (destinoConflitante) {
        return Response.json({ error: 'Conciliação bloqueada: este lançamento já pertence a outro módulo financeiro' }, { status: 409 });
      }

      // Vínculo duplicado
      if (vincsAtuais.some(v => v.entidade_tipo === entidade_tipo && v.entidade_id === entidade_id)) {
        return Response.json({ error: 'Vínculo já existe', vinculo_id: vincsAtuais.find(v => v.entidade_tipo === entidade_tipo && v.entidade_id === entidade_id).id }, { status: 409 });
      }

      // Trava de sobrealocação (v2)
      const jaAlocado = vincsAtuais.reduce((s, v) => s + (v.valor_alocado || 0), 0);
      console.log(`[trava] jaAlocado=${jaAlocado} novo=${Math.abs(valor_alocado)} teto=${Math.abs(lanc.valor || 0)}`);
      const valorNovo = Math.abs(valor_alocado);
      const teto = Math.abs(lanc.valor || 0);
      if (jaAlocado + valorNovo > teto + 0.01) {
        return Response.json({
          error: `Sobrealocação bloqueada: já alocado R$${jaAlocado.toFixed(2)} + novo R$${valorNovo.toFixed(2)} > teto R$${teto.toFixed(2)} do lançamento`,
        }, { status: 422 });
      }

      // Classificação unificada herdada da origem (fonte única de totalização)
      const [origemReg] = await svc[entidade_tipo].filter({ id: entidade_id });
      const eixos = eixosDoVinculo(origemReg, entidade_tipo, lanc);

      const novo = await svc.VinculoExtrato.create({
        lancamento_bancario_id,
        entidade_tipo,
        entidade_id,
        valor_alocado: valorNovo,
        ...eixos,
        tipo_vinculo: tipo_vinculo || (RECEBIVEIS.includes(entidade_tipo) ? 'recebimento_parcial' : 'pagamento_integral'),
        conciliado_por: conciliado_por || (internoOk ? 'auto' : 'manual'),
        confianca: confianca ?? 100,
        observacao: observacao || '',
      });

      const cache = await recalcularCache(lancamento_bancario_id);
      const obrigacao = await recalcularObrigacao(entidade_tipo, entidade_id, lanc.data);
      if (recebimentoExato?.e) await svc.EvidenciaFinanceira.updateMany({ id: recebimentoExato.e.id, estado: 'pendente', updated_date: recebimentoExato.e.updated_date }, { $set: {
        estado: 'confirmada', entidade_tipo, entidade_id, lancamento_bancario_id, vinculo_id: novo.id,
        motivo: body.observacao, confirmada_por: 'auto', confirmada_em: new Date().toISOString(),
      } });
      return Response.json({ success: true, vinculo: novo, cache, obrigacao });
    }

    if (body.acao === 'remover') {
      const { vinculo_id } = body;
      if (!vinculo_id) return Response.json({ error: 'Falta vinculo_id' }, { status: 400 });
      const [v] = await svc.VinculoExtrato.filter({ id: vinculo_id });
      if (!v) return Response.json({ error: 'Vínculo não encontrado' }, { status: 404 });
      await svc.VinculoExtrato.delete(vinculo_id);
      const cache = await recalcularCache(v.lancamento_bancario_id);
      const obrigacao = await recalcularObrigacao(v.entidade_tipo, v.entidade_id, null);
      return Response.json({ success: true, cache, obrigacao });
    }

    if (body.acao === 'recalcular') {
      const cache = await recalcularCache(body.lancamento_bancario_id);
      return Response.json({ success: true, cache });
    }

    return Response.json({ error: 'acao inválida — use criar | remover | recalcular' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  } finally {for(const r of reservas.reverse())await liberarRegistroBaixa(dbReservas,r.tipo,r.id,r.token);}
}