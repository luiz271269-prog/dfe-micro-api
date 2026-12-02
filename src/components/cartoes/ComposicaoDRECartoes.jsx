import { useMemo } from 'react';
import { X } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import ComposicaoDREPanel from '@/components/cartoes/ComposicaoDREPanel';
import LancamentosEditableTable from '@/components/cartoes/LancamentosEditableTable';
import { linhaDRECartao, LINHAS_DRE_CARTAO } from '@/lib/linhasDRECartao';

export default function ComposicaoDRECartoes({ mes, isAnnual, lancamentos, filtroDRE, onFiltroDRE, onReload, onPatch }) {
  const lista = useMemo(
    () => filtroDRE === 'todas' ? lancamentos : lancamentos.filter((l) => linhaDRECartao(l) === filtroDRE),
    [lancamentos, filtroDRE]
  );
  const total = lista.reduce((s, l) => s + (l.valor || 0), 0);
  const rotulo = LINHAS_DRE_CARTAO.find((l) => l.key === filtroDRE)?.label || 'Todos os lançamentos';
  const aguardaLinha = isAnnual && filtroDRE === 'todas';

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] items-start mb-6">
      <div className="lg:sticky lg:top-4">
        <ComposicaoDREPanel mes={mes} isAnnual={isAnnual} lancamentos={lancamentos} filtroDRE={filtroDRE}
          onLinha={(k) => onFiltroDRE(filtroDRE === k ? 'todas' : k)} />
      </div>
      <div className="min-w-0 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <p className="text-sm font-bold">{rotulo} <span className="font-normal text-muted-foreground">· {lista.length} lançamento(s)</span></p>
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold tabular-nums">{formatCurrency(total)}</span>
            {filtroDRE !== 'todas' &&
              <button type="button" onClick={() => onFiltroDRE('todas')} className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" /> Limpar linha
              </button>}
          </div>
        </div>
        {aguardaLinha
          ? <p className="py-8 text-center text-sm text-muted-foreground">Na visão anual, selecione uma linha ao lado para listar os lançamentos.</p>
          : lista.length === 0
            ? <p className="py-8 text-center text-sm text-muted-foreground">Nenhum lançamento de cartão nesta seleção.</p>
            : <LancamentosEditableTable lancamentos={lista} onReload={onReload} onPatch={onPatch} />}
      </div>
    </div>
  );
}