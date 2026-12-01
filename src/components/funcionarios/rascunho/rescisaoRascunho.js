import { calcularRescisao } from '@/lib/rescisaoEngine';
import { calcularPeriodosAquisitivos } from '@/lib/feriasEngine';
import { calcularMediaVariaveis, calcularDeficitBancoHoras } from '@/lib/rescisaoRemuneracao';

export const CAMPOS_VERBAS = [['saldoSalario','Saldo de salário'],['avisoValor','Aviso prévio'],['feriasVencidas','Férias vencidas + 1/3'],['feriasProporcionais','Férias proporcionais + 1/3'],['decimoTerceiro','13º proporcional'],['multaFgts','Multa FGTS'],['outras','Outras verbas'],['descontoBanco','Desconto de banco de horas'],['descontos','Outros descontos']];
const moedas = v => Math.round(v * 100) / 100;
export function sugerirParametros(func, data, { ferias, folhas, banco }, admissao = func.data_admissao) {
  const periodos = admissao && data >= admissao ? calcularPeriodosAquisitivos({ ...func, data_admissao: admissao }, ferias.filter(f => f.funcionario_id ? f.funcionario_id === func.id : f.funcionario_nome === func.nome), data).filter(p => !p.emCurso && p.saldo > 0) : [];
  const media = calcularMediaVariaveis(folhas, func, data);
  return { salarioBase: func.salario_base ?? 0, mediaVariaveis: moedas(media.media), dataAdmissao: admissao || '',
    feriasPendentesDias: periodos.reduce((s,p) => s + p.saldo, 0), feriasDobradasDias: periodos.filter(p => p.status === 'vencido').reduce((s,p) => s + p.saldo, 0),
    saldoBanco: moedas(calcularDeficitBancoHoras(banco, func, data, 0).saldo) };
}
export function calcularRascunho(p, ajustes) {
  if (!p.dataAdmissao || !p.dataDesligamento || p.dataAdmissao > p.dataDesligamento || !(Number(p.salarioBase) > 0) || Number(p.feriasDobradasDias) > Number(p.feriasPendentesDias)) return null;
  const c = calcularRescisao({ ...p, salarioBase: Number(p.salarioBase), mediaVariaveis: Number(p.mediaVariaveis), saldoFgts: Number(p.saldoFgts), feriasPendentesDias: Number(p.feriasPendentesDias), feriasDobradasDias: Number(p.feriasDobradasDias) });
  const sugeridas = { ...c, outras: 0, descontos: 0, descontoBanco: moedas(Math.max(0, -Number(p.saldoBanco)) * c.remuneracaoBase / 220) };
  const verbas = Object.fromEntries(CAMPOS_VERBAS.map(([k]) => [k, Number(ajustes[k] ?? sugeridas[k])]));
  const bruto = moedas(CAMPOS_VERBAS.slice(0, 7).reduce((s,[k]) => s + verbas[k], 0));
  const descontos = moedas(verbas.descontoBanco + verbas.descontos);
  return { sugeridas, verbas, bruto, descontos, liquido: moedas(bruto - descontos) };
}