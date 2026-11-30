import { useState } from 'react';
import useAuditoriaImportacoesFaturas from '@/components/cartoes/importacoes/useAuditoriaImportacoesFaturas';
import ResumoImportacoesFaturas from '@/components/cartoes/importacoes/ResumoImportacoesFaturas';
import FaturasAplicadasLista from '@/components/cartoes/importacoes/FaturasAplicadasLista';
import AuditoriaImportacoesFaturas from '@/components/cartoes/importacoes/AuditoriaImportacoesFaturas';
import FaturaImageViewer from '@/components/cartoes/FaturaImageViewer';

// Substitui a tabela crua de lotes: primeiro o que está aplicado, depois a auditoria do que não está.
export default function FaturasCartaoImportadas({ onReler, onReverter, onResultado, busy, refresh }) {
  const { carregando, erro, aplicadas, pendencias, resumo } = useAuditoriaImportacoesFaturas(refresh);
  const [viewer, setViewer] = useState(null);

  if (carregando) return <p className="mt-6 text-xs text-muted-foreground">Lendo importações e faturas…</p>;
  if (erro) return <p role="alert" className="mt-6 text-xs text-destructive">{erro}</p>;

  return (
    <>
      <ResumoImportacoesFaturas resumo={resumo} />
      <FaturasAplicadasLista
        aplicadas={aplicadas}
        onAbrir={setViewer}
        onReler={onReler}
        onReverter={onReverter}
        onResultado={onResultado}
        busy={busy} />
      <AuditoriaImportacoesFaturas
        pendencias={pendencias}
        onAbrir={setViewer}
        onReler={onReler}
        onReverter={onReverter}
        onResultado={onResultado}
        busy={busy} />
      <FaturaImageViewer
        open={!!viewer}
        onOpenChange={(v) => { if (!v) setViewer(null); }}
        fileUrl={viewer?.url}
        nome={viewer?.nome}
        titulo={viewer?.titulo} />
    </>
  );
}