import { formatCurrency, formatDate } from '@/lib/formatters';

export default function PeriodosAquisitivos({ periodos, semPeriodo, hoje }) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Períodos aquisitivos · 30 dias a cada 12 meses completos</p>
      {!periodos.length && <p className="text-xs text-muted-foreground">Sem período aquisitivo iniciado.</p>}
      {[...periodos].reverse().map(p => (
        <div key={p.inicio} className="rounded-lg border bg-card px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold">{formatDate(p.inicio)} a {formatDate(p.fim)}</span>
            {p.emCurso ? <span className="text-muted-foreground">Em aquisição · direito ainda não completado</span> : <>
              <span>Direito: <b>30 dias</b></span>
              <span>Gozados: <b>{p.gozados}</b></span>
              <span>Vendidos (abono): <b>{p.vendidos}</b></span>
              <span>Saldo: <b>{p.saldo} dias</b></span>
              {p.programados > 0 && <span>Programados: <b>{p.programados}</b> · disponíveis: <b>{p.disponivel}</b></span>}
              {p.saldo > 0 && <span className={p.limite < hoje ? 'text-destructive' : 'text-muted-foreground'}>Limite concessivo: {formatDate(p.limite)}</span>}
            </>}
            {p.divergente && <span className="text-destructive">Lançamentos acima do limite: conferir.</span>}
          </div>
          {p.registros.map(r => <p key={r.id} className="mt-1 text-muted-foreground">
            {formatDate(r.data_inicio_gozo)} a {formatDate(r.data_fim_gozo)} · {r.dias_gozo || 0} dias de gozo registrados · {r.dias_abono || 0} vendidos
            {r.data_pagamento ? ` · pago em ${formatDate(r.data_pagamento)}${r.valor_pago ? ` (${formatCurrency(r.valor_pago)})` : ''}` : ''}
          </p>)}
        </div>
      ))}
      {semPeriodo.length > 0 && <div className="rounded-lg border p-3 text-xs">
        <p className="font-semibold">Lançamentos sem período válido (não descontados)</p>
        {semPeriodo.map(r => <p key={r.id} className="text-muted-foreground">{formatDate(r.data_inicio_gozo)} a {formatDate(r.data_fim_gozo)} · {r.dias_gozo || 0} dias de gozo registrados · {r.dias_abono || 0} vendidos</p>)}
      </div>}
    </div>
  );
}