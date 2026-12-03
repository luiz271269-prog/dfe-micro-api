import { useState } from 'react';
import GrupoSaqueCard from '@/components/saques/GrupoSaqueCard';

const FILTROS = [['revisao', 'Em revisão'], ['proposta', 'Alta confiança'], ['aplicada', 'Aplicadas']];

export default function GruposSaquesLista({ grupos }) {
  const [filtro, setFiltro] = useState('revisao');
  const lista = grupos.filter(g => g.estado === filtro);
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="mr-2 font-semibold">Saques com pedidos</h2>
      {FILTROS.map(([k, r]) => <button key={k} onClick={() => setFiltro(k)} className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${filtro === k ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}>{r} ({grupos.filter(g => g.estado === k).length})</button>)}
    </div>
    {lista.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{lista.map(g => <GrupoSaqueCard key={g.saque.id} grupo={g} />)}</div>
      : <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Nenhum saque nesta situação.</p>}
  </section>;
}