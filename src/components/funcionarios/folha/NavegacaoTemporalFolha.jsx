import { Fragment } from 'react';
import { CalendarDays, Gift } from 'lucide-react';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '../../../lib/formatters';
import { rotuloMesCurto } from '../../../lib/folhaDashboardEngine';
import Card13 from './Card13Salario';

export default function NavegacaoTemporalFolha({ resumos, competencia, onChange }) {
  return (
    <div className="bg-card border rounded-xl p-3 mb-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5" /> Navegação Temporal
        </p>
        <Input type="month" value={competencia} onChange={e => e.target.value && onChange(e.target.value)} className="h-7 text-xs w-36" />
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-[repeat(13,minmax(0,1fr))] gap-1.5">
        {resumos.map(r => {
          const ativo = r.competencia === competencia;
          return (
            <Fragment key={r.competencia}><button onClick={() => onChange(r.competencia)}
              className={`rounded-lg px-2 py-1.5 text-center transition-all border ${
                ativo ? 'bg-primary text-primary-foreground border-primary shadow' : 'bg-sidebar text-sidebar-foreground border-transparent hover:opacity-90'
              }`}>
              <p className="text-[10px] font-bold capitalize leading-tight">{rotuloMesCurto(r.competencia)}</p>
              <p className={`text-[10px] ${ativo ? 'opacity-90' : 'opacity-70'}`}>{r.qtd}</p>
              <p className="text-[10px] font-semibold tabular-nums">{formatCurrency(r.liquido, true)}</p>
            </button>
            {r.competencia.endsWith('-11') && <Dialog>
              <DialogTrigger asChild><button type="button" className="flex flex-col items-center justify-center gap-1 rounded-lg border border-primary/40 bg-primary/10 px-1 py-1.5 text-primary focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Consultar o 13º salário de ${r.competencia.slice(0,4)}`}>
                <Gift className="h-4 w-4" aria-hidden="true" /><span className="text-xs font-bold">13º salário</span><span className="text-[10px]">Ver parcelas</span>
              </button></DialogTrigger>
              <DialogContent><DialogHeader><DialogTitle>13º salário {r.competencia.slice(0,4)}</DialogTitle><DialogDescription>Consulte as parcelas de novembro e dezembro.</DialogDescription></DialogHeader>
                <div>{['11','12'].map(m => <Card13 key={m} resumos={resumos} competencia={`${r.competencia.slice(0,4)}-${m}`} />)}</div>
              </DialogContent>
            </Dialog>}</Fragment>
          );
        })}
      </div>
    </div>
  );
}