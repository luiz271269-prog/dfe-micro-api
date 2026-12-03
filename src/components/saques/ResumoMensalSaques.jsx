import { brl, mesBR } from '@/components/saques/saquesFormat';

const COLS = [['total_saques', 'Saques'], ['casado_direto', 'Direto'], ['casado_paraguai', 'Paraguai'], ['diferenca_cambio', 'Câmbio'], ['sem_compra', 'Sem compra'], ['pedidos_sem_saque', 'Pedidos sem saque']];

export default function ResumoMensalSaques({ meses }) {
  const total = k => meses.reduce((s, m) => s + Number(m[k] || 0), 0);
  return <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
    <h2 className="border-b px-4 py-3 font-semibold">Resumo mensal</h2>
    <div className="overflow-x-auto"><table className="w-full text-sm">
      <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-2 text-left">Mês</th>{COLS.map(([k, r]) => <th key={k} className="px-4 py-2 text-right">{r}</th>)}<th className="px-4 py-2 text-right">Em revisão</th></tr></thead>
      <tbody>{meses.map(m => <tr key={m.mes} className="border-t">
        <td className="px-4 py-2 font-medium">{mesBR(m.mes)}</td>
        {COLS.map(([k]) => <td key={k} className={`px-4 py-2 text-right tabular-nums ${k === 'sem_compra' && m[k] > 0 ? 'text-warning' : ''} ${k === 'pedidos_sem_saque' && m[k] > 0 ? 'text-destructive' : ''}`}>{brl(m[k])}</td>)}
        <td className="px-4 py-2 text-right">{m.revisao || 0}</td>
      </tr>)}</tbody>
      <tfoot className="border-t-2 bg-muted/30 font-semibold"><tr><td className="px-4 py-2">Total</td>{COLS.map(([k]) => <td key={k} className="px-4 py-2 text-right tabular-nums">{brl(total(k))}</td>)}<td className="px-4 py-2 text-right">{total('revisao')}</td></tr></tfoot>
    </table></div>
  </section>;
}