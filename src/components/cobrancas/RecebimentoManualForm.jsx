import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { registrarRecebimentoManual } from '@/functions/registrarRecebimentoManual';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatCurrency } from '@/lib/formatters';
import { MEIOS_RECEBIMENTO, MEIOS_SEM_CONTA } from '@/lib/meioRecebimento';

const SELECT = 'mt-1 w-full rounded-md border bg-background p-2 text-sm';

// Registro manual: data, meio, conta, valor e justificativa. Não cria vínculo com o extrato.
export default function RecebimentoManualForm({ titulo, saldo, onSaved }) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const [data, setData] = useState(hoje), [meio, setMeio] = useState('pix'), [conta, setConta] = useState('');
  const [valor, setValor] = useState(String(saldo)), [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState(''), [busy, setBusy] = useState(false);
  const pedidoId = useRef(crypto.randomUUID());
  const contas = useQuery({ queryKey: ['contas-bancarias-extrato'], queryFn: async () => (await base44.entities.LancamentoBancario.list({ distinct: 'conta_bancaria' })).items.filter(Boolean) });

  const exigeConta = !MEIOS_SEM_CONTA.includes(meio);
  const quantia = Number(valor);
  const faltas = [
    !data && 'data do recebimento',
    data > hoje && 'data não pode ser futura',
    !(quantia > 0) && 'valor recebido',
    Math.round(quantia * 100) > Math.round(saldo * 100) && `valor até o saldo de ${formatCurrency(saldo)}`,
    exigeConta && !conta.trim() && 'conta bancária',
    descricao.trim().length < 10 && 'justificativa (mínimo 10 caracteres)',
  ].filter(Boolean);

  async function salvar(e) {
    e.preventDefault();
    if (busy || faltas.length) return;
    setBusy(true); setErro('');
    try {
      const r = await registrarRecebimentoManual({ titulo_id: titulo.id, pedido_id: pedidoId.current, data, meio, conta_bancaria: exigeConta ? conta.trim() : '', valor: quantia, descricao: descricao.trim() });
      if (!r.data?.success) throw new Error(r.data?.error || 'Não foi possível registrar o recebimento.');
      onSaved();
    } catch (err) { setErro(err.response?.data?.error || err.message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={salvar} className="space-y-3">
      <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">Registro manual não cria movimento bancário nem concilia com o extrato. Use quando o crédito ainda não foi importado ou não passa pelo banco.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="rec-data">Data do recebimento</Label><Input id="rec-data" className="mt-1" type="date" max={hoje} value={data} onChange={e => setData(e.target.value)} disabled={busy} /></div>
        <div><Label htmlFor="rec-meio">Meio de recebimento</Label><select id="rec-meio" className={SELECT} value={meio} onChange={e => setMeio(e.target.value)} disabled={busy}>{Object.entries(MEIOS_RECEBIMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div>
          <Label htmlFor="rec-conta">Conta bancária{exigeConta ? '' : ' (não se aplica)'}</Label>
          <Input id="rec-conta" className="mt-1" list="rec-contas" value={exigeConta ? conta : ''} onChange={e => setConta(e.target.value)} disabled={busy || !exigeConta} placeholder={contas.isLoading ? 'Carregando contas…' : 'Selecione ou digite a conta'} />
          <datalist id="rec-contas">{(contas.data || []).map(c => <option key={c} value={c} />)}</datalist>
        </div>
        <div><Label htmlFor="rec-valor">Valor recebido</Label><Input id="rec-valor" className="mt-1" type="number" min="0.01" max={saldo} step="0.01" value={valor} onChange={e => setValor(e.target.value)} disabled={busy} /></div>
      </div>
      <div><Label htmlFor="rec-descricao">Descrição / justificativa</Label><Input id="rec-descricao" className="mt-1" maxLength={500} value={descricao} onChange={e => setDescricao(e.target.value)} disabled={busy} placeholder="Como o recebimento foi identificado (mínimo 10 caracteres)" /></div>
      <p className="text-sm">Saldo após o recebimento: <b className="tabular-nums">{formatCurrency(Math.max(0, saldo - (quantia || 0)))}</b></p>
      {!!faltas.length && <p className="text-xs text-muted-foreground">Falta informar: {faltas.join(' · ')}.</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex justify-end"><Button type="submit" disabled={busy || !!faltas.length}>{busy ? 'Registrando…' : Math.round(quantia * 100) === Math.round(saldo * 100) ? 'Confirmar quitação manual' : 'Registrar recebimento parcial'}</Button></div>
    </form>
  );
}