const DIA = 86400000;
const iso = n => new Date(n).toISOString().slice(0, 10);
const ms = data => Date.parse(`${data}T00:00:00Z`);
export const diasEntre = (ini, fim) => (ms(fim) - ms(ini)) / DIA;
export const somarDias = (data, n) => iso(ms(data) + n * DIA);
export const dataValida = data => typeof data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(ms(data)) && iso(ms(data)) === data;

export function somarMeses(data, n) {
  const d = new Date(ms(data));
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const ultimo = new Date(d);
  ultimo.setUTCMonth(ultimo.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(dia, ultimo.getUTCDate()));
  return iso(d.getTime());
}

export function apurarAvos(admissao, desligamento, fim) {
  const anoSaida = Number(desligamento.slice(0, 4));
  const decimoPorAno = {};
  for (let ano = anoSaida; ano <= Number(fim.slice(0, 4)); ano++) {
    let avos = 0;
    for (let mes = 1; mes <= 12; mes++) {
      const primeiro = `${ano}-${String(mes).padStart(2, '0')}-01`;
      const ultimo = somarDias(somarMeses(primeiro, 1), -1);
      if (diasEntre(admissao > primeiro ? admissao : primeiro, fim < ultimo ? fim : ultimo) + 1 >= 15) avos++;
    }
    decimoPorAno[ano] = avos;
  }
  let anos = anoSaida - Number(admissao.slice(0, 4));
  if (somarMeses(admissao, anos * 12) > desligamento) anos--;
  const inicioFerias = somarMeses(admissao, anos * 12);
  const feriasPorPeriodo = {};
  for (let inicio = inicioFerias, indice = anos; inicio <= fim; inicio = somarMeses(admissao, ++indice * 12)) {
    const limite = somarMeses(admissao, (indice + 1) * 12);
    const ate = fim < limite ? fim : somarDias(limite, -1);
    let completos = 0;
    while (completos < 12 && somarMeses(admissao, indice * 12 + completos + 1) <= somarDias(ate, 1)) completos++;
    const fracao = completos < 12 && diasEntre(somarMeses(admissao, indice * 12 + completos), ate) + 1 >= 15;
    feriasPorPeriodo[inicio] = completos + Number(fracao);
  }
  return { anos, decimoPorAno, feriasPorPeriodo };
}