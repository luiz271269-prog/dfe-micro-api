const DIA = 86400000;
const iso = date => date.toISOString().slice(0, 10);
const data = value => new Date(`${value}T00:00:00Z`);
const diasEntre = (a, b) => (data(b) - data(a)) / DIA;
export const hojeFerias = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());

function aniversario(admissao, anos) {
  const [ano, mes, dia] = admissao.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(ano + anos, mes, 0)).getUTCDate();
  return iso(new Date(Date.UTC(ano + anos, mes - 1, Math.min(dia, ultimoDia))));
}

export const pertenceAoFuncionario = (f, func) => f.funcionario_id ? f.funcionario_id === func.id : f.funcionario_nome === func.nome && (!f.empresa || f.empresa === func.empresa);

export const correspondeAoPeriodo = (registro, periodo) => registro.periodo_aquisitivo_inicio === periodo.inicio && [periodo.fim, periodo.adquiridoEm].includes(registro.periodo_aquisitivo_fim);

export function feriasPorPeriodo(func, registros, hoje = hojeFerias()) {
  const periodos = [];
  for (let n = 0; func?.data_admissao && aniversario(func.data_admissao, n) <= hoje; n++) {
    const inicio = aniversario(func.data_admissao, n);
    const adquiridoEm = aniversario(func.data_admissao, n + 1);
    const fim = iso(new Date(data(adquiridoEm).getTime() - DIA));
    const limite = iso(new Date(data(aniversario(func.data_admissao, n + 2)).getTime() - DIA));
    periodos.push({ inicio, fim, adquiridoEm, limite, emCurso: adquiridoEm > hoje, gozados: 0, vendidos: 0, programados: 0, registros: [] });
  }
  const validos = registros.filter(r => r.status !== 'cancelada' && pertenceAoFuncionario(r, func));
  const semPeriodo = [];
  for (const r of validos) {
    const periodo = periodos.find(p => correspondeAoPeriodo(r, p) && r.data_inicio_gozo >= p.adquiridoEm);
    if (!periodo) { semPeriodo.push(r); continue; }
    const dias = Math.max(0, Number(r.dias_gozo) || 0);
    const gozados = r.data_inicio_gozo > hoje ? 0 : Math.min(dias, diasEntre(r.data_inicio_gozo, hoje) + 1);
    periodo.gozados += gozados;
    periodo.programados += dias - gozados;
    periodo.vendidos += Math.max(0, Number(r.dias_abono) || 0);
    periodo.registros.push(r);
  }
  for (const p of periodos) {
    p.saldo = p.emCurso ? null : Math.max(0, 30 - p.gozados - p.vendidos);
    p.disponivel = Math.max(0, 30 - p.gozados - p.programados - p.vendidos);
    p.divergente = p.gozados + p.programados + p.vendidos > 30 || p.vendidos > 10;
  }
  const pendentes = periodos.filter(p => !p.emCurso && p.saldo > 0);
  const diasParaLimite = pendentes.length ? diasEntre(hoje, pendentes[0].limite) : null;
  return { periodos, semPeriodo, pendentes, diasParaLimite, validos };
}