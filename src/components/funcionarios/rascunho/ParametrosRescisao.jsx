import { Input } from '@/components/ui/input';
import { TIPOS_RESCISAO } from '@/lib/rescisaoEngine';

const CAMPOS = [['dataAdmissao','Data de admissão','date'],['dataDesligamento','Data de desligamento','date'],['salarioBase','Salário-base (R$)','number',0.01],['mediaVariaveis','Média variável (R$)','number',0],['saldoFgts','Saldo FGTS (R$)','number',0],['feriasPendentesDias','Dias de férias pendentes','number',0],['feriasDobradasDias','Dias de férias em dobro','number',0],['saldoBanco','Saldo do banco de horas (h)','number']];
export default function ParametrosRescisao({ value, onChange }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <label className="space-y-1 text-sm">Tipo de rescisão<select className="block h-9 w-full rounded-md border bg-background px-2" value={value.tipo} onChange={e => onChange('tipo', e.target.value)}>{Object.entries(TIPOS_RESCISAO).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <label className="space-y-1 text-sm">Aviso prévio<select className="block h-9 w-full rounded-md border bg-background px-2" value={value.avisoPrevio} onChange={e => onChange('avisoPrevio', e.target.value)}><option value="indenizado">Indenizado</option><option value="trabalhado">Trabalhado</option><option value="dispensado">Dispensado</option></select></label>
    {CAMPOS.map(([k,label,tipo,min]) => <label key={k} className="space-y-1 text-sm">{label}<Input type={tipo} min={min} step={tipo === 'number' ? (k.startsWith('ferias') ? '1' : '0.01') : undefined} required={tipo === 'date' || k === 'salarioBase'} value={value[k] ?? ''} onChange={e => onChange(k, e.target.value)} /></label>)}
    <label className="space-y-1 text-sm">Dias de saldo salarial<Input type="number" min="0" max="30" step="1" placeholder="Automático" value={value.diasSaldoSalario ?? ''} onChange={e => onChange('diasSaldoSalario', e.target.value)} /></label>
    {value.avisoPrevio === 'indenizado' && ['sem_justa_causa', 'acordo'].includes(value.tipo) && <label className="space-y-1 text-sm">Fim projetado do aviso (se confirmado)<Input type="date" min={value.dataDesligamento || undefined} value={value.dataProjetada ?? ''} onChange={e => onChange('dataProjetada', e.target.value)} /></label>}
  </div>;
}