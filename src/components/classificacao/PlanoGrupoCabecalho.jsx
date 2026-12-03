import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';

export default function PlanoGrupoCabecalho({ numero, nome, total, selecionadas, onSelecionarTodas, onNovaConta }) {
  const [aberto, setAberto] = useState(false);
  const [rotulo, setRotulo] = useState('');
  const [saving, setSaving] = useState(false);
  async function adicionar() {
    if (!rotulo.trim()) return;
    setSaving(true);
    await onNovaConta(numero, rotulo.trim());
    setSaving(false); setRotulo(''); setAberto(false);
  }
  return <div className="border-b bg-primary/5 px-4 py-2">
    <div className="flex items-center justify-between gap-2">
      <label className="flex items-center gap-3 text-sm font-bold text-foreground">
        {total > 0 && <Checkbox checked={total > 0 && selecionadas === total} onCheckedChange={v => onSelecionarTodas(!!v)} />}
        {numero}. {nome}<span className="text-xs font-normal text-muted-foreground">{total} conta{total === 1 ? '' : 's'}</span>
      </label>
      {onNovaConta && <Button size="sm" variant="ghost" onClick={() => setAberto(!aberto)}><Plus />Nova conta</Button>}
    </div>
    {aberto && <div className="mt-2 flex gap-2">
      <Input autoFocus value={rotulo} onChange={e => setRotulo(e.target.value)} onKeyDown={e => e.key === 'Enter' && adicionar()} placeholder={`Nome da nova conta em ${numero}. ${nome}`} />
      <Button size="sm" onClick={adicionar} disabled={saving || !rotulo.trim()}>{saving ? 'Criando…' : 'Adicionar'}</Button>
      <Button size="sm" variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
    </div>}
  </div>;
}