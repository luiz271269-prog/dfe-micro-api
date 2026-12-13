export function historico(data){
  const dia=String(data||'').slice(0,10);
  return /^\d{4}-\d\d-\d\d$/.test(dia)&&dia<'2026-10-01'&&Number.isFinite(Date.parse(dia))&&new Date(dia).toISOString().startsWith(dia);
}

export function legadosMigracao(locais, protegido){
  const excluir=[];
  for(const n of ['PC-2026-003','PC-2026-087','PC-2026-088']){
    const rows=locais.get(n)||[];
    const novos=rows.filter(x=>x.descricao_produto?.startsWith(`Pedido ${n} · `)&&/\(.+ — parcela \d+\/\d+\)$/.test(x.descricao_produto));
    if(!novos.length)continue;
    const antigos=rows.filter(x=>x.created_date?.startsWith('2026-09-21')&&x.descricao_produto?.trim()&&!/^Pedido PC-/i.test(x.descricao_produto)&&!protegido(x)&&!x.valor_pago&&x.status_pagamento==='pendente');
    excluir.push(...antigos);
    locais.set(n,rows.filter(x=>!antigos.includes(x)));
  }
  return excluir;
}

export function fecharHistorico(rows,mudancas,r){
  for(const x of rows){
    if(x.status_pagamento==='pago'||x.conciliacao_token||!(x.valor_total>0))continue;
    mudancas.push({x,delta:{status_pagamento:'pago',valor_pago:x.valor_total}});
    r.baixas++;
  }
}