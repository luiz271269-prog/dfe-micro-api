export const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dataBR = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '—';
export const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const mesBR = m => `${MESES[Number(m.slice(5, 7))]}/${m.slice(2, 4)}`;