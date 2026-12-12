import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';

export default function FinalCartao({ card, onSaved }) {
  const { user } = useAuth();
  const [final, setFinal] = useState(card.cartao_final || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (user?.role !== 'admin') return card.cartao_final ? <small>Final {card.cartao_final}</small> : null;
  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (await base44.entities.ContaCartao.count({ cartao_final: final, id: { $ne: card.id } })) throw new Error('Final já cadastrado em outro cartão.');
      await base44.entities.ContaCartao.update(card.id, { cartao_final: final });
      await onSaved();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <form onSubmit={save} className="flex items-center gap-2 text-xs flex-wrap">
    <label>Final do cartão <input className="rounded border bg-background px-2 py-1 w-16" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={final} onChange={e => setFinal(e.target.value.replace(/\D/g,''))} /></label>
    {final !== (card.cartao_final || '') && <Button size="sm" disabled={busy || final.length !== 4}>{busy ? 'Salvando…' : 'Salvar final'}</Button>}
    {error && <span role="alert" className="text-destructive">{error}</span>}
  </form>;
}