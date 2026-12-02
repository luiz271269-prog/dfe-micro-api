import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FREQUENCIAS, PASSO_DIAS } from '@/components/recorrentes/fixasEngine';

export default function FrequenciaRecorrente({ form, onChange }) {
  const porDias = !!PASSO_DIAS[form.frequencia];
  return <>
    <div><Label>Periodicidade</Label><Select value={form.frequencia || 'mensal'} onValueChange={frequencia => onChange({ ...form, frequencia })}>
      <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
        {Object.entries(FREQUENCIAS).map(([valor, rotulo]) => <SelectItem key={valor} value={valor}>{rotulo}</SelectItem>)}
      </SelectContent></Select></div>
    <div><Label>{porDias ? 'Data inicial' : 'Mês inicial'}</Label><Input type={porDias ? 'date' : 'month'} value={porDias ? form.data_inicio || '' : form.mes_inicio || ''} onChange={e => onChange(porDias ? { ...form, data_inicio: e.target.value } : { ...form, mes_inicio: e.target.value })} />
      <p className="text-[10px] text-muted-foreground">{porDias ? `Define o dia da semana e inicia o ciclo de ${PASSO_DIAS[form.frequencia]} dias.` : 'Define quando a previsão começa, mesmo sem pagamentos.'}</p></div>
    <div className="sm:col-span-2"><Label>Conta do extrato</Label><Input value={form.conta_bancaria || ''} placeholder="Todas as contas" onChange={e => onChange({ ...form, conta_bancaria: e.target.value })} /></div>
  </>;
}