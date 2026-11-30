import { useState } from 'react';
import { Landmark, PencilLine } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import RecebimentoManualForm from '@/components/cobrancas/RecebimentoManualForm';
import RecebimentoExtratoForm from '@/components/cobrancas/RecebimentoExtratoForm';
import HistoricoRecebimentosTitulo from '@/components/cobrancas/HistoricoRecebimentosTitulo';
import { formatCurrency, formatDate } from '@/lib/formatters';

const MODOS = [
  { id: 'extrato', icone: Landmark, titulo: 'Vincular crédito do extrato', texto: 'Conciliado: a baixa vem de um crédito bancário.' },
  { id: 'manual', icone: PencilLine, titulo: 'Registrar manualmente', texto: 'Informado: fica sem conciliação com o extrato.' },
];

// Baixa de um título: vínculo a um crédito do extrato ou registro manual, com histórico.
export default function RecebimentoTituloDialog({ titulo, onClose, onSaved }) {
  const [modo, setModo] = useState('extrato');
  const saldo = Math.max(0, Math.round(((titulo.valor_titulo || 0) - (titulo.valor_pago || 0)) * 100) / 100);
  const salvo = () => { onSaved(); onClose(); };
  const resumo = [['Valor do título', titulo.valor_titulo], ['Recebido', titulo.valor_pago || 0], ['Saldo em aberto', saldo]];

  return (
    <Dialog open onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Recebimento do título</DialogTitle>
          <DialogDescription>{titulo.cliente} · {titulo.seu_numero || titulo.nosso_numero} · vencimento {formatDate(titulo.data_vencimento)}</DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-3 divide-x rounded-lg border bg-muted/40 text-center">
          {resumo.map(([rotulo, valor]) => <div key={rotulo} className="px-2 py-3">
            <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{rotulo}</dt>
            <dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatCurrency(valor)}</dd>
          </div>)}
        </dl>

        {saldo > 0 ? <>
          <div role="radiogroup" aria-label="Como registrar o recebimento" className="grid gap-2 sm:grid-cols-2">
            {MODOS.map(({ id, icone: Icone, titulo: t, texto }) => (
              <button key={id} type="button" role="radio" aria-checked={modo === id} onClick={() => setModo(id)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${modo === id ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'bg-card hover:bg-muted'}`}>
                <Icone className={`mt-0.5 h-4 w-4 shrink-0 ${modo === id ? 'text-primary' : 'text-muted-foreground'}`} />
                <span><span className="block text-sm font-semibold">{t}</span><span className="block text-xs text-muted-foreground">{texto}</span></span>
              </button>
            ))}
          </div>
          {modo === 'manual'
            ? <RecebimentoManualForm titulo={titulo} saldo={saldo} onSaved={salvo} />
            : <RecebimentoExtratoForm titulo={titulo} saldo={saldo} onSaved={salvo} />}
        </> : <p className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Título quitado. Não há saldo para receber.</p>}

        <HistoricoRecebimentosTitulo titulo={titulo} />
      </DialogContent>
    </Dialog>
  );
}