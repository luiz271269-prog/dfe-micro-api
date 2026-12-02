import { formatCurrency, formatDate } from '@/lib/formatters';
import AvisoClassificacaoFatura from '@/components/importar/AvisoClassificacaoFatura';
import LinhaRevisaoFatura from '@/components/importar/LinhaRevisaoFatura';
import { exigeClassificacao, pendenciasLinha, classificarManual, preencherFaltantes } from '@/lib/classificacaoFaturaImportacao';

const COLUNAS = ['Status', 'Tipo da linha', 'Data', 'Estabelecimento', 'Valor', 'Categoria', 'Natureza', 'Quem comprou', 'Tipo de compra', 'Classificação'];

// Revisão dos lançamentos da fatura antes de gravar: classificação obrigatória só para despesas.
export default function TabelaRevisaoFatura({ records, setRecords, opcoes }) {
  const fatura = records.find((r) => r.data.__type === 'FaturaCartao')?.data;
  const linhas = records.map((rec, i) => ({ rec, i })).filter(({ rec }) => rec.data.__type === 'LancamentoCartao');
  const selecionadas = linhas.filter(({ rec }) => rec.selected);
  const pendentes = selecionadas.filter(({ rec }) => pendenciasLinha(rec.data, opcoes).length).length;
  const naoExigem = selecionadas.filter(({ rec }) => !exigeClassificacao(rec.data)).length;
  const alterar = (i, fn) => setRecords((rs) => rs.map((r, j) => (j === i ? fn(r) : r)));
  const preencher = (valores) => setRecords((rs) => rs.map((r) =>
    r.selected && r.data.__type === 'LancamentoCartao' && exigeClassificacao(r.data) ? { ...r, data: preencherFaltantes(r.data, valores, opcoes) } : r));

  return (
    <div>
      <AvisoClassificacaoFatura pendentes={pendentes} naoExigem={naoExigem} opcoes={opcoes} onPreencher={preencher} />
      {fatura && <p className="mb-2 text-xs text-muted-foreground">Fatura {fatura.mes_referencia || '—'} · vencimento {formatDate(fatura.data_vencimento)} · total impresso <strong className="text-foreground">{formatCurrency(fatura.valor_total)}</strong> · {linhas.length} lançamentos lidos</p>}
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
              {linhas.map(({ rec, i }) => (
                <LinhaRevisaoFatura key={i} rec={rec} opcoes={opcoes}
                  onToggle={(selected) => alterar(i, (r) => ({ ...r, selected }))}
                  onTipoLinha={(tipo_linha) => alterar(i, (r) => ({ ...r, data: { ...r.data, tipo_linha } }))}
                  onClassificar={(patch) => alterar(i, (r) => ({ ...r, data: classificarManual(r.data, patch) }))} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}