import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import PapelArquivo from '@/components/importar/PapelArquivo';
import AcoesLoteImportacao from '@/components/importar/AcoesLoteImportacao';
import { arquivoDoLote } from '@/lib/papelImportacao';
export default function HistoricoImportacaoLinha({batch,tipos,onReler,onReverter,onResultado,busy}) {
  const [erro,setErro]=useState(''),arquivo=arquivoDoLote(batch),disponivel=!!(arquivo.uri||arquivo.url);
  async function abrir(){const janela=window.open('','_blank');try{const url=arquivo.uri?(await base44.integrations.Core.CreateFileSignedUrl({file_uri:arquivo.uri})).signed_url:arquivo.url;if(janela)janela.location.href=url;}catch(e){janela?.close();setErro(e.message);}}
  return <tr className="border-t"><td className="p-3 whitespace-nowrap">{new Date(batch.created_date).toLocaleString('pt-BR')}</td><td className="p-3">{tipos.find(t=>t.id===batch.batch_type)?.label || batch.batch_type}<PapelArquivo tipo={batch.batch_type} compacto /></td><td className="p-3">{disponivel?<button className="text-primary underline" onClick={abrir}>{batch.file_name || 'Abrir arquivo'}</button>:batch.file_name || 'Arquivo sem nome'}{erro&&<p className="text-destructive">{erro}</p>}</td><td className="p-3">{batch.success_count ?? 0}</td><td className="p-3">{{completed:'Concluído',failed:'Falhou',processing:'Processando',anexado:'Arquivo guardado · ainda não importado'}[batch.status] || batch.status}</td><td className="p-3"><AcoesLoteImportacao batch={batch} onReler={onReler} onReverter={onReverter} onResultado={onResultado} busy={busy} /></td></tr>;
}