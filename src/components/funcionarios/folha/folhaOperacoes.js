import { gerenciarFolha } from '@/functions/gerenciarFolha';
export async function validarFolha(data) {
  const res = await gerenciarFolha({ action: 'validar', data });
  return res.data;
}
export async function criarFolha(data, confirmacao) {
  const res = await gerenciarFolha(confirmacao ? { action: 'criar_mensal_com_salario', data, salario_anterior: confirmacao.salarioAnterior } : { action: 'criar', data });
  return res.data.folha;
}
export async function validarAdmissaoFuncionario(funcionario, datas = [], competencia) {
  const res = await gerenciarFolha({ action: 'validar_admissao', data: { funcionario_id: funcionario?.id, datas: datas.filter(Boolean), competencia } });
  return res.data;
}
export function erroFolha(error) {
  return error?.response?.data?.error || error.message || 'Não foi possível salvar a folha.';
}