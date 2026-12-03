import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { simularSaquesPedidos } from '../../shared/saquesPedidosSimulacao.ts';
import { baixarBancoGeral } from '../../shared/baixasBancoGeral.ts';

const MES_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const db = base44.entities;
    const inicio = body.inicio || '2026-01', fim = body.fim || '2026-11';
    if (!MES_RE.test(inicio) || !MES_RE.test(fim) || inicio > fim) return Response.json({ error: 'Período inválido.' }, { status: 400 });

    if (body.acao === 'simular') return Response.json(await simularSaquesPedidos(db, inicio, fim));

    if (body.acao === 'aplicar') {
      const sim = await simularSaquesPedidos(db, inicio, fim);
      const propostas = sim.grupos.filter((g: any) => g.estado === 'proposta');
      const resultado = { saques: 0, vinculos: 0, formas_definidas: 0, erros: [] as string[] };
      for (const g of propostas) {
        let ok = 0;
        for (const p of g.pedidos.filter((x: any) => x.novo)) {
          try {
            const item = await db.ItemCompra.get(p.id);
            if (!item.forma_pagamento || item.forma_pagamento === 'nao_definida') { await db.ItemCompra.update(p.id, { forma_pagamento: 'dinheiro' }); resultado.formas_definidas++; }
            await baixarBancoGeral(db, {
              entidade_tipo: 'ItemCompra', entidade_id: p.id, lancamento_bancario_id: g.saque.id, valor_alocado: p.valor,
              tipo_vinculo: p.integral ? 'pagamento_integral' : 'pagamento_parcial', conciliado_por: 'auto', confianca: 90,
              observacao: `Saque × pedido (dinheiro): ${g.motivo}. Forma anterior: ${item.forma_pagamento || 'vazia'}`,
              usuario_id: user.id, permitir_saque_compra: true,
            });
            ok++; resultado.vinculos++;
          } catch (e) { resultado.erros.push(`${g.saque.data} ${p.pedido}: ${e.message}`); }
        }
        if (ok) {
          resultado.saques++;
          if (g.cambio > 0) await db.LancamentoBancario.update(g.saque.id, { diferenca_cambio: g.cambio });
        }
      }
      return Response.json(resultado);
    }

    if (body.acao === 'informar_cambio') {
      const { item_id, moeda } = body;
      const valorOriginal = Number(body.valor_original), taxa = Number(body.taxa_cambio);
      if (typeof item_id !== 'string' || !['USD', 'PYG'].includes(moeda) || !(valorOriginal > 0) || !(taxa > 0)) return Response.json({ error: 'Informe pedido, moeda (USD ou PYG), valor original e câmbio positivos.' }, { status: 400 });
      const item = await db.ItemCompra.get(item_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!item) return Response.json({ error: 'Pedido não encontrado.' }, { status: 404 });
      if (Number(item.valor_pago || 0) > 0) return Response.json({ error: 'Pedido já tem pagamento vinculado. Desfaça o vínculo antes de alterar o câmbio.' }, { status: 409 });
      const depois = { moeda_original: moeda, valor_original: valorOriginal, taxa_cambio: taxa, cambio_informado_em: new Date().toISOString(), valor_total: Math.round(valorOriginal * taxa * 100) / 100 };
      await db.ItemCompra.update(item_id, depois);
      await db.DecisaoRevisao.create({ chave: `cambio:${item_id}`, detector: 'cambio_saque', modulo: 'Compras', entidade_tipo: 'ItemCompra', entidade_id: item_id, estado: 'aplicada', procedimento_rotulo: 'Câmbio informado manualmente', antes_json: JSON.stringify({ valor_total: item.valor_total, moeda_original: item.moeda_original || 'BRL', taxa_cambio: item.taxa_cambio || null }), depois_json: JSON.stringify(depois), decidido_por: user.email, decidido_em: new Date().toISOString() });
      return Response.json({ success: true, valor_total: depois.valor_total });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}