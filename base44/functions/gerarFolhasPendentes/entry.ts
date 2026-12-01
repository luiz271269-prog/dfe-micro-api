import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { criarFolhaValidada, impedimentoFolha, queryFuncionario, resolverFuncionario } from '../../shared/folhaRegras.ts';
import { impedimentoAdmissao } from '../../shared/admissaoFuncionario.ts';
import { criarFolhaComSalario, salarioValido } from '../../shared/folhaSalarioConfirmado.ts';

function proximaCompetencia(comp) {
  const [ano, mes] = comp.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default async function(req) {
  try {
    const client = createClientFromRequest(req);
    const user = await client.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
    const body = await req.json();
    if (body.competencia && !/^\d{4}-(0[1-9]|1[0-2])$/.test(body.competencia)) return Response.json({ error: 'Competência inválida.' }, { status: 400 });
    const svc = client.entities;
    const parts = new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
    const hoje = `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}`;
    const competenciaAlvo = body.competencia || proximaCompetencia(hoje);
    const dryRun = body.validate_only === true;
    const confirmacoes = new Map();
    if (body.competencia && !dryRun) {
      if (!Array.isArray(body.salarios) || body.salarios.length > 1000) return Response.json({ error: 'Confirme os salários antes de gerar a folha mensal.' }, { status: 400 });
      for (const item of body.salarios) {
        if (typeof item?.funcionario_id !== 'string' || !item.funcionario_id || confirmacoes.has(item.funcionario_id) || !salarioValido(item.salario_base) || !(item.salario_anterior === null || Number.isFinite(item.salario_anterior))) return Response.json({ error: 'Há salários inválidos ou duplicados na confirmação.' }, { status: 400 });
        confirmacoes.set(item.funcionario_id, item);
      }
    }
    const detalhes = [], erros = [];
    let cursor, avaliados = 0;
    do {
      const page = await svc.Funcionario.filter(body.competencia ? {} : { status: { $in: ['ativo', 'ferias'] } }, { sort: 'id', limit: 50, cursor });
      for (const cadastro of page.items) {
        const func = await resolverFuncionario(svc, { funcionario_id: cadastro.id });
        if (func.id !== cadastro.id) continue;
        avaliados++;
        const query = queryFuncionario(func);
        const modelos = await svc.FolhaPagamento.filter({ ...query, $and: [{ $or: [{ tipo: 'mensal' }, { tipo: { $exists: false } }] }], competencia: { $lt: competenciaAlvo, ...(func.data_admissao ? { $gte: func.data_admissao.slice(0, 7) } : {}) } }, { sort: '-competencia', limit: 1 });
        const modelo = modelos.items[0];
        let comp = body.competencia || (modelo ? proximaCompetencia(modelo.competencia) : competenciaAlvo);
        const planejadas = new Set();
        for (let guarda = 0; comp <= competenciaAlvo && guarda < 12; guarda++, comp = proximaCompetencia(comp)) {
          if (await impedimentoFolha(svc, func, comp)) continue;
          if (await svc.FolhaPagamento.count({ ...query, competencia: comp })) continue;
          const confirmado = confirmacoes.get(func.id);
          if (body.competencia && !dryRun && !confirmado) { erros.push(`Salário de ${func.nome} não confirmado. Reabra a lista.`); continue; }
          const bruto = body.competencia ? confirmado?.salario_base ?? func.salario_base ?? 0 : modelo?.salario_bruto ?? func.salario_base ?? 0;
          const eventos = (modelo?.eventos || []).filter(e => e.recorrente).map(e => ({ ...e }));
          const soma = tipo => eventos.filter(e => e.tipo === tipo).reduce((s, e) => s + (e.valor || 0), 0);
          const nova = { funcionario_id: func.id, funcionario_nome: func.nome, competencia: comp, tipo: 'mensal', salario_bruto: bruto,
            horas_extras: 0, comissao: 0, eventos, status: 'pendente', fgts_valor: modelo?.fgts_valor || 0,
            empresa: func.empresa, origem_compra: 'empresa', tipo_compra: 'folha', gerada_automaticamente: true };
          for (const campo of ['desconto_inss','desconto_irrf','desconto_vt','desconto_vr','outros_descontos']) nova[campo] = modelo?.[campo] || 0;
          const descontos = nova.desconto_inss + nova.desconto_irrf + nova.desconto_vt + nova.desconto_vr + nova.outros_descontos + soma('desconto');
          nova.salario_liquido = Math.round((bruto + soma('provento') - descontos) * 100) / 100;
          planejadas.add(comp);
          if (!dryRun) {
            if (confirmado) {
              try { await criarFolhaComSalario(svc, nova, confirmado.salario_anterior); }
              catch (err) { erros.push(err.message); continue; }
            } else await criarFolhaValidada(svc, nova);
          }
          detalhes.push({ funcionario: func.nome, funcionario_id: func.id, salario_base: func.salario_base ?? null, tipo: 'mensal', competencia: comp, liquido: nova.salario_liquido });
        }
        if (!func.ferias_inicio || impedimentoAdmissao(func, undefined, [func.ferias_inicio, func.ferias_fim].filter(Boolean))) continue;
        if (func.ferias_fim && func.ferias_fim < func.ferias_inicio) continue;
        const compFerias = func.ferias_inicio.slice(0, 7);
        if (body.competencia && compFerias !== body.competencia) continue;
        if (new Date(func.ferias_inicio + 'T00:00:00Z').getTime() - Date.now() > 30 * 86400000) continue;
        if (planejadas.has(compFerias) || await impedimentoFolha(svc, func, compFerias, 'ferias')) continue;
        if (await svc.FolhaPagamento.count({ ...query, competencia: compFerias })) continue;
        const dias = func.ferias_fim ? Math.round((Date.parse(func.ferias_fim) - Date.parse(func.ferias_inicio)) / 86400000) + 1 : 30;
        const valor = Math.round((func.salario_base || 0) / 30 * dias * 4 / 3 * 100) / 100;
        if (valor <= 0) continue;
        if (!dryRun) {
          try { await criarFolhaValidada(svc, { funcionario_id: func.id, competencia: compFerias, tipo: 'ferias', salario_bruto: valor, salario_liquido: valor, status: 'pendente', origem_compra: 'empresa', tipo_compra: 'folha', gerada_automaticamente: true }); }
          catch (err) { if (!body.competencia) throw err; erros.push(`${func.nome}: ${err.message}`); continue; }
        }
        detalhes.push({ funcionario: func.nome, tipo: 'ferias', competencia: compFerias, liquido: valor });
      }
      cursor = page.has_more ? page.next_cursor : null;
    } while (cursor);
    return Response.json({ success: true, mode: dryRun ? 'validation' : 'generation', competencia_alvo: competenciaAlvo, funcionarios_avaliados: avaliados, folhas_geradas: dryRun ? 0 : detalhes.length, folhas_previstas: detalhes.length, detalhes, erros });
  } catch (error) { return Response.json({ error: error.message }, { status: 400 }); }
}