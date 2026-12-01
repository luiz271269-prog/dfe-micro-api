import { queryFuncionario, queryTipoFolha, validarNovaFolha } from './folhaRegras.ts';

export function salarioValido(valor) {
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 && valor <= 100000000 && Math.abs(valor * 100 - Math.round(valor * 100)) < 0.00001;
}

export async function criarFolhaComSalario(entities, dados, salarioAnterior) {
  if (dados.tipo !== 'mensal' || !salarioValido(dados.salario_bruto)) throw new Error('Informe um salário-base válido para a folha mensal.');
  const func = await validarNovaFolha(entities, dados);
  const anterior = func.salario_base ?? null;
  if (salarioAnterior !== anterior) throw new Error(`O cadastro de ${func.nome} mudou desde a consulta. Reabra a confirmação.`);
  const novo = dados.salario_bruto;
  const folha = { ...dados, funcionario_id: func.id, funcionario_nome: func.nome, empresa: func.empresa };
  if (anterior === novo) return await entities.FolhaPagamento.create(folha);
  const valorAntigo = anterior === null ? { $or: [{ salario_base: null }, { salario_base: { $exists: false } }] } : { salario_base: anterior };
  const mudanca = await entities.Funcionario.updateMany({ id: func.id, ...valorAntigo }, { $set: { salario_base: novo } });
  if (mudanca.updated !== 1) throw new Error(`O cadastro de ${func.nome} mudou desde a consulta. Reabra a confirmação.`);
  try {
    const salvo = await entities.Funcionario.get(func.id);
    if (salvo.salario_base !== novo) throw new Error(`Não foi possível confirmar o salário cadastral de ${func.nome}.`);
    return await entities.FolhaPagamento.create(folha);
  } catch (erro) {
    try {
      // Uma resposta perdida não prova que a criação falhou; não desfazer o salário se a folha já existe com esse valor.
      const confirmada = await entities.FolhaPagamento.count({ $and: [queryFuncionario(func), queryTipoFolha('mensal'), { competencia: folha.competencia, salario_bruto: novo }] });
      if (!confirmada) await entities.Funcionario.updateMany({ id: func.id, salario_base: novo }, func.salario_base == null ? { $unset: { salario_base: '' } } : { $set: { salario_base: anterior } });
    } catch {
      throw new Error(`Não foi possível concluir a operação de ${func.nome} nem restaurar automaticamente o salário anterior. Confira o cadastro e a folha antes de tentar novamente.`);
    }
    throw erro;
  }
}