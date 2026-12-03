import { brl, mesBR } from '@/components/saques/saquesFormat';

const LINHAS = [['salarios', 'Salários (caixa)'], ['pro_labore', 'Pró-labore (caixa)'], ['cmv_caixa', 'CMV (caixa)']];

export default function DREAntesDepois({ dre }) {
  const soma = (lado, k) => dre.reduce((s, m) => s + Number(m[lado][k] || 0), 0);
  return <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
    <div className="border-b px-4 py-3"><h2 className="font-semibold">Efeito na DRE · antes × depois</h2><p className="text-xs text-muted-foreground">Somente os saques. O CMV por competência vem do pedido e não muda com o casamento — sem dupla contagem.</p></div>
    <div className="overflow-x-auto"><table className="w-full text-sm">
      <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-2 text-left">Mês</th>{LINHAS.map(([k, r]) => <th key={k} colSpan={2} className="px-4 py-2 text-center">{r}</th>)}<th className="px-4 py-2 text-right">CMV competência</th></tr>
        <tr className="text-[10px]"><th />{LINHAS.flatMap(([k]) => [<th key={k + 'a'} className="px-4 pb-2 text-right">antes</th>, <th key={k + 'd'} className="px-4 pb-2 text-right">depois</th>])}<th className="px-4 pb-2 text-right">pedidos</th></tr></thead>
      <tbody>{dre.map(m => <tr key={m.mes} className="border-t">
        <td className="px-4 py-2 font-medium">{mesBR(m.mes)}</td>
        {LINHAS.flatMap(([k]) => [<td key={k + 'a'} className="px-4 py-2 text-right tabular-nums text-muted-foreground">{brl(m.antes[k])}</td>, <td key={k + 'd'} className={`px-4 py-2 text-right font-medium tabular-nums ${m.depois[k] !== m.antes[k] ? 'text-primary' : ''}`}>{brl(m.depois[k])}</td>])}
        <td className="px-4 py-2 text-right tabular-nums">{brl(m.cmv_competencia)}</td>
      </tr>)}</tbody>
      <tfoot className="border-t-2 bg-muted/30 font-semibold"><tr><td className="px-4 py-2">Total</td>{LINHAS.flatMap(([k]) => [<td key={k + 'a'} className="px-4 py-2 text-right tabular-nums">{brl(soma('antes', k))}</td>, <td key={k + 'd'} className="px-4 py-2 text-right tabular-nums">{brl(soma('depois', k))}</td>])}<td className="px-4 py-2 text-right tabular-nums">{brl(dre.reduce((s, m) => s + m.cmv_competencia, 0))}</td></tr></tfoot>
    </table></div>
  </section>;
}