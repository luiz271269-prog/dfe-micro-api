import { brl, dataBR } from '@/components/saques/saquesFormat';

function Lista({ titulo, nota, itens, render, vazio }) {
  return <div className="rounded-xl border bg-card shadow-sm">
    <div className="border-b px-4 py-3"><h3 className="font-semibold">{titulo} <span className="text-muted-foreground">({itens.length})</span></h3><p className="text-xs text-muted-foreground">{nota}</p></div>
    <ul className="max-h-80 divide-y overflow-y-auto">{itens.length ? itens.map(render) : <li className="px-4 py-3 text-sm text-muted-foreground">{vazio}</li>}</ul>
  </div>;
}

export default function ExcecoesSaques({ excecoes, onCambio }) {
  return <div className="grid gap-4 lg:grid-cols-3">
    <Lista titulo="Saques sem compra registrada" nota="Sobra sem pedido. Não gera CMV automático; mantém a classificação atual." itens={excecoes.saques_sem_compra} vazio="Nenhum saque sem compra."
      render={s => <li key={s.id} className="flex justify-between gap-2 px-4 py-2 text-sm"><span>{dataBR(s.data)} · {s.descricao}<span className="block text-xs text-muted-foreground">Hoje: {s.classificacao}</span></span><span className="tabular-nums text-warning">{brl(s.sobra)}</span></li>} />
    <Lista titulo="Pedidos em dinheiro sem saque" nota="Pedido Direto/Paraguai ou em dinheiro sem saque na janela." itens={excecoes.pedidos_sem_saque} vazio="Todos os pedidos foram casados."
      render={p => <li key={p.id} className="flex justify-between gap-2 px-4 py-2 text-sm"><span><span className="font-mono">{p.pedido}</span> · {p.fornecedor} · {dataBR(p.data)}{p.paraguai && <button className="ml-2 text-xs font-medium text-primary hover:underline" onClick={() => onCambio(p)}>Informar câmbio</button>}</span><span className="tabular-nums text-destructive">{brl(p.valor)}</span></li>} />
    <Lista titulo="Câmbio pendente" nota="Pedidos em USD/PYG sem câmbio informado ficam fora do casamento." itens={excecoes.cambio_pendente} vazio="Nenhum pedido aguardando câmbio."
      render={p => <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm"><span><span className="font-mono">{p.pedido}</span> · {p.fornecedor} · {dataBR(p.data)}</span><button className="text-xs font-medium text-primary hover:underline" onClick={() => onCambio(p)}>Informar câmbio</button></li>} />
  </div>;
}