import { validateExtratoRecords } from '@/lib/extratoValidation';
import { resumirFatura } from '@/lib/faturaComposicao';
// conferirTotal=false: a nova importação confere o total com as linhas selecionadas e aceita divergência confirmada com motivo.
export default function validarLeituraImportacao(tipo,records,{conferirTotal=true}={}){
 const dados=records.map(r=>r.data);
 if(tipo==='extrato_bancario'&&!validateExtratoRecords(dados,new Date().toISOString().slice(0,10)).ok)return 'A sequência de saldos não bate. Corrija a leitura antes de aplicar.';
 if(tipo==='fatura_cartao'){
   const fat=dados.find(r=>r.__type==='FaturaCartao');
   const lancs=dados.filter(r=>r.__type==='LancamentoCartao');
   if(!fat)return 'A fatura não foi identificada no arquivo.';
   if(!fat.conta_cartao_id)return 'Selecione o cartão desta fatura antes de aplicar.';
   if(conferirTotal&&!resumirFatura(lancs,fat.valor_total).ok)return 'A soma dos lançamentos não bate com o total da fatura. Corrija a leitura antes de aplicar.';
 }
 return null;
}