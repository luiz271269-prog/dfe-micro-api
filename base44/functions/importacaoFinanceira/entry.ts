import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { MATRIZ_IMPORTACAO,contratoImportacao,sanitizarImportacao,informacaoPagamento } from '../../shared/importacaoContrato.ts';
import { persistirRegistro,persistirVendas } from '../../shared/importacaoPersistencia.ts';
import { buscarRegistroImportacao,resumoImportacao } from '../../shared/importacaoConferencia.ts';
import { confirmarPropostaImportacao } from '../../shared/importacaoConfirmacao.ts';
import { validarProtecaoImportacao } from '../../shared/importacaoProtecao.ts';
import { permitidosClassificacao,pendenciasClassificacaoCartao,sugerirClassificacaoCartao } from '../../shared/cartaoClassificacaoImportacao.ts';
export default async function(req) {
  try {
    const base44=createClientFromRequest(req),user=await base44.auth.me();
    if(!user)return Response.json({error:'Não autorizado.'},{status:401});
    const b=await req.json(),db=base44.entities;
    if(b.acao==='contrato')return Response.json({matriz:MATRIZ_IMPORTACAO});
    if(user.role!=='admin')return Response.json({error:'Importações e confirmações restritas a administrador.'},{status:403});
    if(b.validate_only){if(b.verificar_protecao)return Response.json(await validarProtecaoImportacao());const m=contratoImportacao(b.tipo||'folha_pagamento');return Response.json({success:true,contrato:m,sanitizado:b.exemplo?sanitizarImportacao(m.entity,b.exemplo):null,informado:b.exemplo?informacaoPagamento(b.exemplo,m):null});}
    // Sugestões da revisão de fatura: só classificações já conferidas e sem conflito no histórico.
    if(b.acao==='sugerir_classificacao'){
      if(!Array.isArray(b.estabelecimentos)||b.estabelecimentos.length>300||b.estabelecimentos.some(n=>typeof n!=='string'||!n||n.length>300))return Response.json({error:'Lista de estabelecimentos inválida.'},{status:400});
      return Response.json({success:true,sugestoes:await sugerirClassificacaoCartao(db,[...new Set(b.estabelecimentos)],await permitidosClassificacao(db,user.role))});
    }
    const arquivoValido=typeof b.file_uri==='string'&&!!b.file_uri&&b.file_uri.length<=1500&&typeof b.file_hash==='string'&&/^[a-f0-9]{64}$/.test(b.file_hash);
    // Guarda o original assim que é anexado, antes de qualquer extração, para importar ou reler depois.
    if(b.acao==='anexar'){
      if(!arquivoValido||/^https?:/i.test(b.file_uri))return Response.json({error:'Arquivo original e hash são obrigatórios.'},{status:400});
      const existente=(await db.ImportBatch.filter({file_hash:b.file_hash,file_uri:{$exists:true}},{limit:1,sort:'-created_date'})).items[0];
      if(existente?.file_uri)return Response.json({success:true,batch:existente,ja_guardado:true});
      const i=b.identificacao||{},tipo=MATRIZ_IMPORTACAO.some(m=>m.tipo===i.tipo)?i.tipo:'nao_identificado',nome=String(b.file_name||'arquivo').slice(0,200);
      const batch=await db.ImportBatch.create({title:`Arquivo anexado · ${nome}`,batch_type:tipo,file_name:nome,file_hash:b.file_hash,file_uri:b.file_uri,status:'anexado',notes:JSON.stringify({anexo:true}),...(b.identificacao?{identificacao:{tipo:String(i.tipo||'').slice(0,60),seguro:i.seguro===true,motivo:String(i.motivo||'').slice(0,500),evidencia:String(i.evidencia||'').slice(0,500)}}:{})});
      return Response.json({success:true,batch});
    }
    if(b.acao==='iniciar'){
      const m=contratoImportacao(b.tipo);
      if(!b.identificacao||(!b.identificacao.seguro&&!b.confirmacao_manual)||b.identificacao.tipo!==b.tipo&&!b.confirmacao_manual)throw new Error('Identifique o arquivo e confirme o tipo antes de persistir.');
      if(typeof b.file_uri!=='string'||!b.file_uri||typeof b.file_hash!=='string'||!/^[a-f0-9]{64}$/.test(b.file_hash))throw new Error('Arquivo original e hash são obrigatórios.');
      // Identidade do cartão impressa na fatura: o servidor recusa gravar em cartão incompatível.
      const ci=b.cartao_identificado&&typeof b.cartao_identificado==='object'?{nome:String(b.cartao_identificado.nome||'').slice(0,120),titular:String(b.cartao_identificado.titular||'').slice(0,120),bandeira:String(b.cartao_identificado.bandeira||'').slice(0,40),final:String(b.cartao_identificado.final||'').replace(/\D/g,'').slice(0,4),fortes:Array.isArray(b.cartao_identificado.fortes)?b.cartao_identificado.fortes.filter(t=>typeof t==='string'&&t.length>=3).slice(0,10).map(t=>t.slice(0,40)):[]}:null;
      const dados={title:`${m.label} · ${String(b.file_name||'arquivo').slice(0,200)}`,batch_type:m.tipo,file_name:String(b.file_name||'').slice(0,200),file_hash:b.file_hash,file_uri:b.file_uri,identificacao:b.identificacao,status:'processing',total_records:Math.max(0,Math.min(10000,Number(b.total_lidos)||0)),notes:JSON.stringify({contrato_versao:1,papel:m.papel,conciliacao:m.conciliacao,ignorados_selecao:Math.max(0,Math.min(10000,Number(b.ignorados_selecao)||0)),...(ci?{cartao_identificado:ci}:{})})};
      // O arquivo guardado ao anexar vira o próprio lote da importação, sem duplicar o histórico.
      const guardado=(await db.ImportBatch.filter({file_hash:b.file_hash,status:'anexado'},{limit:1})).items[0];
      const batch=guardado?{...guardado,...dados,...(await db.ImportBatch.update(guardado.id,dados)),id:guardado.id}:await db.ImportBatch.create(dados);
      return Response.json({success:true,batch});
    }
    if(b.acao==='confirmar')return Response.json(await confirmarPropostaImportacao(base44,user,b));
    if(typeof b.batch_id!=='string'||!b.batch_id)throw new Error('Lote obrigatório.');
    const batch=await db.ImportBatch.get(b.batch_id);contratoImportacao(batch.batch_type);
    if(b.acao==='salvar'){
      if(batch.status!=='processing')throw new Error('Lote já encerrado.');
      const limite = batch.batch_type === 'relatorio_vendas_detalhado' ? 60 : 30;
      if(!Array.isArray(b.registros)||!b.registros.length||b.registros.length>limite||JSON.stringify(b.registros).length>160000)throw new Error(`Envie entre 1 e ${limite} registros por etapa.`);
      if(!['NeuralTec','Liesch'].includes(b.empresa))throw new Error('Empresa da fonte inválida.');
      if(batch.batch_type==='fatura_cartao'){
        // Despesas de cartão só são gravadas com categoria, natureza, quem comprou e tipo de compra.
        const permitidos=await permitidosClassificacao(db,user.role);
        const incompletos=b.registros.filter(r=>r?.__type==='LancamentoCartao'&&pendenciasClassificacaoCartao(r,permitidos).length);
        if(incompletos.length)throw new Error(`${incompletos.length} lançamento(s) sem classificação completa. Ex.: ${String(incompletos[0].estabelecimento||'sem nome').slice(0,80)} — falta ${pendenciasClassificacaoCartao(incompletos[0],permitidos).join(', ')}. Nada foi salvo nesta etapa.`);
      }
      const items=batch.batch_type==='relatorio_vendas_detalhado'?await persistirVendas(base44,batch,b.registros,b):[];
      if(batch.batch_type!=='relatorio_vendas_detalhado')for(const r of b.registros)items.push(await persistirRegistro(base44,batch,r,b));
      return Response.json({success:true,saved:items.length,items});
    }
    if(b.acao==='buscar'){
      const page=await db.RegistroImportacao.filter({import_batch_id:batch.id},{limit:5,sort:'created_date',...(b.cursor?{cursor:b.cursor}:{})});
      for(const item of page.items)await buscarRegistroImportacao(base44,item);
      return Response.json({success:true,has_more:page.has_more,next_cursor:page.next_cursor});
    }
    if(b.acao==='finalizar'){
      let notas:any={};try{notas=JSON.parse(batch.notes||'{}')}catch{}
      const divergencias=[];
      if(batch.batch_type==='fatura_cartao'){
        const docs=await db.RegistroImportacao.filter({import_batch_id:batch.id,entidade_tipo:'FaturaCartao'},{limit:10});
        if(!docs.items.length||docs.has_more)throw new Error('Fatura não identificada para fechamento.');
        for(const item of docs.items){
          const f=await db.FaturaCartao.get(item.entidade_id);
          const a=await db.LancamentoCartao.aggregate({query:{fatura_id:f.id},groupBy:'tipo_linha',sum:'valor'});
          const porTipo=Object.fromEntries((a.rows||[]).map(r=>[r.tipo_linha||'despesa',Number(r.sum_valor)||0]));
          // Pagamentos antecipados/anterior ficam fora da composição quando o total impresso já é líquido.
          // Linhas de tipo indefinido entram na soma até a revisão (não são descartadas).
          const semPagamento=Math.round((((porTipo.despesa||0)+(porTipo.credito||0)+(porTipo.indefinido||0))*100))/100;
          const comPagamento=Math.round(((semPagamento+(porTipo.pagamento||0))*100))/100;
          const somaTotal=Number((await db.LancamentoCartao.aggregate({query:{fatura_id:f.id},sum:'valor'})).rows?.[0]?.sum_valor||0);
          const total=Number(f.valor_total);
          if(![semPagamento,comPagamento,somaTotal].some(v=>Math.abs(v-total)<=0.02)){
            // Divergência só fecha com confirmação explícita e motivo, registrada no lote.
            const motivo=typeof b.divergencia_confirmada?.motivo==='string'?b.divergencia_confirmada.motivo.trim().slice(0,500):'';
            if(motivo.length<3)throw new Error('Composição divergente do total da fatura. Confirme a divergência na revisão, com o motivo, para fechar a importação. Nenhum pagamento foi alterado.');
            divergencias.push({fatura_id:f.id,total,soma_sem_pagamentos:semPagamento,soma_com_pagamentos:comPagamento,soma_todas_linhas:somaTotal,diferenca:Math.round((total-semPagamento)*100)/100,motivo,confirmado_por:user.email||user.id,usuario_id:user.id,confirmado_em:new Date().toISOString()});
          }
        }
      }
      if(divergencias.length)notas.divergencia_confirmada=divergencias;
      const result=await resumoImportacao(db,batch.id);
      await db.ImportBatch.update(batch.id,{status:'completed',...(divergencias.length?{notes:JSON.stringify(notas)}:{}),total_records:result.lidos,success_count:result.criados+result.atualizados,duplicate_count:result.ignorados,error_count:result.erros,...(b.ai_extraction?{ai_extraction:String(b.ai_extraction).slice(0,3000)}:{})});
      return Response.json({success:true,resumo:result});
    }
    if(b.acao==='resumo')return Response.json({success:true,resumo:await resumoImportacao(db,batch.id)});
    if(b.acao==='registros')return Response.json(await db.RegistroImportacao.filter({import_batch_id:batch.id},{limit:20,sort:'created_date',...(b.cursor?{cursor:b.cursor}:{})}));
    throw new Error('Ação inválida.');
  }catch(error){return Response.json({error:error.message},{status:422});}
}