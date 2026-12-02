import { Filter, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { LINHAS_FILTRO_DRE_CARTAO } from '@/lib/linhasDRECartao';

export const FILTROS_VAZIOS = {
  bandeira: 'todas',
  tipo: 'todos',
  fatura: 'todas',
  pagamento: 'todos',
  valorDe: '',
  valorAte: '',
};

export default function FiltrosCartoes({ filtros, onChange, cartoes, filtradas, total, dre = 'todas', onDre }) {
  const bandeiras = [...new Set((cartoes || []).map((c) => c.bandeira).filter(Boolean))].sort();
  const ativo = dre !== 'todas' || Object.keys(FILTROS_VAZIOS).some((k) => filtros[k] !== FILTROS_VAZIOS[k]);
  const set = (campo, valor) => onChange({ ...filtros, [campo]: valor });

  return (
    <div className="bg-card rounded-xl border px-3 py-2 mb-3 flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
        <Filter className="w-3.5 h-3.5" /> Filtrar
      </span>

      <Select value={filtros.bandeira} onValueChange={(v) => set('bandeira', v)}>
        <SelectTrigger className="h-8 w-[160px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Todos os cartões</SelectItem>
          {bandeiras.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select value={filtros.tipo} onValueChange={(v) => set('tipo', v)}>
        <SelectTrigger className="h-8 w-[155px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Pessoal e empresarial</SelectItem>
          <SelectItem value="pessoal">Pessoal</SelectItem>
          <SelectItem value="empresarial">Empresarial</SelectItem>
        </SelectContent>
      </Select>

      <Select value={filtros.fatura} onValueChange={(v) => set('fatura', v)}>
        <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Todas as faturas</SelectItem>
          <SelectItem value="aberta">Aberta</SelectItem>
          <SelectItem value="paga_total">Paga</SelectItem>
          <SelectItem value="vencida">Vencida</SelectItem>
        </SelectContent>
      </Select>

      <Select value={filtros.pagamento} onValueChange={(v) => set('pagamento', v)}>
        <SelectTrigger className="h-8 w-[165px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Todos os pagamentos</SelectItem>
          <SelectItem value="Quitada">Quitada</SelectItem>
          <SelectItem value="Parcial">Parcial</SelectItem>
          <SelectItem value="Aberta">Em aberto</SelectItem>
        </SelectContent>
      </Select>

      {onDre &&
        <Select value={dre} onValueChange={onDre}>
          <SelectTrigger className="h-8 w-[210px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as linhas da DRE</SelectItem>
            {LINHAS_FILTRO_DRE_CARTAO.map((l) => <SelectItem key={l.key} value={l.key}>{l.label}</SelectItem>)}
          </SelectContent>
        </Select>
      }

      <div className="flex items-center gap-1">
        <Input
          type="number"
          min="0"
          step="0.01"
          placeholder="R$ de"
          value={filtros.valorDe}
          onChange={(e) => set('valorDe', e.target.value)}
          className="h-8 w-[92px] text-xs" />
        <span className="text-[10px] text-muted-foreground">até</span>
        <Input
          type="number"
          min="0"
          step="0.01"
          placeholder="R$ até"
          value={filtros.valorAte}
          onChange={(e) => set('valorAte', e.target.value)}
          className="h-8 w-[92px] text-xs" />
      </div>

      {ativo &&
        <button
          type="button"
          onClick={() => { onChange(FILTROS_VAZIOS); onDre?.('todas'); }}
          className="h-8 px-2 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground rounded-md hover:bg-muted transition-colors">
          <X className="w-3.5 h-3.5" /> Limpar
        </button>
      }

      <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">{filtradas} de {total} faturas</span>
    </div>
  );
}