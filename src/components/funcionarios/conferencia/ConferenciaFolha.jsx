import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { conferirFolhaCompetencia } from '@/functions/conferirFolhaCompetencia';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import ResumoAnualConferencia from './ResumoAnualConferencia';
import ResumoConferencia from './ResumoConferencia';
import ForaJanelaConferencia from './ForaJanelaConferencia';
import OrfaosConferencia from './OrfaosConferencia';
import ListaUnicaConferencia from './ListaUnicaConferencia';
import RelatorioPixFuncionarios from '../RelatorioPixFuncionarios';

// Conferência integrada: conferência da folha (todos os tipos) + rastreio PIX em uma só lista.
export default function ConferenciaFolha({ competencia, onChangeCompetencia }) {
  const [empresa, setEmpresa] = useState('todos');
  const [ano, setAno] = useState(Number(competencia?.slice(0, 4)) || new Date().getFullYear());
  const [soDivergentes, setSoDivergentes] = useState(false);
  const q = useQuery({
    queryKey: ['conferencia-folha', competencia, empresa],
    queryFn: async () => { const r = await conferirFolhaCompetencia({ competencia, empresa }); if (r.data?.error) throw new Error(r.data.error); return r.data; },
  });
  const folhas = q.data?.folhas || [];
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <Select value={empresa} onValueChange={setEmpresa}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="todos">Todas as empresas</SelectItem><SelectItem value="NeuralTec">NeuralTec</SelectItem><SelectItem value="Liesch">Liesch</SelectItem></SelectContent>
      </Select>
      <Button variant={soDivergentes ? 'default' : 'outline'} size="sm" onClick={() => setSoDivergentes(!soDivergentes)}>Somente com divergência</Button>
      {q.data && <span className="text-xs text-muted-foreground">{q.data.total_anomalias} divergência(s) no mês · somente leitura, nenhum vínculo ou pagamento é alterado.</span>}
    </div>
    <ResumoAnualConferencia ano={ano} onAno={setAno} empresa={empresa} competencia={competencia} onCompetencia={onChangeCompetencia} />
    {q.isPending && <p role="status" className="py-6 text-sm text-muted-foreground">Conferindo composição e vínculos da competência...</p>}
    {q.isError && <div role="alert" className="text-sm text-destructive">Não foi possível conferir: {q.error.message} <Button variant="outline" size="sm" onClick={() => q.refetch()}>Tentar novamente</Button></div>}
    {q.data && <>
      <ResumoConferencia data={q.data} />
      <ForaJanelaConferencia itens={q.data.fora_janela} janela={q.data.janela} competencia={competencia} />
      <OrfaosConferencia orfaos={q.data.orfaos} />
    </>}
    <RelatorioPixFuncionarios
      competencia={competencia}
      onChangeCompetencia={onChangeCompetencia}
      ano={ano}
      onAno={setAno}
      listaExterna={({ funcionarios, filtro, abrirBaixa }) => q.data && (
        <ListaUnicaConferencia folhas={folhas} competencia={competencia} funcionarios={funcionarios} filtro={filtro}
          soDivergentes={soDivergentes} abrirBaixa={abrirBaixa} onSaved={() => q.refetch()} />
      )}
    />
  </div>;
}