import { Button } from '@/components/ui/button';
import PlanoGrupoSelect from '@/components/classificacao/PlanoGrupoSelect';

export default function PlanoMoverBarra({ quantidade, grupos, onMover, onLimpar }) {
  if (!quantidade) return null;
  return <div className="flex flex-wrap items-center gap-3 border-b bg-warning/10 px-4 py-2 text-sm">
    <span className="font-medium">{quantidade} conta{quantidade === 1 ? '' : 's'} selecionada{quantidade === 1 ? '' : 's'}</span>
    <div className="w-72"><PlanoGrupoSelect grupos={grupos} onChange={onMover} placeholder="Agrupar / mover para o grupo…" /></div>
    <Button size="sm" variant="ghost" onClick={onLimpar}>Limpar seleção</Button>
  </div>;
}