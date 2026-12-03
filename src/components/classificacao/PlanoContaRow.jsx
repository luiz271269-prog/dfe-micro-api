import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import VinculosMultiSelect from '@/components/classificacao/VinculosMultiSelect';
import PlanoGrupoSelect from '@/components/classificacao/PlanoGrupoSelect';
import { codigoDa, grupoDa } from '@/lib/planoContasGrupos';

export const COLUNAS_PLANO = 'lg:grid-cols-[24px_70px_minmax(240px,1.5fr)_minmax(160px,1fr)_minmax(160px,1fr)_minmax(170px,0.9fr)_90px]';

export default function PlanoContaRow({ item, tipos, centros, grupos, selecionada, onSelecionar, onChange, onMover }) {
  const naturezas = item.naturezas_vinculadas?.length ? item.naturezas_vinculadas : item.natureza_vinculada ? [item.natureza_vinculada] : [];
  const alterar = dados => onChange(item.id, { ...item, ...dados });
  return <div className={`grid grid-cols-1 gap-3 border-b px-4 py-3 last:border-0 lg:items-center ${COLUNAS_PLANO} ${selecionada ? 'bg-primary/5' : ''}`}>
    <Checkbox checked={selecionada} onCheckedChange={v => onSelecionar(item.id, !!v)} />
    <span className="font-mono text-sm font-semibold text-primary">{codigoDa(item.rotulo) || '—'}</span>
    <div><Input value={item.rotulo} onChange={e => alterar({ rotulo: e.target.value })} /><p className="mt-1 text-xs text-muted-foreground">Chave preservada: {item.chave}</p></div>
    <VinculosMultiSelect itens={tipos} value={naturezas} onChange={naturezas_vinculadas => alterar({ naturezas_vinculadas, natureza_vinculada: naturezas_vinculadas[0] || '' })} placeholder="Sem natureza" />
    <VinculosMultiSelect itens={centros} value={item.centros_custo_vinculados || []} onChange={centros_custo_vinculados => alterar({ centros_custo_vinculados })} placeholder="Todos os centros" />
    <PlanoGrupoSelect grupos={grupos} value={grupos.some(([n]) => n === grupoDa(item)) ? grupoDa(item) : undefined} onChange={numero => onMover([item.id], numero)} placeholder="Sem grupo" />
    <label className="flex items-center gap-2 text-sm"><Switch checked={item.ativo} onCheckedChange={ativo => alterar({ ativo })} />Ativa</label>
  </div>;
}