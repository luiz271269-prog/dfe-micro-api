import { GRUPOS_PLANO } from '@/lib/planoContasPadrao';

export const codigoDa = rotulo => String(rotulo || '').match(/^\d+(?:\.\d+)*/)?.[0] || '';
export const nomeSemCodigo = rotulo => String(rotulo || '').replace(/^\d+(?:\.\d+)*\s*[-–—]?\s*/, '').trim();
export const grupoDa = conta => Math.floor(Number(conta.ordem));

// Grupos padrão do plano + grupos criados pelo usuário (eixo "grupo", ordem = número do grupo)
export function gruposDoPlano(itens) {
  const mapa = new Map(GRUPOS_PLANO);
  itens.filter(item => item.eixo === 'grupo').forEach(grupo => mapa.set(Number(grupo.ordem), grupo.rotulo));
  return [...mapa].sort((a, b) => a[0] - b[0]);
}

// Próximos códigos livres no grupo (ex.: 3.09, 3.10) e a ordem correspondente
export function proximosCodigos(contas, numero, quantidade = 1) {
  const usados = contas.filter(conta => grupoDa(conta) === numero).map(conta => Number(codigoDa(conta.rotulo).split('.')[1] || 0));
  let seq = Math.max(0, ...usados);
  return Array.from({ length: quantidade }, () => {
    seq += 1;
    return { codigo: `${numero}.${String(seq).padStart(2, '0')}`, ordem: Number((numero + seq / 100).toFixed(2)) };
  });
}