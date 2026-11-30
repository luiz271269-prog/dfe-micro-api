import { formatCurrency, formatDate } from '@/lib/formatters';
import { bandeiraCartao } from '@/lib/bandeirasCartao';
import MiniaturaDocumento from '@/components/cartoes/importacoes/MiniaturaDocumento';
import AcoesLoteImportacao from '@/components/importar/AcoesLoteImportacao';

// Lista principal: só o que está aplicado E vinculado ao documento exibido no card do cartão.
export default function FaturasAplicadasLista({ aplicadas, onAbrir, onReler, onReverter, onResultado, busy }) {
  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold text-muted-foreground">Faturas aplicadas e vinculadas ao documento</h2>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-800">{aplicadas.length}</span>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Somente faturas com cartão e arquivo de origem vinculado — o mesmo documento que aparece no card do cartão. Ordenadas por data de vencimento (mais recente primeiro).
      </p>

      {aplicadas.length === 0 ? (
        <p className="rounded-xl border bg-card p-4 text-xs text-muted-foreground">Nenhuma fatura aplicada com documento vinculado. As faturas existentes aparecem na auditoria abaixo.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-xs">
            <thead className="bg-muted">
              <tr>{['Vencimento', 'Cartão', 'Referência', 'Total', 'Composição', 'Documento', 'Situação', 'Ações'].map((c) => (
                <th key={c} className="p-2.5 text-left font-semibold">{c}</th>
              ))}</tr>
            </thead>
            <tbody>
              {aplicadas.map(({ fatura, cartao, lote, arquivo, lancamentos }) => {
                const b = bandeiraCartao(cartao.bandeira);
                return (
                  <tr key={fatura.id} className={`border-t border-l-4 ${b.borda}`}>
                    <td className="p-2.5 whitespace-nowrap font-semibold tabular-nums">{formatDate(fatura.data_vencimento)}</td>
                    <td className="p-2.5">
                      <span className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full shrink-0 ${b.dot}`} />
                        <span className="font-semibold">{cartao.nome}</span>
                      </span>
                      <span className={`text-[10px] font-semibold ${b.text}`}>{cartao.bandeira || '—'}</span>
                    </td>
                    <td className="p-2.5 whitespace-nowrap">{fatura.mes_referencia}</td>
                    <td className="p-2.5 text-right font-bold tabular-nums whitespace-nowrap">{formatCurrency(fatura.valor_total)}</td>
                    <td className="p-2.5 whitespace-nowrap text-muted-foreground">{lancamentos} lanç.</td>
                    <td className="p-2.5">
                      <span className="flex items-center gap-2">
                        <MiniaturaDocumento
                          arquivo={arquivo}
                          nome={lote.file_name}
                          titulo={`${cartao.nome} — ${fatura.mes_referencia}`}
                          onAbrir={onAbrir} />
                        <span className="text-[10px] text-muted-foreground max-w-[140px] truncate" title={lote.file_name}>{lote.file_name || 'Arquivo'}</span>
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-green-100 text-green-800 whitespace-nowrap">Aplicada · documento vinculado</span>
                    </td>
                    <td className="p-2.5">
                      <AcoesLoteImportacao batch={lote} onReler={onReler} onReverter={onReverter} onResultado={onResultado} busy={busy} compacto />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}