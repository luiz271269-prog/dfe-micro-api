import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { arquivoDoLote } from '@/lib/papelImportacao';

// Ações de um lote de importação — usadas no histórico e na auditoria.
export default function AcoesLoteImportacao({ batch, onReler, onReverter, onResultado, busy, compacto }) {
  const ref = useRef();
  const arquivo = arquivoDoLote(batch);
  const disponivel = !!(arquivo.uri || arquivo.url);

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {batch.notes?.includes('contrato_versao') && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => onResultado(batch)}>Conferências e propostas</Button>
      )}
      <Button size="sm" variant="outline" disabled={busy} onClick={() => (disponivel ? onReler(batch) : ref.current?.click())}>
        {!disponivel ? 'Anexar original para reler' : batch.status === 'anexado' ? 'Importar este arquivo' : compacto ? 'Reler' : 'Reler e revisar'}
      </Button>
      {batch.status !== 'anexado' && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => onReverter(batch)}>Reverter</Button>
      )}
      {disponivel && !compacto && (
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => ref.current?.click()}>Reanexar original</Button>
      )}
      <input
        ref={ref}
        type="file"
        className="hidden"
        accept=".pdf,.png,.jpg,.jpeg,.xlsx,.csv,.ofx,.qfx,.txt"
        onChange={(e) => { if (e.target.files[0]) onReler(batch, e.target.files[0]); e.target.value = ''; }} />
    </span>
  );
}