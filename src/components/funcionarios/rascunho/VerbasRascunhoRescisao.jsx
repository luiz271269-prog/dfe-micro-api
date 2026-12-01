import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/formatters';
import { CAMPOS_VERBAS } from '@/components/funcionarios/rascunho/rescisaoRascunho';

export default function VerbasRascunhoRescisao({ calc, ajustes, onChange }) {
  if (!calc) return null;
  return <section className="space-y-3 border-t pt-4">
    <h3 className="font-semibold">Verbas e ajustes manuais</h3>
    <p className="text-sm text-muted-foreground">Apague um ajuste para voltar ao valor sugerido. Alterar os parâmetros não apaga os ajustes.</p>
    <div className="grid gap-3 sm:grid-cols-3">{CAMPOS_VERBAS.map(([k,label]) => <div key={k} className="space-y-1 rounded-lg border p-3 text-sm">
      <label htmlFor={`ajuste-${k}`} className="font-medium">{label}</label>
      <p className="text-xs text-muted-foreground">{calc.memoria[k]}</p>
      <p className="font-semibold tabular-nums">{calc.sugeridas[k] == null ? 'Sugestão indisponível' : `Sugerido: ${formatCurrency(calc.sugeridas[k])}`}</p>
      <Input id={`ajuste-${k}`} aria-label={`Ajuste manual: ${label}`} type="number" step="0.01" min="0" placeholder="Ajuste manual (R$)" value={ajustes[k] ?? ''} onChange={e => onChange(k, e.target.value)} />
    </div>)}</div>
    <p className="rounded-lg bg-muted p-3 text-sm">{calc.liquido == null ? 'Total indisponível até preencher os dias de férias ou informar um ajuste para essa verba.' : <>Bruto: {formatCurrency(calc.bruto)} · Descontos: {formatCurrency(calc.descontos)} · <strong>Líquido estimado: {formatCurrency(calc.liquido)}</strong></>}</p>
  </section>;
}