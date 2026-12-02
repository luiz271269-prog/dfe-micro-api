import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const TOLERANCIA = { fixo: 10, variavel: 30 };

// Tipo de valor e identificação do favorecido da despesa fixa.
export default function FixaValorChaveCampos({ form, onChange }) {
  const atual = form.tipo_valor || 'fixo';
  function tipoValor(tipo_valor) {
    // A tolerância acompanha o tipo só enquanto estiver no padrão; valor ajustado à mão é preservado.
    const noPadrao = Number(form.tolerancia_percentual) === TOLERANCIA[atual];
    onChange({ ...form, tipo_valor, tolerancia_percentual: noPadrao ? TOLERANCIA[tipo_valor] : form.tolerancia_percentual });
  }
  return <>
    <div>
      <Label className="text-xs">Tipo de valor</Label>
      <Select value={atual} onValueChange={tipoValor}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="fixo">Fixo</SelectItem>
          <SelectItem value="variavel">Variável</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-[10px] text-muted-foreground mt-1">{atual === 'variavel' ? 'A cada geração, o previsto passa a ser a média dos 3 últimos pagamentos baixados.' : 'O título nasce com o valor esperado do cadastro.'}</p>
    </div>
    <div>
      <Label className="text-xs">CNPJ ou CPF do favorecido</Label>
      <Input inputMode="numeric" value={form.cnpj_cpf || ''} onChange={e => onChange({ ...form, cnpj_cpf: e.target.value })} placeholder="Só números" />
    </div>
    <div className="sm:col-span-2">
      <Label className="text-xs">Nome na fatura do cartão</Label>
      <Input value={form.estabelecimento_cartao || ''} onChange={e => onChange({ ...form, estabelecimento_cartao: e.target.value })} placeholder="Ex: OPENAI *CHATGPT" />
    </div>
  </>;
}