import { base44 } from '@/api/base44Client';
import { somarMeses } from '@/components/funcionarios/rascunho/rescisaoDatas';

export async function lerHistoricoRescisao(func, data) {
  const pessoa = { $or: [{ funcionario_id: func.id }, { $and: [
    { funcionario_nome: func.nome, empresa: func.empresa },
    { $or: [{ funcionario_id: { $exists: false } }, { funcionario_id: '' }, { funcionario_id: null }] },
  ] }] };
  const ler = async (entidade, ordem, recorte) => {
    const itens = []; let cursor;
    do {
      const p = await base44.entities[entidade].filter({ $and: [pessoa, recorte] }, { sort: ordem, limit: 100, cursor });
      itens.push(...p.items); cursor = p.has_more ? p.next_cursor : null;
    } while (cursor);
    return itens;
  };
  const limiteSuperior = data.slice(0, 7);
  const limiteInferior = somarMeses(`${limiteSuperior}-01`, -11).slice(0, 7);
  const [ferias, folhas, banco] = await Promise.all([
    ler('FeriasFuncionario', '-data_inicio_gozo', { data_inicio_gozo: { $gte: func.data_admissao || '0001-01-01', $lte: data }, status: { $ne: 'cancelada' } }),
    ler('FolhaPagamento', '-competencia', { competencia: { $gte: limiteInferior, $lte: limiteSuperior } }),
    ler('BancoHoras', '-data', { data: { $gte: func.data_admissao || '0001-01-01', $lte: data } }),
  ]);
  const porMes = new Map();
  for (const f of folhas) {
    if ((f.tipo || 'mensal') !== 'mensal') continue;
    const rows = porMes.get(f.competencia) || [];
    rows.push(f); porMes.set(f.competencia, rows);
  }
  const meses = [...porMes.values()].filter(rows => rows.length === 1).map(([f]) => f);
  const total = meses.reduce((s,f) => s + (f.comissao || 0) + (f.horas_extras || 0), 0);
  const saldo = banco.reduce((s,b) => s + (b.tipo === 'credito' ? b.horas || 0 : -(b.horas || 0)), 0);
  return {
    ferias: ferias.length, comprovantes: ferias.filter(f => f.documento_file_uri).length, ultimaFerias: ferias[0]?.data_inicio_gozo,
    mesesMedia: meses.length, duplicadas: porMes.size - meses.length, banco: banco.length,
    media: meses.length ? Math.round(total / meses.length * 100) / 100 : null,
    saldoBanco: banco.length ? Math.round(saldo * 100) / 100 : null,
  };
}