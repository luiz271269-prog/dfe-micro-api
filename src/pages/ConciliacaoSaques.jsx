import { useState } from 'react';
import { RefreshCw, Zap } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import KpisSaques from '@/components/saques/KpisSaques';
import ResumoMensalSaques from '@/components/saques/ResumoMensalSaques';
import DREAntesDepois from '@/components/saques/DREAntesDepois';
import GrupoSaqueCard from '@/components/saques/GrupoSaqueCard';
import GruposSaquesLista from '@/components/saques/GruposSaquesLista';
import ExcecoesSaques from '@/components/saques/ExcecoesSaques';
import CambioPedidoDialog from '@/components/saques/CambioPedidoDialog';
import useSaquesPedidos from '@/components/saques/useSaquesPedidos';

export default function ConciliacaoSaques() {
  const { simulacao, aplicar, cambio } = useSaquesPedidos();
  const [pedidoCambio, setPedidoCambio] = useState(null);
  const dados = simulacao.data;
  const r = aplicar.data;
  if (simulacao.isLoading) return <div className="p-8 text-sm text-muted-foreground">Simulando o casamento de saques com pedidos de jan a nov/2026…</div>;
  if (simulacao.error) return <div className="p-8 text-sm text-destructive">{simulacao.error.message}</div>;
  const exemplos = dados.exemplos.map(id => dados.grupos.find(g => g.saque.id === id)).filter(Boolean);
  return <div className="mx-auto max-w-[1600px] space-y-5 p-4 md:p-6">
    <PageHeader title="Saques × Pedidos" subtitle="O pedido define o CMV por competência; o saque define o caixa. Jan a nov/2026.">
      <Button variant="outline" onClick={() => simulacao.refetch()} disabled={simulacao.isFetching}><RefreshCw className={simulacao.isFetching ? 'animate-spin' : ''} />Simular de novo</Button>
      <Button onClick={() => aplicar.mutate()} disabled={aplicar.isPending || !dados.kpis.alta}><Zap />{aplicar.isPending ? 'Aplicando…' : `Aplicar alta confiança (${dados.kpis.alta})`}</Button>
    </PageHeader>
    {aplicar.error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{aplicar.error.message}</div>}
    {r && <div className="rounded-lg bg-success/10 p-3 text-sm"><p className="font-medium text-success">{r.vinculos} vínculo(s) aplicados em {r.saques} saque(s); forma "dinheiro" definida em {r.formas_definidas} pedido(s).</p>{r.erros.map(e => <p key={e} className="text-xs text-destructive">{e}</p>)}</div>}
    <KpisSaques kpis={dados.kpis} />
    <p className="text-xs text-muted-foreground">Pedidos do Paraguai em 2026: {dados.paraguai.total}, com moeda e câmbio registrados: {dados.paraguai.com_cambio}.</p>
    {exemplos.length > 0 && <section className="space-y-3"><h2 className="font-semibold">Testes: saques de R$ 5.000 / R$ 10.000</h2>
      <div className="grid gap-4 lg:grid-cols-3">{exemplos.map(g => <GrupoSaqueCard key={g.saque.id} grupo={g} destaque />)}</div>
    </section>}
    <ResumoMensalSaques meses={dados.meses} />
    <DREAntesDepois dre={dados.dre} />
    <GruposSaquesLista grupos={dados.grupos} />
    <ExcecoesSaques excecoes={dados.excecoes} onCambio={setPedidoCambio} />
    <CambioPedidoDialog key={pedidoCambio?.id} pedido={pedidoCambio} onClose={() => setPedidoCambio(null)} onSalvar={cambio.mutateAsync} />
  </div>;
}