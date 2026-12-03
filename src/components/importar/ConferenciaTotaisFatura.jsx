import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/formatters';

// Total impresso × soma extraída lado a lado; divergência só segue com confirmação explícita e motivo.
export default function ConferenciaTotaisFatura({ resumo, confirmacao, onConfirmar, onDesfazer }) {
  const [motivo, setMotivo] = useState('');
  const confirmada = confirmacao && confirmacao.diferenca === resumo.diferenca;
  const item = (label, valor, extra = '') => (
    <div className="rounded-lg border bg-background px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`text-sm font-bold tabular-nums ${extra}`}>{valor}</p>
    </div>
  );
  return (
    <div className="mb-3 rounded-xl border bg-card p-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {item('Total impresso', formatCurrency(resumo.total))}
        {item('Soma extraída', formatCurrency(resumo.somaConsiderada))}
        {item('Diferença', formatCurrency(resumo.diferenca), resumo.ok ? 'text-success' : 'text-destructive')}
        {item('Linhas selecionadas', `${resumo.quantidade}${resumo.quantidadeIndefinidos ? ` · ${resumo.quantidadeIndefinidos} a revisar` : ''}`)}
      </div>
      {resumo.ok ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Composição fecha com o total impresso.</p>
      ) : confirmada ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <CheckCircle2 className="h-3.5 w-3.5 text-warning" />
          <span>Divergência de {formatCurrency(resumo.diferenca)} confirmada: “{confirmacao.motivo}”. Será registrada no histórico da importação.</span>
          <button type="button" onClick={onDesfazer} className="font-semibold text-primary hover:underline">Desfazer</button>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <p className="flex items-center gap-1.5 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" /> A soma das linhas não fecha com o total impresso. Revise os tipos das linhas ou confirme a divergência.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (ex.: linha ilegível no PDF, encargo não detalhado)" className="h-8 text-xs" />
            <Button size="sm" variant="outline" disabled={motivo.trim().length < 3} onClick={() => onConfirmar({ motivo: motivo.trim(), diferenca: resumo.diferenca })}>Confirmar divergência</Button>
          </div>
        </div>
      )}
    </div>
  );
}