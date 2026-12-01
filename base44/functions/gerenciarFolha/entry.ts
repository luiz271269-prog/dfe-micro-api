import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { validarNovaFolha, criarFolhaValidada, resolverFuncionario, queryFuncionario, impedimentoFolha, queryTipoFolha } from '../../shared/folhaRegras.ts';
import { impedimentoAdmissao } from '../../shared/admissaoFuncionario.ts';
import { sanitizarImportacao } from '../../shared/importacaoContrato.ts';
import { criarFolhaComSalario } from '../../shared/folhaSalarioConfirmado.ts';

export default async function(req) {
  try {
    const client = createClientFromRequest(req);
    const user = await client.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
    const entities = client.entities;
    const { action, data, id, competencia, cursor, validate_only, salario_anterior } = await req.json();
    if(validate_only)return Response.json({ok:true,sanitizado:sanitizarImportacao('FolhaPagamento',data||{})});
    if (action === 'validar_admissao') {
      if (!data?.funcionario_id) throw new Error('Selecione um funcionário cadastrado.');
      const func = await resolverFuncionario(entities, data);
      const motivo = impedimentoAdmissao(func, data.competencia, data.datas || []);
      if (motivo) throw new Error(motivo);
      return Response.json({ ok: true });
    }
    if (action === 'atualizar_eventos') {
      if (typeof id !== 'string' || !id || !data || typeof data !== 'object') throw new Error('Selecione a folha e informe os eventos.');
      const folha = await entities.FolhaPagamento.get(id);
      const func = await resolverFuncionario(entities, folha);
      const motivo = impedimentoAdmissao(func, folha.competencia);
      if (motivo) throw new Error(motivo);
      const numericos = ['salario_bruto','horas_extras','comissao','desconto_inss','desconto_irrf','desconto_vt','desconto_vr','outros_descontos','salario_liquido'];
      const payload = Object.fromEntries(numericos.filter(k => data[k] !== undefined).map(k => [k, data[k]]));
      if (Object.values(payload).some(v => !Number.isFinite(v))) throw new Error('Valores dos eventos inválidos.');
      if (!Array.isArray(data.eventos) || data.eventos.length > 200 || data.eventos.some(e => !e || typeof e.descricao !== 'string' || !['provento','desconto'].includes(e.tipo) || !Number.isFinite(e.valor))) throw new Error('Eventos da folha inválidos.');
      payload.eventos = data.eventos.map(e => ({ descricao: e.descricao, tipo: e.tipo, valor: e.valor, recorrente: !!e.recorrente }));
      await entities.FolhaPagamento.update(id, payload);
      return Response.json({ ok: true });
    }
    if (action === 'ausentes') {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(competencia || '')) return Response.json({ error: 'Competência inválida.' }, { status: 400 });
      const [ano, mes] = competencia.split('-').map(Number);
      const fim = new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
      const page = await entities.Funcionario.filter({ data_admissao: { $lte: fim }, $or: [{ data_demissao: { $exists: false } }, { data_demissao: '' }, { data_demissao: null }, { data_demissao: { $gte: competencia + '-01' } }] }, { sort: 'nome', limit: 50, cursor });
      const items = [];
      for (let i = 0; i < page.items.length; i += 3) {
        const batch = await Promise.all(page.items.slice(i, i + 3).map(async cadastro => {
          const func = await resolverFuncionario(entities, { funcionario_id: cadastro.id });
          if (func.id !== cadastro.id || await impedimentoFolha(entities, func, competencia)) return null;
          const count = await entities.FolhaPagamento.count({ ...queryFuncionario(func), competencia });
          return count ? null : { id: func.id, nome: func.nome, setor: func.setor, data_admissao: func.data_admissao };
        }));
        items.push(...batch.filter(Boolean));
      }
      return Response.json({ items, has_more: page.has_more, next_cursor: page.next_cursor });
    }
    if (action === 'alterar_competencia') {
      // Altera somente a competência; vínculos, pagamentos, status e valores permanecem intactos.
      if (typeof id !== 'string' || !id) throw new Error('Selecione a folha.');
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(competencia || '')) throw new Error('Competência inválida.');
      const folha = await entities.FolhaPagamento.get(id);
      if (folha.competencia === competencia) throw new Error('A folha já está nesta competência.');
      const func = await resolverFuncionario(entities, folha);
      const motivo = impedimentoAdmissao(func, competencia);
      if (motivo) throw new Error(motivo);
      const existe = await entities.FolhaPagamento.count({ $and: [queryFuncionario(func), { competencia }, queryTipoFolha(folha.tipo)] });
      if (existe) throw new Error('Já existe folha deste funcionário e tipo nesta competência.');
      await entities.FolhaPagamento.update(id, { competencia });
      return Response.json({ ok: true, de: folha.competencia, para: competencia });
    }
    if (['excluir', 'excluir_pos_rescisao'].includes(action)) {
      if (typeof id !== 'string' || !id) return Response.json({ error: 'Selecione a folha.' }, { status: 400 });
      const folha = await entities.FolhaPagamento.get(id);
      const func = await resolverFuncionario(entities, folha);
      const [quantidade, vinculos, sugestoes] = await Promise.all([
        entities.FolhaPagamento.count({ $and: [queryFuncionario(func), { competencia: folha.competencia }, queryTipoFolha(folha.tipo)] }),
        entities.VinculoExtrato.count({ entidade_tipo: 'FolhaPagamento', entidade_id: id }),
        entities.SugestaoConciliacao.count({ entidade_tipo: 'FolhaPagamento', entidade_id: id }),
      ]);
      if (action === 'excluir_pos_rescisao') {
        const motivo = await impedimentoFolha(entities, func, folha.competencia, folha.tipo || 'mensal');
        if (!motivo?.includes('rescisão') || !folha.gerada_automaticamente || (folha.tipo || 'mensal') !== 'mensal') throw new Error('Somente previsões mensais automáticas indevidas após rescisão podem ser excluídas por esta ação.');
      } else if (quantidade < 2) throw new Error('Não há duplicidade: a única folha do mês não pode ser excluída por esta ação.');
      if (folha.status === 'pago' || folha.status === 'adiantamento' || folha.valor_pago > 0 || folha.pagamentos_manuais?.length || folha.lancamento_bancario_id || vinculos || sugestoes) throw new Error('Esta folha possui pagamento ou vínculo de conciliação. Resolva os vínculos antes de excluir.');
      const refs = await Promise.all(['RescisaoFuncionario', 'FeriasFuncionario'].map(async name => {
        const page = await entities[name].filter({ folha_pagamento_id: id }, { limit: 50 });
        if (page.has_more) throw new Error('Há muitos vínculos; revise o cadastro antes de excluir.');
        if (page.items.some(r => r.status === 'paga' || r.valor_pago > 0 || r.lancamento_bancario_id)) throw new Error('Há férias ou rescisão paga vinculada a esta folha.');
        return { name, items: page.items };
      }));
      for (const ref of refs) for (const item of ref.items) await entities[ref.name].update(item.id, { folha_pagamento_id: '' });
      await entities.FolhaPagamento.delete(id);
      return Response.json({ ok: true });
    }
    if (!['validar', 'criar', 'criar_mensal_com_salario'].includes(action) || !data || typeof data !== 'object') return Response.json({ error: 'Operação inválida.' }, { status: 400 });
    if (action === 'validar') { await validarNovaFolha(entities, data); return Response.json({ ok: true }); }
    const fields = ['funcionario_id','funcionario_nome','competencia','tipo','salario_bruto','desconto_inss','desconto_irrf','desconto_vt','desconto_vr','outros_descontos','horas_extras','comissao','eventos','salario_liquido','data_pagamento','valor_pago','forma_pagamento','status','fgts_valor','empresa','origem_compra','tipo_compra'];
    const payload = Object.fromEntries(fields.filter(k => data[k] !== undefined).map(k => [k, data[k]]));
    if (!Number.isFinite(payload.salario_bruto) || !Number.isFinite(payload.salario_liquido) || (payload.eventos && (!Array.isArray(payload.eventos) || payload.eventos.length > 200))) return Response.json({ error: 'Valores da folha inválidos.' }, { status: 400 });
    // Criação de documento não é executor financeiro, nem mesmo fora da tela de importação.
    const dados = sanitizarImportacao('FolhaPagamento', payload);
    const folha = action === 'criar_mensal_com_salario'
      ? await criarFolhaComSalario(entities, dados, salario_anterior)
      : await criarFolhaValidada(entities, dados);
    return Response.json({ ok: true, folha });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }
}