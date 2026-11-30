import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { arquivoDoLote } from '@/lib/papelImportacao';

const comoLista = (r) => Array.isArray(r) ? r : (r?.items || []);

export default function FaturasDoCartaoSelecionado({ cartao }) {
  const [faturas, setFaturas] = useState(null);
  const [lotes, setLotes] = useState({});

  useEffect(() => {
    let vivo = true;
    setFaturas(null);
    (async () => {
      const lista = comoLista(await base44.entities.FaturaCartao.filter(
        { conta_cartao_id: cartao.id }, { sort: '-data_vencimento', limit: 24 }
      ));
      const ids = [...new Set(lista.map((f) => f.import_batch_id).filter(Boolean))];
      const mapa = {};
      if (ids.length) {
        const encontrados = comoLista(await base44.entities.ImportBatch.filter({ id: { $in: ids } }, { limit: 50 }));
        encontrados.forEach((b) => { mapa[b.id] = b; });
      }
      if (vivo) { setFaturas(lista); setLotes(mapa); }
    })();
    return () => { vivo = false; };
  }, [cartao.id]);

  if (!faturas) return <p className="text-[11px] text-muted-foreground mt-3">Carregando faturas de {cartao.nome}…</p>;
  if (!faturas.length) return <p className="text-[11px] text-muted-foreground mt-3 italic">Nenhuma fatura cadastrada para este cartão.</p>;

  const printDe = (f) => {
    const lote = f.import_batch_id ? lotes[f.import_batch_id] : null;
    if (!lote) return null;
    const arquivo = arquivoDoLote(lote);
    return arquivo.uri || arquivo.url ? { nome: lote.file_name || 'arquivo' } : null;
  };
  const comPrint = faturas.filter((f) => printDe(f)).length;

  return (
    <div className="mt-3 rounded-lg border bg-background overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-muted/40 border-b">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Faturas de {cartao.nome} · {faturas.length}
        </p>
        <p className="text-[10px]">
          <span className="text-emerald-600 font-semibold">{comPrint} com print</span>
          <span className="text-muted-foreground"> · </span>
          <span className="text-amber-600 font-semibold">{faturas.length - comPrint} sem print</span>
        </p>
      </div>
      <div className="max-h-56 overflow-y-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b bg-card text-muted-foreground">
              <th className="px-2 py-1 text-left font-semibold">Vencimento</th>
              <th className="px-2 py-1 text-left font-semibold">Competência</th>
              <th className="px-2 py-1 text-right font-semibold">Valor</th>
              <th className="px-2 py-1 text-left font-semibold">Print da fatura</th>
            </tr>
          </thead>
          <tbody>
            {faturas.map((f) => {
              const print = printDe(f);
              return (
                <tr key={f.id} className="border-b last:border-0">
                  <td className="px-2 py-1 whitespace-nowrap">{formatDate(f.data_vencimento)}</td>
                  <td className="px-2 py-1 whitespace-nowrap text-muted-foreground">{f.mes_referencia || '—'}</td>
                  <td className="px-2 py-1 text-right tabular-nums">{formatCurrency(f.valor_total)}</td>
                  <td className="px-2 py-1">
                    {print
                      ? <span className="text-emerald-700 truncate inline-block max-w-[220px] align-middle" title={print.nome}>aplicado · {print.nome}</span>
                      : <span className="text-amber-700">sem print</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}