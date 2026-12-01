import FolhaConferenciaLinha from './FolhaConferenciaLinha';
import RelatorioPixLinha from '../RelatorioPixLinha';

const CORRETAS = ['correto', 'correto_fora_janela'];

// Lista única: camada 1 = conferência da composição/vínculos; camada 2 = rastreio PIX (5º–7º dia útil).
export default function ListaUnicaConferencia({ folhas, competencia, funcionarios, filtro, soDivergentes, abrirBaixa, onSaved }) {
  const pixPorFolha = {};
  const pixSemFolha = [];
  funcionarios.forEach(fn => fn.competencias.forEach(c => {
    if (c.competencia !== competencia) return;
    if (c.folha_id) pixPorFolha[c.folha_id] = { c, nome: fn.funcionario };
    else pixSemFolha.push({ c, nome: fn.funcionario });
  }));

  const visiveis = folhas.filter(f => {
    const px = pixPorFolha[f.id];
    const divergente = f.anomalias > 0 || (px && !CORRETAS.includes(px.c.classificacao_auditoria));
    if (soDivergentes && !divergente) return false;
    if (filtro === 'todos') return true;
    return !!px || f.anomalias > 0;
  });

  if (!visiveis.length && !pixSemFolha.length) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma folha encontrada para os filtros nesta competência.</p>;
  }
  return <div className="space-y-3">
    {visiveis.map(f => {
      const px = pixPorFolha[f.id];
      return <div key={f.id} className="space-y-1">
        <FolhaConferenciaLinha f={f} competencia={competencia} onSaved={onSaved} />
        {px && <div className="ml-4 rounded-xl border bg-card">
          <p className="border-b px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Rastreio PIX · {px.nome}</p>
          <RelatorioPixLinha comp={px.c} onResolver={() => abrirBaixa([{ tipo: 'FolhaPagamento', id: f.id, descricao: `${px.nome} · ${competencia}` }])} />
        </div>}
      </div>;
    })}
    {pixSemFolha.map(({ c, nome }, i) => <div key={i} className="rounded-xl border bg-card">
      <p className="border-b px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Rastreio PIX sem folha na conferência · {nome}</p>
      <RelatorioPixLinha comp={c} />
    </div>)}
  </div>;
}