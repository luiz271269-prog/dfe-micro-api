import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { consultarPedidosCentral } from '../../shared/centralComprasConsulta.ts';
import { sincronizarPedidos } from '../../shared/syncPedidosCompra.ts';

export default async function(req) {
  try {
    const client=createClientFromRequest(req),user=await client.auth.me().catch(e=>e.status===401?null:Promise.reject(e));
    if(!user)return Response.json({error:'Não autenticado'},{status:401});
    if(user.role!=='admin')return Response.json({error:'Restrito a administradores'},{status:403});
    const b=await req.json().catch(()=>({})), aplicar=b.acao==='sincronizar'&&b.dry_run!==true;
    const db=client.asServiceRole.entities;
    const fonte=await consultarPedidosCentral();if(!fonte.ok)return Response.json({ok:false,motivo:fonte.motivo},{status:502});
    const controle=db.ControleSyncCompras,token=crypto.randomUUID();let id;
    if(aplicar){const page=await controle.filter({rotina:'cotacoes'},{limit:2});if(page.items.length!==1)throw new Error('Controle de execução ausente ou duplicado');id=page.items[0].id;
      await controle.updateMany({id,ocupado_ate:{$lt:new Date().toISOString()}},{$set:{token,ocupado_ate:new Date(Date.now()+360000).toISOString()}});
      if((await controle.get(id)).token!==token)return Response.json({ok:false,motivo:'Já existe uma sincronização em andamento'},{status:409});}
    try {const resumo=await sincronizarPedidos(db,fonte.data,aplicar);console.info('Sincronização de compras',JSON.stringify(resumo));return Response.json({ok:!resumo.total_pendencias,...resumo},{status:aplicar&&resumo.total_pendencias?422:200});}
    finally{if(id)await controle.updateMany({id,token},{$set:{ocupado_ate:'1970-01-01T00:00:00.000Z',token:''}});}
  } catch(e){console.error('Falha sincronizando pedidos',e);return Response.json({ok:false,motivo:'Falha ao sincronizar pedidos. Consulte o registro de execução.'},{status:500});}
}