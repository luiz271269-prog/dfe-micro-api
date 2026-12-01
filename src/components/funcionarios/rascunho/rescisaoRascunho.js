import { apurarAvos, dataValida, diasEntre, somarDias } from '@/components/funcionarios/rascunho/rescisaoDatas';
import { formatCurrency } from '@/lib/formatters';

export const CAMPOS_VERBAS = [['saldoSalario','Saldo de salário'],['avisoValor','Aviso prévio'],['feriasVencidas','Férias de períodos completos + 1/3'],['feriasProporcionais','Férias proporcionais + 1/3'],['decimoTerceiro','13º proporcional'],['multaFgts','Multa FGTS'],['outras','Outras verbas'],['descontoBanco','Desconto de banco de horas'],['descontos','Outros descontos']];
export const REVISAO_RESCISAO = 2;
const moeda = n => Math.round(n * 100) / 100;
const informado = v => v !== '' && v != null;
const numero = (v, min = 0, max = Infinity) => Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
const inteiro = (v, max = Infinity) => numero(v, 0, max) && Number.isInteger(Number(v));
const feriasConferiveis = p => informado(p.feriasPendentesDias) && informado(p.feriasDobradasDias);

export function calcularRascunho(p, ajustes) {
  const { dataAdmissao: adm, dataDesligamento: fim, avisoPrevio, tipo } = p;
  if (!dataValida(adm) || !dataValida(fim) || fim < adm || !numero(p.salarioBase, 0.01) || !numero(p.mediaVariaveis ?? 0) || !numero(p.saldoFgts ?? 0) || !numero(p.saldoBanco ?? 0, -Infinity)) return null;
  if (![p.feriasPendentesDias, p.feriasDobradasDias].every(v => !informado(v) || inteiro(v)) || (feriasConferiveis(p) && Number(p.feriasDobradasDias) > Number(p.feriasPendentesDias))) return null;
  const indenizado = avisoPrevio === 'indenizado' && ['sem_justa_causa', 'acordo'].includes(tipo);
  const { anos } = apurarAvos(adm, fim, fim);
  if ((informado(p.feriasPendentesDias) && !inteiro(p.feriasPendentesDias, anos * 30)) || (informado(p.feriasDobradasDias) && !inteiro(p.feriasDobradasDias, Math.max(0, anos - 1) * 30))) return null;
  const diasAviso = indenizado ? Math.min(90, 30 + 3 * anos) : 0;
  const projecao = indenizado ? p.dataProjetada || fim : fim;
  if (!dataValida(projecao) || projecao < fim || projecao > somarDias(fim, diasAviso)) return null;
  const { feriasPorPeriodo, decimoPorAno } = apurarAvos(adm, fim, projecao);
  const diasPadrao = Math.min(30, diasEntre(adm.slice(0, 7) === fim.slice(0, 7) ? adm : `${fim.slice(0, 7)}-01`, fim) + 1);
  const diasSaldo = informado(p.diasSaldoSalario) ? Number(p.diasSaldoSalario) : diasPadrao;
  if (!inteiro(diasSaldo, 30) || diasSaldo > diasPadrao || !Object.values(ajustes).every(v => numero(v))) return null;
  const salario = Number(p.salarioBase), remuneracao = salario + Number(p.mediaVariaveis || 0);
  const pendentes = Number(p.feriasPendentesDias), dobrados = Number(p.feriasDobradasDias);
  const fatorAviso = tipo === 'acordo' ? 0.5 : 1;
  const taxaFgts = tipo === 'sem_justa_causa' ? 40 : tipo === 'acordo' ? 20 : 0;
  const difHoras = Math.max(0, -Number(p.saldoBanco || 0));
  const somaAvos = avos => Object.values(avos).reduce((a, b) => a + b, 0);
  const sugeridas = {
    saldoSalario: moeda(salario / 30 * diasSaldo), avisoValor: moeda(remuneracao / 30 * diasAviso * fatorAviso),
    feriasVencidas: feriasConferiveis(p) ? moeda((pendentes + dobrados) * remuneracao / 30 * 4 / 3) : null,
    feriasProporcionais: tipo === 'justa_causa' ? 0 : moeda(somaAvos(feriasPorPeriodo) / 12 * remuneracao * 4 / 3),
    decimoTerceiro: tipo === 'justa_causa' ? 0 : moeda(somaAvos(decimoPorAno) / 12 * remuneracao),
    multaFgts: moeda(Number(p.saldoFgts || 0) * taxaFgts / 100), outras: 0, descontos: 0,
    descontoBanco: moeda(difHoras * remuneracao / 220),
  };
  const memoria = {
    saldoSalario: `${diasSaldo} dia(s) × salário-base ÷ 30`,
    avisoValor: diasAviso ? `${diasAviso} dias × remuneração ÷ 30${fatorAviso < 1 ? ' × 50%' : ''}` : 'Sem aviso indenizado a receber nesta estimativa.',
    feriasVencidas: feriasConferiveis(p) ? `${pendentes - dobrados} dia(s) simples + ${dobrados} em dobro, sobre ${formatCurrency(remuneracao)} + 1/3` : 'Informe os dias pendentes e os elegíveis à dobra.',
    feriasProporcionais: tipo === 'justa_causa' ? 'Não sugerida neste tipo de rescisão; confira com a contabilidade.' : `${Object.entries(feriasPorPeriodo).map(([inicio,n]) => `${n}/12 desde ${inicio.split('-').reverse().join('/')}`).join(' + ')} × remuneração + 1/3`,
    decimoTerceiro: tipo === 'justa_causa' ? 'Não sugerido neste tipo de rescisão.' : `${Object.entries(decimoPorAno).map(([ano,n]) => `${n}/12 em ${ano}`).join(' + ')} × remuneração`,
    multaFgts: `${taxaFgts}% da base de FGTS informada`,
    descontoBanco: `${difHoras} h × remuneração ÷ 220; confirme se o desconto é aplicável.`,
    outras: 'Informe conforme a memória de cálculo.', descontos: 'Confira tributos, adiantamentos e demais deduções.',
  };
  const verbas = Object.fromEntries(CAMPOS_VERBAS.map(([k]) => [k, informado(ajustes[k]) ? moeda(Number(ajustes[k])) : sugeridas[k]]));
  const bruto = verbas.feriasVencidas == null ? null : moeda(CAMPOS_VERBAS.slice(0, 7).reduce((s,[k]) => s + verbas[k], 0));
  const descontos = moeda(verbas.descontoBanco + verbas.descontos);
  return { sugeridas, verbas, memoria, bruto, descontos, liquido: bruto == null ? null : moeda(bruto - descontos) };
}