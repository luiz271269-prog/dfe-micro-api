import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { vincularExtrato } from '@/functions/vincularExtrato';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { MEIOS_RECEBIMENTO, meioDaDescricao, regexSemCaixa } from '@/lib/meioRecebimento';

const NEUTRAS = ['transferencia', 'transferencia_interna', 'interno', 'aporte', 'emprestimo', 'aplicacao', 'resgate'];
const livre = b => Math.round(((b.valor || 0) - (b.valor_conciliado || 0)) * 100) / 100;

// Vínculo do título a um crédito do extrato: mostra data, descrição, conta e valor livre.
export default function RecebimentoExtratoForm({ titulo, saldo, onSaved }) {
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7)), [termo, setTermo] = useState(''), [busca, setBusca] = useState('');
  const [credito, setCredito] = useState(null), [valor, setValor] = useState(String(saldo)), [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState(''), [busy, setBusy] = useState(false);
  const lista = useInfiniteQuery({
    queryKey: ['creditos-recebimento', mes, busca], initialPageParam: undefined,
    queryFn: ({ pageParam }) => base44.entities.LancamentoBancario.filter({ mes_referencia: mes, valor: { $gt: 0 }, categoria: { $nin: NEUTRAS }, status_conciliacao: { $nin: ['conciliado', 'ignorar'] }, ...(busca ? { descricao: { $regex: regexSemCaixa(busca) } } : {}) }, { sort: '-data', limit: 50, ...(pageParam ? { cursor: pageParam } : {}) }),
    getNextPageParam: p => p.has_more ? p.next_cursor : undefined,
  });
  const creditos = lista.data?.pages.flatMap(p => p.items) || [];
  const quantia = Number(valor), disponivel = credito ? livre(credito) : 0;
  const faltas = [
    !credito && 'crédito do extrato',
    !(quantia > 0) && 'valor alocado',
    Math.round(quantia * 100) > Math.round(saldo * 100) && `valor até o saldo de ${formatCurrency(saldo)}`,
    credito && Math.round(quantia * 100) > Math.round(disponivel * 100) && `valor até ${formatCurrency(disponivel)} livres no crédito`,
    motivo.trim().length < 10 && 'justificativa (mínimo 10 caracteres)',
  ].filter(Boolean);

  function escolher(b) { setCredito(b); setValor(String(Math.min(saldo, livre(b)))); }
  function trocarFiltro(novoMes, novaBusca) { setMes(novoMes); setBusca(novaBusca); setCredito(null); }

  async function confirmar() {
    setBusy(true); setErro('');
    try {
      const r = await vincularExtrato({ acao: 'criar', entidade_tipo: 'TituloCobranca', entidade_id: titulo.id, lancamento_bancario_id: credito.id, valor_alocado: quantia, tipo_vinculo: 'recebimento_parcial', observacao: motivo.trim() });
      if (!r.data?.success) throw new Error(r.data?.error);
      onSaved();
    } catch (e) { setErro(e.response?.data?.error || e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <form className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end" onSubmit={e => { e.preventDefault(); trocarFiltro(mes, termo.trim()); }}>
        <div><Label htmlFor="ext-mes">Mês do extrato</Label><Input id="ext-mes" className="mt-1" type="month" value={mes} onChange={e => trocarFiltro(e.target.value, busca)} /></div>
        <div><Label htmlFor="ext-busca">Buscar na descrição</Label><Input id="ext-busca" className="mt-1" value={termo} onChange={e => setTermo(e.target.value)} placeholder="PIX, depósito, nome do pagador…" /></div>
        <Button type="submit" variant="outline">Buscar</Button>
      </form>

      {lista.isLoading ? <p className="text-sm text-muted-foreground">Buscando créditos…</p>
        : lista.isError ? <p role="alert" className="text-sm text-destructive">{lista.error.message}</p>
        : !creditos.length ? <p className="rounded-lg border bg-muted/40 px-3 py-4 text-center text-sm text-muted-foreground">Nenhum crédito livre neste mês{busca ? ' para esta busca' : ''}. Troque o mês ou registre manualmente.</p>
        : <ul role="radiogroup" aria-label="Créditos do extrato" className="max-h-56 divide-y overflow-y-auto rounded-lg border">
          {creditos.map(b => { const meio = meioDaDescricao(b.descricao), ativo = credito?.id === b.id; return (
            <li key={b.id}><button type="button" role="radio" aria-checked={ativo} onClick={() => escolher(b)} className={`flex w-full items-start justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${ativo ? 'bg-primary/10' : 'hover:bg-muted'}`}>
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">{b.descricao}</span>
                <span className="text-muted-foreground">{formatDate(b.data)} · {b.conta_bancaria || 'conta não informada'}{meio ? ` · ${MEIOS_RECEBIMENTO[meio]}` : ''}</span>
              </span>
              <span className="shrink-0 text-right tabular-nums"><b className="block">{formatCurrency(livre(b))} livre</b><span className="text-muted-foreground">de {formatCurrency(b.valor)}</span></span>
            </button></li>
          ); })}
        </ul>}
      {lista.hasNextPage && <Button variant="outline" size="sm" onClick={() => lista.fetchNextPage()} disabled={lista.isFetchingNextPage}>Mais créditos</Button>}

      {credito && <dl className="grid gap-x-4 gap-y-1 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs sm:grid-cols-2">
        <div className="sm:col-span-2"><dt className="text-muted-foreground">Descrição no extrato</dt><dd className="font-medium">{credito.descricao}{credito.detalhe ? ` · ${credito.detalhe}` : ''}</dd></div>
        <div><dt className="text-muted-foreground">Data</dt><dd className="font-medium">{formatDate(credito.data)}</dd></div>
        <div><dt className="text-muted-foreground">Conta bancária</dt><dd className="font-medium">{credito.conta_bancaria || 'Não informada'}</dd></div>
        <div><dt className="text-muted-foreground">Meio identificado</dt><dd className="font-medium">{MEIOS_RECEBIMENTO[meioDaDescricao(credito.descricao)] || 'Não identificado'}</dd></div>
        <div><dt className="text-muted-foreground">Valor livre</dt><dd className="font-medium tabular-nums">{formatCurrency(disponivel)} de {formatCurrency(credito.valor)}</dd></div>
      </dl>}

      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div><Label htmlFor="ext-valor">Valor alocado</Label><Input id="ext-valor" className="mt-1" type="number" min="0.01" step="0.01" value={valor} onChange={e => setValor(e.target.value)} /></div>
        <div><Label htmlFor="ext-motivo">Justificativa</Label><Input id="ext-motivo" className="mt-1" value={motivo} onChange={e => setMotivo(e.target.value)} maxLength={1000} placeholder="Evidência da correspondência (mínimo 10 caracteres)" /></div>
      </div>
      <p className="text-sm">Saldo após o recebimento: <b className="tabular-nums">{formatCurrency(Math.max(0, saldo - (quantia || 0)))}</b></p>
      {!!faltas.length && <p className="text-xs text-muted-foreground">Falta informar: {faltas.join(' · ')}.</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex justify-end"><Button disabled={busy || !!faltas.length} onClick={confirmar}>{busy ? 'Conciliando…' : 'Confirmar vínculo ao extrato'}</Button></div>
    </div>
  );
}