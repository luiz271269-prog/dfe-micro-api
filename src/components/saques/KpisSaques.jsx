import { brl } from '@/components/saques/saquesFormat';

const CARDS = [
  { chave: 'total_saques', rotulo: 'Saques no período', tom: 'border-l-primary', nota: 'Caixa' },
  { chave: 'casado_direto', rotulo: 'Casados · Direto', tom: 'border-l-success', nota: 'Vira CMV no caixa' },
  { chave: 'casado_paraguai', rotulo: 'Casados · Paraguai', tom: 'border-l-success', nota: 'Vira CMV no caixa' },
  { chave: 'diferenca_cambio', rotulo: 'Diferença de câmbio', tom: 'border-l-chart-5', nota: 'Separada da sobra' },
  { chave: 'sem_compra', rotulo: 'Saque sem compra registrada', tom: 'border-l-warning', nota: 'Mantém a classificação atual' },
  { chave: 'pedidos_sem_saque', rotulo: 'Pedidos em dinheiro sem saque', tom: 'border-l-destructive', nota: 'CMV sem pagamento casado' },
];

export default function KpisSaques({ kpis }) {
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
    {CARDS.map(c => <div key={c.chave} className={`rounded-xl border border-l-4 bg-card p-4 shadow-sm ${c.tom}`}>
      <p className="text-xs font-medium text-muted-foreground">{c.rotulo}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{brl(kpis[c.chave])}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{c.nota}</p>
    </div>)}
  </div>;
}