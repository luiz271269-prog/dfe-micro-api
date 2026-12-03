import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { brl } from '@/components/saques/saquesFormat';

export default function CambioPedidoDialog({ pedido, onClose, onSalvar }) {
  const [moeda, setMoeda] = useState('USD');
  const [original, setOriginal] = useState('');
  const [taxa, setTaxa] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const num = v => Number(String(v).replace(',', '.'));
  const reais = num(original) * num(taxa);
  async function salvar() {
    setErro(''); setSalvando(true);
    try { await onSalvar({ item_id: pedido.id, moeda, valor_original: num(original), taxa_cambio: num(taxa) }); onClose(); }
    catch (e) { setErro(e.message); }
    setSalvando(false);
  }
  return <Dialog open={!!pedido} onOpenChange={v => !v && onClose()}>
    <DialogContent>
      <DialogHeader><DialogTitle>Câmbio do pedido {pedido?.pedido}</DialogTitle><DialogDescription>{pedido?.fornecedor} · o CMV em reais passa a ser valor original × câmbio do dia do pagamento.</DialogDescription></DialogHeader>
      <div className="grid grid-cols-3 gap-3">
        <div><Label>Moeda</Label><Select value={moeda} onValueChange={setMoeda}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="PYG">PYG</SelectItem></SelectContent></Select></div>
        <div><Label>Valor original</Label><Input className="mt-1" inputMode="decimal" value={original} onChange={e => setOriginal(e.target.value)} /></div>
        <div><Label>Câmbio (R$)</Label><Input className="mt-1" inputMode="decimal" value={taxa} onChange={e => setTaxa(e.target.value)} /></div>
      </div>
      <p className="text-sm">CMV em reais: <strong className="tabular-nums">{reais > 0 ? brl(reais) : '—'}</strong></p>
      {erro && <p className="text-sm text-destructive">{erro}</p>}
      <DialogFooter><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={salvar} disabled={salvando || !(reais > 0)}>{salvando ? 'Salvando…' : 'Salvar câmbio'}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}