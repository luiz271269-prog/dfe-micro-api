import { useState } from 'react';
import { formatCurrency, formatDate } from '@/lib/formatters';
import AvisoClassificacaoFatura from '@/components/importar/AvisoClassificacaoFatura';
import LinhaRevisaoFatura from '@/components/importar/LinhaRevisaoFatura';
import ConferenciaTotaisFatura from '@/components/importar/ConferenciaTotaisFatura';
import { resumirFatura } from '@/lib/faturaComposicao';
import { PREFIXO_REVISAR } from '@/lib/linhasFaturaExtraidas';
import { exigeClassificacao, pendenciasLinha, classificarManual, preencherFaltantes } from '@/lib/classificacaoFaturaImportacao';

const COLUNAS = ['#', 'Status', 'Tipo da linha', 'Data', 'Estabelecimento', 'Valor', 'Categoria', 'Natureza', 'Quem comprou', 'Tipo de compra', 'Classificação'];

// Revisão dos lançamentos da fatura antes de gravar: classificação obrigatória só para despesas.
export default function TabelaRevisaoFatura({ records, setRecords, opcoes, confirmacao, onConfirmacao }) {
  const [filtro, setFiltro] = useState('todas');
  const fatura = records.find((r) => r.data.__type === 'FaturaCartao')?.data;
  const linhas = records.map((rec, i) => ({ rec, i })).filter(({ rec }) => rec.data.__type === 'LancamentoCartao');
  const selecionadas = linhas.filter(({ rec }) => rec.selected);
  const pendentes = selecionadas.filter(({ rec }) => pendenciasLinha(rec.data, opcoes).length).length;
  const naoExigem = selecionadas.filter(({ rec }) => !exigeClassificacao(rec.data)).length;
  const resumo = resumirFatura(selecionadas.map(({ rec }) => rec.data), fatura?.valor_total);
  const filtros = {
    todas: ['Todas', linhas],
    pendentes: ['Classificação pendente', linhas.filter(({ rec }) => pendenciasLinha(rec.data, opcoes).length)],
    incertas: ['Tipo a revisar', linhas.filter(({ rec }) => rec.data.tipo_linha === 'indefinido')],
  };
  const alterar = (i, fn) => setRecords((rs) => rs.map((r, j) => (j === i ? fn(r) : r)));
  const preencher = (valores) => setRecords((rs) => rs.map((r) =>
    r.selected && r.data.__type === 'LancamentoCartao' && exigeClassificacao(r.data) ? { ...r, data: preencherFaltantes(r.data, valores, opcoes) } : r));
  const definirTipo = (d, tipo_linha) => ({ ...d, tipo_linha, observacao: tipo_linha !== 'indefinido' && d.observacao?.startsWith(PREFIXO_REVISAR) ? undefined : d.observacao });

  return (
    <div>
      <AvisoClassificacaoFatura pendentes={pendentes} naoExigem={naoExigem} opcoes={opcoes} onPreencher={preencher} />
      {fatura && <p className="mb-2 text-xs text-muted-foreground">Fatura {fatura.mes_referencia || '—'} · vencimento {formatDate(fatura.data_vencimento)} · total impresso <strong className="text-foreground">{formatCurrency(fatura.valor_total)}</strong> · {linhas.length} lançamentos lidos, na ordem do documento</p>}
      {fatura && <ConferenciaTotaisFatura resumo={resumo} confirmacao={confirmacao} onConfirmar={onConfirmacao} onDesfazer={() => onConfirmacao(null)} />}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {Object.entries(filtros).map(([k, [rotulo, lista]]) => (
          <button key={k} type="button" onClick={() => setFiltro(k)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${filtro === k ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-muted'}`}>
            {rotulo} · {lista.length}
          </button>
        ))}
      </div>
      <div className="bg-card rounded-xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="px-3 py-2 w-8">
                  <input type="checkbox" aria-label="Selecionar todos" checked={linhas.every(({ rec }) => rec.selected)}
                    onChange={(e) => setRecords((rs) => rs.map((r) => ({ ...r, selected: e.target.checked })))} />
                </th>
                {COLUNAS.map((c) => <th key={c} className="px-2 py-2 text-left font-semibold text-muted-foreground whitespace-nowrap">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {filtros[filtro][1].map(({ rec, i }) => (
                <LinhaRevisaoFatura key={i} rec={rec} opcoes={opcoes}
                  onToggle={(selected) => alterar(i, (r) => ({ ...r, selected }))}
                  onTipoLinha={(tipo_linha) => alterar(i, (r) => ({ ...r, data: definirTipo(r.data, tipo_linha) }))}
                  onClassificar={(patch) => alterar(i, (r) => ({ ...r, data: classificarManual(r.data, patch) }))} />
              ))}
              {!filtros[filtro][1].length && <tr><td colSpan={COLUNAS.length + 1} className="px-3 py-4 text-center text-muted-foreground">Nenhuma linha neste filtro.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}