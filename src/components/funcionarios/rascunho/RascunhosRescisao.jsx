import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/formatters';
import RascunhoRescisaoForm from '@/components/funcionarios/rascunho/RascunhoRescisaoForm';
import { REVISAO_RESCISAO } from '@/components/funcionarios/rascunho/rescisaoRascunho';

export default function RascunhosRescisao({ funcionarios }) {
  const [form,setForm] = useState(null);
  const q = useInfiniteQuery({ queryKey:['rascunhos-rescisao'], initialPageParam:undefined,
    queryFn: ({pageParam}) => base44.entities.RascunhoRescisao.list({ sort:'-updated_date', limit:25, cursor:pageParam }),
    getNextPageParam: p => p.has_more ? p.next_cursor : undefined });
  const itens = q.data?.pages.flatMap(p => p.items) || [];
  return <section className="space-y-3 rounded-xl border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Pré-cálculos de rescisão</h3><Button size="sm" onClick={() => setForm({})}>Novo pré-cálculo</Button></div>
    {q.isPending && <p role="status" className="text-sm text-muted-foreground">Carregando rascunhos…</p>}
    {q.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os rascunhos. <Button size="sm" variant="link" onClick={() => q.refetch()}>Tentar novamente</Button></p>}
    {q.isSuccess && !itens.length && <p className="text-sm text-muted-foreground">Nenhum rascunho salvo.</p>}
    {itens.map(r => <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" key={r.id}>
      <div className="text-sm"><strong>{r.funcionario_nome}</strong> <span className="text-muted-foreground">· {formatDate(r.data_desligamento)} · Rascunho</span><p>{r.parametros?.revisaoCalculo === REVISAO_RESCISAO ? `Líquido estimado: ${formatCurrency(r.total_liquido)}` : 'Estimativa antiga: revise e salve para atualizar o total.'}</p></div>
      <Button variant="outline" size="sm" onClick={() => setForm(r)}>Revisar rascunho</Button>
    </div>)}
    {q.hasNextPage && <Button variant="outline" size="sm" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>Carregar mais</Button>}
    {form && <RascunhoRescisaoForm rascunho={form.id ? form : null} funcionarios={funcionarios} onClose={() => setForm(null)} onSaved={() => q.refetch()} />}
  </section>;
}