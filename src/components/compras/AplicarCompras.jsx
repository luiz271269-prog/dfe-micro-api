import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { sincronizarComprasCentral } from '@/functions/sincronizarComprasCentral';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';

export default function AplicarCompras({ onDone }) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  if (user?.role !== 'admin') return null;
  async function aplicar() {
    if (busy || !window.confirm('Aplicar as alterações de todos os períodos, incluindo baixas, reaberturas e substituição de totais por parcelas?')) return;
    setBusy(true); setError(''); setResult(null);
    try {
      const { data } = await sincronizarComprasCentral({ aplicar: true });
      if (!data.ok || data.modo !== 'aplicado') throw new Error(data.motivo || 'Aplicação não confirmada.');
      setResult(data);
      cache.invalidateQueries(); onDone();
    } catch (e) {
      setError(e.response?.data?.motivo || e.response?.data?.error || e.message);
    } finally { setBusy(false); }
  }
  return <>
    <Button size="sm" onClick={aplicar} disabled={busy}>{busy ? 'Aplicando…' : 'Aplicar sincronização'}</Button>
    {error && <p role="alert" className="w-full text-xs text-destructive">{error}</p>}
    {result && <div role="status" className="w-full text-xs py-2">
      Todos os períodos: {result.criados} criados · {result.atualizados} atualizados · {result.baixas} baixas · {result.reaberturas} reaberturas · {result.removidos} totais substituídos · {result.total_pendencias} pendências
      {result.total_pendencias > 0 && <details className="mt-2 text-muted-foreground"><summary className="cursor-pointer">Motivos das pendências</summary>{Object.entries(result.motivos).map(([m,n]) => <p key={m}>{m}: {n}</p>)}</details>}
    </div>}
  </>;
}