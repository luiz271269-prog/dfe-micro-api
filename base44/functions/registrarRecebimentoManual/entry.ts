import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { reservarRegistroBaixa, liberarRegistroBaixa } from '../../shared/baixasReserva.ts';
import { auditarBaixa, concluirBaixa, gravarCondicionalBaixa } from '../../shared/baixasDeclaradas.ts';
import { recalcularRecebivel } from '../../shared/direcaoFinanceira.ts';

const MEIOS = ['cobranca', 'pix', 'deposito', 'cartao', 'transferencia', 'dinheiro', 'cheque'];
const SEM_CONTA = ['dinheiro', 'cheque'];
const CAMPOS = ['valor_pago', 'status', 'data_pagamento', 'lancamento_bancario_id', 'pagamentos_manuais'];
const estado = r => Object.fromEntries(CAMPOS.map(k => [k, r[k] ?? null]));
const centavos = v => Math.round(Number(v || 0) * 100);

// Recebimento manual de um título: registra meio, data, conta e valor sem criar vínculo com o extrato.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Recebimento manual restrito a administrador.' }, { status: 403 });

    const b = await req.json().catch(() => ({}));
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    const conta = String(b.conta_bancaria || '').trim().slice(0, 160), descricao = String(b.descricao || '').trim().slice(0, 500);
    const erro = typeof b.titulo_id !== 'string' || !b.titulo_id ? 'Título não informado.'
      : typeof b.pedido_id !== 'string' || !b.pedido_id || b.pedido_id.length > 80 ? 'Identificação da operação inválida.'
      : typeof b.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.data) || !Number.isFinite(Date.parse(b.data)) || b.data > hoje ? 'Informe a data do recebimento, não futura.'
      : !MEIOS.includes(b.meio) ? 'Informe o meio de recebimento.'
      : typeof b.valor !== 'number' || !Number.isFinite(b.valor) || centavos(b.valor) <= 0 ? 'Informe um valor recebido positivo.'
      : !SEM_CONTA.includes(b.meio) && !conta ? 'Informe a conta bancária do recebimento.'
      : descricao.length < 10 ? 'Informe a justificativa (mínimo 10 caracteres).' : null;
    if (erro) return Response.json({ error: erro }, { status: 400 });

    const db = base44.asServiceRole.entities;
    const existe = await db.TituloCobranca.get(b.titulo_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!existe) return Response.json({ error: 'Título não encontrado.' }, { status: 404 });
    if ((existe.pagamentos_manuais || []).some(p => p.id === b.pedido_id)) return Response.json({ success: true, repetido: true });

    const reserva = await reservarRegistroBaixa(db, 'TituloCobranca', b.titulo_id);
    try {
      const r = reserva.registro, valor = centavos(b.valor) / 100;
      const saldo = centavos(r.valor_titulo) - centavos(r.valor_pago);
      if (r.status === 'pago' || centavos(valor) > saldo) return Response.json({ error: 'Valor supera o saldo em aberto ou o título já está quitado.' }, { status: 422 });
      const pagamento = { id: b.pedido_id, data: b.data, valor, forma: b.meio, ...(SEM_CONTA.includes(b.meio) ? {} : { conta_bancaria: conta }), descricao, registrado_em: new Date().toISOString(), usuario_id: user.id };
      const audit = await auditarBaixa(base44, user, 'TituloCobranca', r.id, 'recebimento_manual', b.pedido_id, descricao, estado(r), pagamento);
      try {
        await gravarCondicionalBaixa(db, 'TituloCobranca', r, { pagamentos_manuais: [...(r.pagamentos_manuais || []), pagamento] });
        const total = await recalcularRecebivel(db, 'TituloCobranca', r.id);
        const depois = await db.TituloCobranca.get(r.id);
        await concluirBaixa(base44, audit, estado(depois));
        return Response.json({ success: true, valor_pago: total.soma, saldo: Math.max(0, (centavos(total.devido) - centavos(total.soma)) / 100), quitado: depois.status === 'pago' });
      } catch (error) { await concluirBaixa(base44, audit, null, error); throw error; }
    } finally { await liberarRegistroBaixa(db, 'TituloCobranca', b.titulo_id, reserva.token); }
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}