import { Label } from '@/components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { formatDate } from '@/lib/formatters';

export default function PeriodoAquisitivoSelect({ periodos, periodo, onChange, bloqueado, pendencia }) {
  return (
    <div className="space-y-1">
      <Label htmlFor="ferias-periodo">Período aquisitivo</Label>
      <Select value={periodo?.inicio || ''} onValueChange={v => onChange(periodos.find(p => p.inicio === v))} disabled={bloqueado || !periodos.length}>
        <SelectTrigger id="ferias-periodo"><SelectValue placeholder="Selecione o período de 12 meses" /></SelectTrigger>
        <SelectContent>{periodos.map(p => <SelectItem key={p.inicio} value={p.inicio}>{formatDate(p.inicio)} a {formatDate(p.fim)} · {p.disponivel} dias disponíveis</SelectItem>)}</SelectContent>
      </Select>
      {periodo && <p className="text-xs text-muted-foreground">30 dias de direito · {periodo.gozados} gozados · {periodo.vendidos} vendidos · {periodo.programados} programados · {periodo.disponivel} disponíveis para lançar</p>}
      {pendencia && <p className="text-xs text-warning">O período extraído não confere com o cadastro. Confira o documento e selecione o período correto.</p>}
    </div>
  );
}