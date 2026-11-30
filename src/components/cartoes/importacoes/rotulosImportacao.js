// Cada ocorrência precisa responder: o que está aplicado, por que, e como deveria ficar.
export const SITUACAO_LOTE = {
  travado: {
    titulo: 'Travado em processamento',
    porque: 'A leitura não terminou e nenhuma fatura aponta para este lote.',
    deveria: 'Reler e revisar o arquivo; se ele já foi aplicado em outro lote, reverter este.',
  },
  anexado: {
    titulo: 'Arquivo guardado, não importado',
    porque: 'Só o arquivo foi anexado: não houve extração nem fatura gerada.',
    deveria: 'Importar este arquivo.',
  },
  falhou: {
    titulo: 'Falhou',
    porque: 'A importação terminou com erro e nenhuma fatura aponta para este lote.',
    deveria: 'Reler e revisar o arquivo.',
  },
  sem_efeito: {
    titulo: 'Concluído sem salvar nada',
    porque: 'A leitura não produziu registros e nenhuma fatura aponta para este lote.',
    deveria: 'Reverter este lote: o arquivo já está aplicado no lote vinculado à fatura.',
  },
  aplicado_sem_vinculo: {
    titulo: 'Salvou registros, sem fatura vinculada',
    porque: 'Este lote salvou registros, mas nenhuma fatura aponta para ele: o vínculo com o arquivo não foi gravado.',
    deveria: 'Reimportar o arquivo da fatura: a fatura é atualizada e passa a apontar para o arquivo, sem duplicar.',
  },
};

export const ORDEM_LOTE = ['travado', 'anexado', 'falhou', 'sem_efeito', 'aplicado_sem_vinculo'];

export const SITUACAO_FATURA = {
  sem_vinculo: {
    titulo: 'Sem documento vinculado',
    porque: 'A fatura existe, mas não guarda o lote de origem nem registro de importação — provável importação anterior ao vínculo automático com o arquivo.',
    deveria: 'Reimportar o arquivo desta fatura para vincular o print ao card.',
  },
  lote_sem_arquivo: {
    titulo: 'Lote sem arquivo guardado',
    porque: 'A fatura aponta para um lote que não tem o arquivo original disponível.',
    deveria: 'Reanexar o original no lote para exibir o print.',
  },
  sem_cartao: {
    titulo: 'Fatura sem cartão',
    porque: 'A fatura não tem conta de cartão vinculada.',
    deveria: 'Definir o cartão da fatura para que ela apareça no calendário.',
  },
};

export function motivoDoLote(batch) {
  if (batch.status === 'processing') return 'travado';
  if (batch.status === 'anexado') return 'anexado';
  if (batch.status === 'failed') return 'falhou';
  return Number(batch.success_count || 0) > 0 ? 'aplicado_sem_vinculo' : 'sem_efeito';
}