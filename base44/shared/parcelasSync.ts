import { normalizarFormaPagamento } from './centralCompras.ts';
export const cents = v => Math.round(Number(v)*100);
export const chave = x => `${x.pedido_central_id}|${cents(x.valor_total)}|${x.data_vencimento}`;
const norm = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const iso = d => d.toISOString().slice(0,10);
function date(v){const s=String(v||'').slice(0,10);return /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&iso(new Date(s))===s?s:'';}
export function selecionar(pedidos, locais, report){
  const vistos=new Set(), numeros=new Map();
  const ativos=pedidos.filter(p=>!/^cancel/.test(norm(p.status))&&!/^cancel/.test(norm(p.status_pagamento))&&!p.cancelado);
  report.cancelados=pedidos.length-ativos.length;
  ativos.sort((a,b)=>Number(locais.has(b.numero_pedido))-Number(locais.has(a.numero_pedido))||String(a.created_date).localeCompare(String(b.created_date))||String(a.id).localeCompare(String(b.id)));
  for(const p of ativos){
    const n=String(p.numero_pedido||'').trim(), f=norm(p.fornecedor_nome||p.fornecedor), d=date(p.data_pedido), v=cents(p.valor_total);
    if(!n||!p.id||!f||!d||!Number.isSafeInteger(v)||v<=0){report.pendencias.push({pedido:n,motivo:'Identificação, data ou valor inválido'});continue;}
    const fingerprint=JSON.stringify([f,v,d]);
    if(vistos.has(fingerprint)){report.duplicados++;continue;}
    vistos.add(fingerprint);
    if(numeros.has(n)){numeros.set(n,null);report.pendencias.push({pedido:n,motivo:'Número reutilizado para pedidos distintos'});continue;}
    numeros.set(n,{...p,numero_pedido:n,data_pedido:d});
  }
  return [...numeros.values()].filter(Boolean);
}
export function planejarParcelas(p, rows, cards, bills){
  const cond=p.condicao_pagamento||p.forma_pagamento||'', n=p.numero_pedido, fornecedor=(p.fornecedor_nome||p.fornecedor).trim();
  const qtd=Number(p.parcelas||cond.match(/\b(\d+)\s*x\b/i)?.[1]||1), total=cents(p.valor_total);
  if(!Number.isInteger(qtd)||qtd<1||qtd>120||total<qtd)return 'Parcelamento inválido';
  if(p.moeda&&p.moeda!=='BRL')return 'Valor em moeda estrangeira';
  const finais=[...new Set(rows.map(r=>r.descricao_produto?.match(/cartão (\d{4}) — parcela/i)?.[1]).filter(Boolean))];
  const indicados=[...new Set([...cond.matchAll(/(?:final\s*|\*{2,}\s*)(\d{4})\b/gi)].map(m=>m[1]))];
  if(p.cartao_final)indicados.push(String(p.cartao_final).trim());
  if(new Set(indicados).size>1)return 'Vários finais informados no pedido';
  const final=indicados[0]||cond.match(/visa\s+(\d{4})\b/i)?.[1];
  const forma=final?'cartao':normalizarFormaPagamento(cond), cartao=forma==='cartao';
  const numero=final||(cartao&&finais.length===1?finais[0]:'');
  const conta=cards.filter(c=>numero&&c.cartao_final===numero);
  const dia=conta.length===1?Number(conta[0].dia_vencimento):0;
  if(cartao&&!numero)return 'Pedido sem final de cartão';
  if(cartao&&!(dia>=1&&dia<=31))return `Final ${numero} sem cadastro único com vencimento`;
  const prazo=date(p.prazo_pagamento);
  if(!cartao&&!prazo)return 'Prazo de pagamento ausente';
  if(!cartao&&forma!=='banco_boleto'&&qtd>1)return 'Parcelamento sem calendário definido';
  const [y,m]=p.data_pedido.split('-').map(Number), unit=Math.round(total/qtd);
  if(total-unit*(qtd-1)<=0)return 'Última parcela inválida';
  const label=cartao?`cartão ${numero}`:forma==='banco_boleto'?'boleto':forma==='banco_pix'?'PIX':cond||'à vista';
  return Array.from({length:qtd},(_,i)=>{
    const mes=m-1+i, venc=cartao?iso(new Date(Date.UTC(y,mes,Math.min(dia,new Date(Date.UTC(y,mes+1,0)).getUTCDate())))):iso(new Date(Date.parse(prazo)+i*30*86400000));
    const valor=(i===qtd-1?total-unit*i:unit)/100;
    const matched=cartao&&conta.length===1?bills.filter(b=>b.conta_cartao_id===conta[0].id&&b.data_vencimento===venc):[];
    return {quitada:matched.length===1&&matched[0].status==='paga_total',item:{pedido_central_id:n,pedido_central_internal_id:p.id,fornecedor,descricao_produto:`Pedido ${n} · ${fornecedor} (${label} — parcela ${i+1}/${qtd})`,data_emissao:p.data_pedido,data_vencimento:venc,valor_total:valor,valor_unitario:valor,forma_pagamento:forma}};
  });
}