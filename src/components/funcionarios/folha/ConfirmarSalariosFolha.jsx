import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/formatters';

export default function ConfirmarSalariosFolha({ competencia, itens, ocupado, erro, onClose, onConfirmar }) {
  const [valores, setValores] = useState({});
  const mensais = itens?.filter(i => i.tipo === 'mensal') || [];
  const valor = i => valores[i.funcionario_id] ?? String(i.salario_base ?? '');
  const enviar = e => {
    e.preventDefault();
    onConfirmar(mensais.map(i => ({ funcionario_id: i.funcionario_id, salario_base: Number(valor(i)), salario_anterior: i.salario_base ?? null })));
  };
  return <Dialog open onOpenChange={aberto => { if (!aberto && !ocupado) onClose(); }}>
    <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
      <DialogHeader><DialogTitle>Confirmar salários · {competencia}</DialogTitle>
        <DialogDescription>Ao confirmar, os valores informados serão usados na folha mensal e atualizados no cadastro. Folhas já existentes não serão alteradas.</DialogDescription>
      </DialogHeader>
      <form onSubmit={enviar} className="space-y-3">
        {!itens && !erro && <p role="status" className="text-sm text-muted-foreground">Consultando folhas pendentes…</p>}
        {itens?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma folha pendente nesta competência.</p>}
        {mensais.map(i => <label key={i.funcionario_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
          <span className="text-sm font-medium">{i.funcionario} <span className="block text-xs text-muted-foreground">Cadastrado: {i.salario_base == null ? 'não informado' : formatCurrency(i.salario_base)}</span></span>
          <Input className="w-36" type="number" min="0.01" step="0.01" required value={valor(i)} disabled={ocupado} onChange={e => setValores(v => ({ ...v, [i.funcionario_id]: e.target.value }))} />
        </label>)}
        {itens?.some(i => i.tipo === 'ferias') && <p className="text-sm text-muted-foreground">As folhas de férias elegíveis serão geradas pelas regras atuais, sem edição de salário nesta tela.</p>}
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={ocupado} onClick={onClose}>Fechar</Button>
          {!!itens?.length && <Button type="submit" disabled={ocupado}>{ocupado ? 'Gerando…' : 'Confirmar e gerar folhas'}</Button>}
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}