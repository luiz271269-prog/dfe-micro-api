// Casamento pagamento ↔ pedido para a forma "dinheiro (saque)".
// Regra: soma dos pedidos ≤ saque; data do pedido entre −2 e +10 dias do saque;
// um saque paga vários pedidos e vários saques podem pagar um pedido grande.
import { dataMaisDias } from './conciliacaoLeitura.ts';

export const SAQUE_RE = /\bSAQUE\b/i;
export const EVIDENCIA_RE = /direto|paragu/i;
export const PARAGUAI_RE = /paragu/i;
export const centavos = (v: unknown) => Math.round(Number(v || 0) * 100);

export function dataPedido(p: any) {
  const d = [p.data_emissao, p.data_vencimento].find(x => /^\d{4}-\d{2}-\d{2}/.test(String(x || '')));
  return d ? String(d).slice(0, 10) : null;
}
export const moedaDe = (p: any) => String(p.moeda_original || 'BRL').toUpperCase();
export const cambioPendente = (p: any) => moedaDe(p) !== 'BRL' && !(Number(p.taxa_cambio) > 0);

export function pedidoElegivel(p: any) {
  if (p.status_pagamento === 'pago' || p.lancamento_cartao_id) return false;
  if (!['dinheiro', 'nao_definida', null, undefined, ''].includes(p.forma_pagamento)) return false;
  return p.forma_pagamento === 'dinheiro' || EVIDENCIA_RE.test(p.fornecedor || '');
}

type Saque = { id: string; data: string; livre: number };
type Pedido = { id: string; data: string; saldo: number };

export function casarSaques(saques: Saque[], pedidos: Pedido[]) {
  const livre = new Map(saques.map(s => [s.id, s.livre]));
  const saldo = new Map(pedidos.map(p => [p.id, p.saldo]));
  const naJanela = (s: Saque, p: Pedido) => p.data >= dataMaisDias(s.data, -2) && p.data <= dataMaisDias(s.data, 10);
  const porData = (a: any, b: any) => a.data.localeCompare(b.data);
  const alocacoes: { saque: string; pedido: string; valor: number; modo: string }[] = [];
  const ambiguos = new Set<string>();

  // 1) Pedido maior que qualquer saque livre da janela: vários saques pagam o pedido
  for (const p of [...pedidos].sort(porData)) {
    const cands = saques.filter(s => livre.get(s.id)! > 0 && naJanela(s, p)).sort(porData);
    if (cands.length < 2 || cands.some(s => livre.get(s.id)! >= saldo.get(p.id)!)) continue;
    if (cands.reduce((t, s) => t + livre.get(s.id)!, 0) < saldo.get(p.id)!) continue;
    let resta = saldo.get(p.id)!;
    for (const s of cands) {
      const v = Math.min(livre.get(s.id)!, resta);
      if (v <= 0) break;
      alocacoes.push({ saque: s.id, pedido: p.id, valor: v, modo: 'varios_saques' });
      livre.set(s.id, livre.get(s.id)! - v); resta -= v;
    }
    saldo.set(p.id, 0);
  }

  // 2) Um saque paga vários pedidos: maior soma de pedidos que cabe no saque
  for (const s of [...saques].sort(porData)) {
    const cap = livre.get(s.id)!;
    if (cap <= 0) continue;
    const cands = pedidos.filter(p => saldo.get(p.id)! > 0 && saldo.get(p.id)! <= cap && naJanela(s, p)).sort(porData).slice(0, 14);
    if (!cands.length) continue;
    let melhor = 0, mask = 0, empates = 0;
    for (let m = 1; m < (1 << cands.length); m++) {
      let t = 0;
      for (let i = 0; i < cands.length; i++) if (m & (1 << i)) t += saldo.get(cands[i].id)!;
      if (t > cap) continue;
      if (t > melhor) { melhor = t; mask = m; empates = 0; } else if (t === melhor) empates++;
    }
    if (!mask) continue;
    if (empates) ambiguos.add(s.id);
    cands.forEach((p, i) => {
      if (mask & (1 << i)) { alocacoes.push({ saque: s.id, pedido: p.id, valor: saldo.get(p.id)!, modo: 'um_saque' }); saldo.set(p.id, 0); }
    });
    livre.set(s.id, cap - melhor);
  }
  return { alocacoes, ambiguos, livre, saldo };
}