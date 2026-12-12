import { lerCompleto } from './conciliacaoLeitura.ts';
import { cents, chave, selecionar, planejarParcelas } from './parcelasSync.ts';

const ordem=x=>Number(x.descricao_produto?.match(/— parcela (\d+)\/\d+\)$/i)?.[1]||0);
const travado=x=>x.lancamento_bancario_id||x.lancamento_cartao_id||x.conciliacao_token||x.import_batch_id;
async function referencias(db,ids){
  const usados=new Set();
  for(let i=0;i<ids.length;i+=100){
    const q={$in:ids.slice(i,i+100)};
    const grupos=await Promise.all(['VinculoExtrato','VinculoCartao','LancamentoBancario','LancamentoCartao'].map(t=>lerCompleto(db,t,t.startsWith('Vinculo')?{entidade_tipo:'ItemCompra',entidade_id:q}:{item_compra_id:q},[t.startsWith('Vinculo')?'entidade_id':'item_compra_id'])));
    for(const r of grupos.flat())usados.add(r.entidade_id||r.item_compra_id);
  }
  return usados;
}
async function conferir(db, planos){
  const numeros=[...planos.keys()];
  for(let i=0;i<numeros.length;i+=100){
    const lote=numeros.slice(i,i+100), rows=await lerCompleto(db,'ItemCompra',{pedido_central_id:{$in:lote}});
    for(const n of lote){
      const {parcelas,agregado}=planos.get(n), atuais=rows.filter(x=>x.pedido_central_id===n&&x.id!==agregado?.id);
      if(atuais.length!==parcelas.length||parcelas.some(({item,quitada})=>{
        const matches=atuais.filter(x=>chave(x)===chave(item));
        if(matches.length!==1)return true;
        const x=matches[0];return item.forma_pagamento==='cartao'&&(x.status_pagamento!==(quitada?'pago':'pendente')||cents(x.valor_pago)!==(quitada?cents(item.valor_total):0));
      }))throw new Error(`Conferência falhou: ${n}`);
    }
  }
}
export async function sincronizarPedidos(db,pedidos,aplicar,migrar=false){
  const r={modo:aplicar?'aplicado':'simulacao',total_pedidos:pedidos.length,duplicados:0,cancelados:0,pendencias:[],agregados:[],criados:0,atualizados:0,baixas:0,reaberturas:0,removidos:0,centavos_criados:0};
  const [compras,cards,bills]=await Promise.all([lerCompleto(db,'ItemCompra',{pedido_central_id:{$regex:'\\S'}}),lerCompleto(db,'ContaCartao',{}),lerCompleto(db,'FaturaCartao',{},['conta_cartao_id','data_vencimento','status'])]);
  const locais=new Map();
  for(const x of compras){if(!locais.has(x.pedido_central_id))locais.set(x.pedido_central_id,[]);locais.get(x.pedido_central_id).push(x);}
  const ativos=selecionar(pedidos,locais,r), planos=new Map(), novos=[], mudancas=[], excluir=[], baixar=[];
  const refs=await referencias(db,compras.filter(x=>!ordem(x)&&!travado(x)).map(x=>x.id));
  for(const p of ativos){
    const n=p.numero_pedido, rows=locais.get(n)||[], pendente=motivo=>r.pendencias.push({pedido:n,motivo});
    const parcelas=planejarParcelas(p,rows,cards,bills);
    if(typeof parcelas==='string'){pendente(parcelas);continue;}
    if(parcelas.reduce((s,x)=>s+cents(x.item.valor_total),0)!==cents(p.valor_total))throw new Error('Soma de parcelas divergente');
    const cartao=parcelas[0].item.forma_pagamento==='cartao';
    const totais=rows.filter(x=>!ordem(x)&&parcelas.length>1&&cents(x.valor_total)===cents(p.valor_total));
    const agregado=totais[0];
    if(totais.length>1||rows.some(x=>travado(x)||refs.has(x.id)||(!cartao&&(x.status_pagamento==='pago'||x.valor_pago>0)))){pendente('Pagamento ou vínculo preservado');continue;}
    const livres=new Set(rows.filter(x=>x!==agregado)), pares=[];
    for(const [i,{item,quitada}] of parcelas.entries()){
      const disponiveis=[...livres].filter(y=>!parcelas.some(z=>chave(z.item)===chave(y)));
      const x=[...livres].find(y=>chave(y)===chave(item))||disponiveis.find(y=>ordem(y)===i+1)||disponiveis.find(y=>ordem(y)>0)||(parcelas.length===1&&rows.length===1?rows[0]:null);
      if(x)livres.delete(x);
      pares.push({item,quitada,x});
    }
    if(livres.size||pares.some(({item,x})=>rows.some(y=>y!==x&&chave(y)===chave(item)))){pendente('Chave de parcela em conflito');continue;}
    if(agregado){r.agregados.push({pedido:n,parcelas:parcelas.length,total:p.valor_total});if(!migrar)continue;excluir.push(agregado);}
    const antes=novos.length+mudancas.length;
    for(const {item,quitada,x} of pares){
      if(!x){
        novos.push({...item,empresa:agregado?.empresa||'NeuralTec',categoria_produto:agregado?.categoria_produto||'informatica',origem_compra:agregado?.origem_compra||'empresa',tipo_compra:agregado?.tipo_compra||'estoque',quantidade:1,status_pagamento:'pendente',valor_pago:0,...(agregado?.numero_nota?{numero_nota:agregado.numero_nota}:{})});
        if(quitada)baixar.push(item);
        continue;
      }
      const patch={...item};
      if(cartao){patch.status_pagamento=quitada?'pago':'pendente';patch.valor_pago=quitada?item.valor_total:0;
        if(quitada&&x.status_pagamento!=='pago')r.baixas++;
        if(!quitada&&x.status_pagamento==='pago')r.reaberturas++;
      }
      const delta=Object.fromEntries(Object.entries(patch).filter(([k,v])=>x[k]!==v));
      if(Object.keys(delta).length)mudancas.push({x,delta});
    }
    if(agregado||antes!==novos.length+mudancas.length)planos.set(n,{parcelas,agregado});
  }
  r.criados=novos.length;r.centavos_criados=novos.reduce((s,x)=>s+cents(x.valor_total),0);r.atualizados=mudancas.length;r.baixas+=baixar.length;
  if(aplicar){
    for(let i=0;i<novos.length;i+=200)await db.ItemCompra.bulkCreate(novos.slice(i,i+200));
    for(const item of baixar){const {pedido_central_id,data_vencimento,valor_total}=item;await db.ItemCompra.updateMany({pedido_central_id,data_vencimento,valor_total,status_pagamento:'pendente',valor_pago:0},{$set:{status_pagamento:'pago',valor_pago:valor_total}});}
    for(let i=0;i<mudancas.length;i+=4)await Promise.all(mudancas.slice(i,i+4).map(({x,delta})=>db.ItemCompra.updateMany({id:x.id,updated_date:x.updated_date},{$set:delta})));
    await conferir(db,planos);
    if(excluir.length){
      const vinculados=await referencias(db,excluir.map(x=>x.id));
      if(vinculados.size)throw new Error('Novo vínculo encontrado antes da remoção');
      await db.ItemCompra.deleteMany({$or:excluir.map(x=>({id:x.id,updated_date:x.updated_date,pedido_central_id:x.pedido_central_id,valor_total:x.valor_total}))});
      if(await db.ItemCompra.count({id:{$in:excluir.map(x=>x.id)}}))throw new Error('Agregado alterado durante sincronização');
      r.removidos=excluir.length;
    }
  }
  const motivos={};for(const {motivo} of r.pendencias)motivos[motivo]=(motivos[motivo]||0)+1;
  const {pendencias,...resumo}=r;
  return {...resumo,total_pendencias:pendencias.length,motivos,pendencias:pendencias.slice(0,5)};
}