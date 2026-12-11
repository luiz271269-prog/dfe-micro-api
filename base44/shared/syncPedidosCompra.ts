import { normalizarFormaPagamento } from './centralCompras.ts';
const categorias = new Set(['notebook','tablet','smartphone','componente','memoria','armazenamento','periferico','software','rede','outro','informatica']);
function data(v) {
  const d=String(v??'').match(/^(\d{4}-\d\d-\d\d)(?:$|T)/)?.[1];
  if(!d||d.startsWith('0000'))return '';
  const t=Date.parse(d+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d?d:'';
}
export async function sincronizarPedidos(db, pedidos, aplicar) {
  const numeros=new Map(), pendencias=[];
  // A última versão editada governa; desempate estável pelo ID. Nunca soma as cópias.
  for(const p of [...pedidos].sort((a,b)=>String(a.updated_date||a.created_date).localeCompare(String(b.updated_date||b.created_date))||String(a.id).localeCompare(String(b.id)))) {
    const n=String(p.numero_pedido||'').trim();if(!n||!p.id){pendencias.push({pedido:n||'(sem número)',motivo:'Pedido sem identificação'});continue;}numeros.set(n,p);
  }
  let criados=0,atualizados=0,inalterados=0;
  const keys=[...numeros.keys()];
  for(let i=0;i<keys.length;i+=100){
    const lote=keys.slice(i,i+100), locais=new Map();let cursor;
    do{const page=await db.ItemCompra.filter({pedido_central_id:{$in:lote}},{limit:200,...(cursor?{cursor}:{})});for(const x of page.items){const arr=locais.get(x.pedido_central_id)||[];arr.push(x);locais.set(x.pedido_central_id,arr);}if(page.has_more&&!page.next_cursor)throw new Error('Consulta local incompleta');cursor=page.has_more?page.next_cursor:null;}while(cursor);
    const novos=[],alterados=[];
    for(const n of lote){const p=numeros.get(n),rows=locais.get(n)||[];
      if(rows.length>1){pendencias.push({pedido:n,motivo:'Duplicidade no destino'});continue;}
      const x=rows[0], forma=normalizarFormaPagamento(p.condicao_pagamento||p.forma_pagamento), cartao=/cart[aã]o/i.test(p.condicao_pagamento||'')||forma==='cartao';
      const total=Number(p.valor_total),pago=Number(p.valor_pago??0);
      if(p.valor_total==null||p.valor_total===''||!Number.isFinite(total)||total<0||!Number.isFinite(pago)||pago<0){pendencias.push({pedido:n,motivo:'Valor inválido na origem'});continue;}
      const venc=data(p.data_vencimento)||data(p.prazo_pagamento),emissao=data(p.data_pedido)||venc;
      const status=String(p.status_pagamento||'').trim().toLowerCase();
      const patch={pedido_central_internal_id:p.id,status_pagamento:cartao||status==='pago'?'pago':status==='pago_parcial'?'parcial':'pendente',valor_pago:cartao?total:pago};
      if(x){if(Object.entries(patch).some(([k,v])=>x[k]!==v))alterados.push({id:x.id,...patch});else inalterados++;continue;}
      if(!emissao){pendencias.push({pedido:n,motivo:'Sem data de pedido ou vencimento válido'});continue;}
      const cat=String(p.categoria_produto||p.itens?.[0]?.categoria_produto||p.itens?.[0]?.categoria||'').toLowerCase();
      novos.push({...patch,pedido_central_id:n,fornecedor:p.fornecedor_nome||p.fornecedor||'Sem fornecedor informado',descricao_produto:p.itens?.map(it=>it.descricao).filter(Boolean).join('; ').slice(0,1000)||`Pedido ${n}`,data_emissao:emissao,...(venc?{data_vencimento:venc}:{}),categoria_produto:categorias.has(cat)?cat:cat?'outro':'informatica',empresa:'NeuralTec',origem_compra:'empresa',tipo_compra:'estoque',quantidade:1,valor_unitario:total,valor_total:total,forma_pagamento:forma});
    }
    if(aplicar){if(novos.length)await db.ItemCompra.bulkCreate(novos);if(alterados.length)await db.ItemCompra.bulkUpdate(alterados);}
    criados+=novos.length;atualizados+=alterados.length;
  }
  return {modo:aplicar?'aplicado':'simulacao',total_pedidos:pedidos.length,numeros_unicos:keys.length,criados,atualizados,inalterados,total_pendencias:pendencias.length,pendencias:pendencias.slice(0,50)};
}