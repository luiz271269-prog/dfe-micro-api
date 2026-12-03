import { brl, dataBR } from '@/components/saques/saquesFormat';

const ESTADO = {
  aplicada: ['Aplicada', 'bg-success/10 text-success'],
  proposta: ['Alta confiança · será aplicada', 'bg-primary/10 text-primary'],
  revisao: ['Em revisão', 'bg-warning/10 text-warning'],
  sem_pedido: ['Saque sem compra registrada', 'bg-muted text-muted-foreground'],
};

export default function GrupoSaqueCard({ grupo, destaque }) {
  const [rotulo, cor] = ESTADO[grupo.estado] || ESTADO.revisao;
  return <article className={`rounded-xl border bg-card p-4 shadow-sm ${destaque ? 'ring-2 ring-primary/30' : ''}`}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><p className="text-xs text-muted-foreground">{dataBR(grupo.saque.data)} · {grupo.saque.descricao}</p><p className="text-xl font-bold tabular-nums">{brl(grupo.saque.valor)}</p></div>
      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${cor}`}>{rotulo}</span>
    </div>
    <ul className="mt-3 space-y-1.5">{grupo.pedidos.map(p => <li key={p.id + (p.valor || '')} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-1.5 text-sm">
      <span><span className="font-mono font-semibold">{p.pedido}</span> · {p.fornecedor} · {dataBR(p.data)}{p.moeda && p.moeda !== 'BRL' ? ` · ${p.moeda}` : ''}</span>
      <span className="tabular-nums text-success">{brl(p.valor)}</span>
    </li>)}</ul>
    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
      <div><p className="text-muted-foreground">Casado (CMV caixa)</p><p className="font-semibold tabular-nums text-success">{brl(grupo.alocado)}</p></div>
      <div><p className="text-muted-foreground">Câmbio</p><p className="font-semibold tabular-nums text-chart-5">{brl(grupo.cambio)}</p></div>
      <div><p className="text-muted-foreground">Sobra sem compra</p><p className="font-semibold tabular-nums text-warning">{brl(grupo.sobra)}</p></div>
    </div>
    <p className="mt-2 text-xs text-muted-foreground">{grupo.motivo}</p>
  </article>;
}