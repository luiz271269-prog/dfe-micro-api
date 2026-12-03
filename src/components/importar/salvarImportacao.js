import { base44 } from '@/api/base44Client';
import { importacaoFinanceira } from '@/functions/importacaoFinanceira';
import { resumirFatura } from '@/lib/faturaComposicao';
import { tokensTexto } from '@/lib/cartaoIdentificacao';
export async function chamarImportacao(payload){const r=await importacaoFinanceira(payload);if(r.data?.error)throw new Error(r.data.error);return r.data;}
export default async function salvarImportacao({tipo,records,file,fileUri,fileHash,identificacao,empresa,rawText,onProgress,batchExistente,cartaoIdentificado,divergenciaConfirmada}){
  const fatura=records.find(r=>r.data.__type==='FaturaCartao')?.data;
  const rows=records.map((r,i)=>({r,i})).filter(({r})=>r.selected).map(({r,i})=>tipo==='boletos_liquidados'?{...r.data,__linha_relatorio:i+1}:r.data);
  let divergencia;
  if(tipo==='fatura_cartao'){
    if(!fatura?.conta_cartao_id)throw new Error('Selecione o cartão explicitamente antes de salvar.');
    const lancs=rows.filter(r=>r.__type==='LancamentoCartao');
    // Pagamentos antecipados/anteriores ficam fora da composição; divergência só segue confirmada.
    const resumo=resumirFatura(lancs,fatura.valor_total);
    if(!resumo.ok){
      if(!divergenciaConfirmada?.motivo||divergenciaConfirmada.diferenca!==resumo.diferenca)throw new Error('A composição não fecha com o total da fatura. Confirme a divergência na revisão antes de salvar.');
      divergencia={motivo:divergenciaConfirmada.motivo};
    }
    if(!rows.some(r=>r.__type==='FaturaCartao'))rows.unshift(fatura);
    // O mesmo documento não pode ser importado para bandeiras diferentes.
    if(fileHash){
      const lotes=await base44.entities.ImportBatch.filter({file_hash:fileHash},{limit:50});
      const ids=lotes.items.map(b=>b.id);
      const importadas=ids.length?await base44.entities.FaturaCartao.filter({import_batch_id:{$in:ids}},{limit:50}):{items:[]};
      const divergente=importadas.items.find(f=>f.conta_cartao_id&&f.conta_cartao_id!==fatura.conta_cartao_id);
      if(divergente){
        const [cartao]=await base44.entities.ContaCartao.filter({id:divergente.conta_cartao_id},undefined,1);
        const nome=cartao?.nome||'outro cartão';
        throw new Error(`Este arquivo já foi importado como fatura do cartão ${nome}. O mesmo documento não pode ser importado para bandeiras diferentes.`);
      }
    }
    // A mesma fatura (mês + valor + vencimento) não pode existir em dois cartões, mesmo vinda de outro arquivo.
    if(fatura.mes_referencia&&Number(fatura.valor_total)>0){
      const mesmas=await base44.entities.FaturaCartao.filter({mes_referencia:fatura.mes_referencia},{limit:50});
      const conflito=(mesmas.items||[]).find(f=>f.conta_cartao_id&&f.conta_cartao_id!==fatura.conta_cartao_id&&Math.abs(Number(f.valor_total||0)-Number(fatura.valor_total))<0.01&&(!fatura.data_vencimento||!f.data_vencimento||String(f.data_vencimento).slice(0,10)===String(fatura.data_vencimento).slice(0,10)));
      if(conflito){
        const [cartao]=await base44.entities.ContaCartao.filter({id:conflito.conta_cartao_id},undefined,1);
        const nome=cartao?.nome||'outro cartão';
        throw new Error(`Esta fatura (${fatura.mes_referencia}) já está lançada no cartão ${nome}. Confirme o cartão correto: a mesma fatura não pode existir em dois cartões.`);
      }
    }
  }
  const lotes = [];
  if (tipo === 'relatorio_vendas_detalhado') {
    const notas = rows.filter(r => r.__type !== 'TituloCobranca');
    for (let i = 0; i < notas.length; i += 30) lotes.push(notas.slice(i, i + 30));
    const grupos = new Map();
    for (const row of rows.filter(r => r.__type === 'TituloCobranca')) {
      const chave = `${row.empresa || empresa}|${String(row.seu_numero).toUpperCase()}`;
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(row);
    }
    let lote = [];
    for (const grupo of grupos.values()) {
      if (grupo.length > 60) throw new Error('Uma nota excede o limite de 60 parcelas por importação. Confira o arquivo.');
      if (lote.length + grupo.length > 60) { lotes.push(lote); lote = []; }
      lote.push(...grupo);
    }
    if (lote.length) lotes.push(lote);
  } else for (let i = 0; i < rows.length; i += 30) lotes.push(rows.slice(i, i + 30));
  const identidadeCartao=cartaoIdentificado?{...cartaoIdentificado,fortes:tokensTexto(`${cartaoIdentificado.nome||''} ${cartaoIdentificado.titular||''}`)}:undefined;
  const batch=batchExistente|| (await chamarImportacao({acao:'iniciar',tipo,file_uri:fileUri,file_hash:fileHash,file_name:file?.name,total_lidos:records.length,ignorados_selecao:Math.max(0,records.length-rows.length),identificacao,cartao_identificado:identidadeCartao,confirmacao_manual:identificacao.tipo!==tipo||!identificacao.seguro})).batch;
  let salvos = 0;
  for (const lote of lotes) {
    onProgress(`Persistindo ${salvos + lote.length} de ${rows.length} sem baixa…`);
    const r = await chamarImportacao({acao:'salvar',batch_id:batch.id,registros:lote,empresa,conta_cartao_id:fatura?.conta_cartao_id,mes_referencia:fatura?.mes_referencia});
    // Cada etapa precisa devolver um registro por linha enviada; nenhuma linha some em silêncio.
    if (r.saved !== lote.length) throw new Error(`Etapa gravou ${r.saved} de ${lote.length} linhas. Importação interrompida antes do fechamento.`);
    salvos += lote.length;
  }
  let ai_extraction='';if(rawText){const file=new File([rawText],`extracao_${batch.id}.json`,{type:'application/json'});ai_extraction=(await base44.integrations.Core.UploadPrivateFile({file})).file_uri;}
  const result=await chamarImportacao({acao:'finalizar',batch_id:batch.id,ai_extraction,...(divergencia?{divergencia_confirmada:divergencia}:{})});
  let buscaErro='';try{let cursor;do{onProgress('Procurando correspondências, sem executar baixas…');const r=await chamarImportacao({acao:'buscar',batch_id:batch.id,cursor});cursor=r.has_more?r.next_cursor:null;}while(cursor);}catch(e){buscaErro=e.message;}
  return {batch,resumo:result.resumo,buscaErro};
}