import { formatCurrency, formatDate } from '@/lib/formatters';
import StatusBadge from '@/components/importar/StatusBadgeRevisao';
import CampoSelectFatura from '@/components/importar/CampoSelectFatura';
import { NATUREZAS, TIPOS_LINHA, ORIGENS_CLASSIFICACAO, exigeClassificacao, pendenciasLinha, confirmavel } from '@/lib/classificacaoFaturaImportacao';

export default function LinhaRevisaoFatura({ rec, opcoes, onToggle, onTipoLinha, onClassificar }) {
  const d = rec.data;
  const exige = exigeClassificacao(d);
  const faltas = pendenciasLinha(d, opcoes);
  const falta = (nome) => faltas.includes(nome);
  const campo = (label, chave, lista, pendente) => (
    <td className="px-2 py-1.5">
      <CampoSelectFatura label={label} value={d[chave]} opcoes={lista} pendente={exige && pendente} disabled={!exige} onChange={(v) => onClassificar({ [chave]: v })} />
    </td>
  );
  return (
    <tr className={`border-b ${rec.selected ? '' : 'opacity-50'} ${rec.selected && faltas.length ? 'bg-warning/5' : ''}`}>
      <td className="px-3 py-1.5"><input type="checkbox" aria-label="Incluir na importação" checked={rec.selected} onChange={(e) => onToggle(e.target.checked)} /></td>
      <td className="px-2 py-1.5 tabular-nums text-muted-foreground">{d.sequencia_fatura}</td>
      <td className="px-2 py-1.5"><StatusBadge status={rec.status} /></td>
      <td className="px-2 py-1.5"><CampoSelectFatura label="Tipo da linha" value={d.tipo_linha || 'despesa'} opcoes={TIPOS_LINHA} onChange={onTipoLinha} /></td>
      <td className="px-2 py-1.5 whitespace-nowrap">{formatDate(d.data_lancamento)}</td>
      <td className="px-2 py-1.5 min-w-[200px] max-w-[320px]">
        <div className="break-words leading-tight">{d.estabelecimento}</div>
        {d.descricao && <div className="text-[10px] text-muted-foreground leading-tight">{d.descricao}</div>}
        {d.ocorrencia_fatura > 1 && <div className="text-[10px] text-muted-foreground leading-tight">Linha repetida nº {d.ocorrencia_fatura} · mantida como transação própria</div>}
        {d.tipo_linha === 'indefinido' && d.observacao && <div className="text-[10px] font-semibold text-warning leading-tight">{d.observacao}</div>}
      </td>
      <td className="px-2 py-1.5 text-right tabular-nums font-medium whitespace-nowrap">{formatCurrency(d.valor)}</td>
      {campo('Categoria', 'categoria', opcoes.categoria, falta('Categoria') || falta('Categoria genérica'))}
      {campo('Natureza', 'natureza', NATUREZAS, falta('Natureza'))}
      {campo('Quem comprou', 'origem_compra', opcoes.origem, falta('Quem comprou'))}
      {campo('Tipo de compra', 'tipo_compra', opcoes.tipo, falta('Tipo de compra'))}
      <td className="px-2 py-1.5 min-w-[170px] text-[11px] leading-tight">
        {!exige ? <span className="text-muted-foreground">Não exige classificação</span> :
          faltas.length ? <>
            <span className="font-semibold text-destructive">Falta: {faltas.join(', ')}</span>
            {confirmavel(d, opcoes) && <button type="button" onClick={() => onClassificar({})} className="mt-1 block font-semibold text-primary hover:underline">Confirmar como está</button>}
          </> :
          <span className="font-semibold text-success" title={d.classificacao_motivo}>Completo · {ORIGENS_CLASSIFICACAO[d.classificacao_origem] || 'Sem origem'}</span>}
        {exige && d.classificacao_motivo && <span className="block text-[10px] text-muted-foreground">{d.classificacao_motivo}</span>}
      </td>
    </tr>
  );
}