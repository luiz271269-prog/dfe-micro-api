import { useState } from 'react';
import { AlertTriangle, Copy, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { bandeiraCartao } from '@/lib/bandeirasCartao';
import AcoesLoteImportacao from '@/components/importar/AcoesLoteImportacao';
import { SITUACAO_FATURA, SITUACAO_LOTE } from '@/components/cartoes/importacoes/rotulosImportacao';

const STATUS_LOTE = { completed: 'Concluído', failed: 'Falhou', processing: 'Processando', anexado: 'Arquivo guardado' };
const LIMITE = 8;

function Titulo({ icone: Icone, titulo, quantidade, descricao }) {
  return (
    <div className="mb-2">
      <div className="flex flex-wrap items-center gap-2">
        <Icone className="w-3.5 h-3.5 text-warning" />
        <h3 className="text-xs font-bold text-foreground">{titulo}</h3>
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">{quantidade}</span>
      </div>
      {descricao && <p className="text-[11px] text-muted-foreground mt-0.5">{descricao}</p>}
    </div>
  );
}

function CelulaSituacao({ situacao, detalhe }) {
  return (
    <td className="p-2.5 align-top">
      <p className="font-semibold text-foreground">{situacao.titulo}</p>
      <p className="text-[11px] text-muted-foreground leading-snug">{detalhe || situacao.porque}</p>
    </td>
  );
}

export default function AuditoriaImportacoesFaturas({ pendencias, onAbrir, onReler, onReverter, onResultado, busy }) {
  const [verTodasFaturas, setVerTodasFaturas] = useState(false);
  const [verTodosLotes, setVerTodosLotes] = useState(false);

  const faturasComProblema = [
    ...pendencias.faturasSemVinculo.map((i) => ({ ...i, situacao: SITUACAO_FATURA.sem_vinculo })),
    ...pendencias.faturasLoteSemArquivo.map((i) => ({ ...i, situacao: SITUACAO_FATURA.lote_sem_arquivo })),
    ...pendencias.faturasSemCartao.map((i) => ({ ...i, situacao: SITUACAO_FATURA.sem_cartao })),
  ];
  const faturasVisiveis = verTodasFaturas ? faturasComProblema : faturasComProblema.slice(0, LIMITE);
  const lotesVisiveis = verTodosLotes ? pendencias.lotesSemFatura : pendencias.lotesSemFatura.slice(0, LIMITE);
  const vazio = !faturasComProblema.length && !pendencias.lotesSemFatura.length && !pendencias.arquivosRepetidos.length && !pendencias.faturasDuplicadas.length;

  return (
    <section className="mt-8 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-bold">Auditoria das importações</h2>
      </div>
      <p className="mt-1 mb-4 text-xs text-muted-foreground">
        Somente leitura: nada é alterado automaticamente. Cada ocorrência mostra o que está aplicado, a evidência encontrada, a provável causa e como deveria ficar.
      </p>

      {vazio && <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">Nenhuma pendência: todas as faturas estão aplicadas e vinculadas ao seu documento.</p>}

      {faturasComProblema.length > 0 && (
        <div className="mb-6">
          <Titulo
            icone={AlertTriangle}
            titulo="Faturas sem documento vinculado"
            quantidade={faturasComProblema.length}
            descricao="Existem no sistema, mas não guardam o arquivo de origem — por isso o card do cartão não mostra o print." />
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60">
                <tr>{['Cartão', 'Fatura', 'Total', 'Situação observada', 'Como deveria'].map((c) => (
                  <th key={c} className="p-2.5 text-left font-semibold">{c}</th>
                ))}</tr>
              </thead>
              <tbody>
                {faturasVisiveis.map(({ fatura, cartao, situacao, lancamentos }) => {
                  const b = bandeiraCartao(cartao?.bandeira);
                  return (
                    <tr key={fatura.id} className={`border-t border-l-4 ${b.borda}`}>
                      <td className="p-2.5 align-top">
                        <span className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full shrink-0 ${b.dot}`} />
                          <span className="font-semibold">{cartao?.nome || 'Sem cartão'}</span>
                        </span>
                        <span className={`text-[10px] font-semibold ${b.text}`}>{cartao?.bandeira || '—'}</span>
                      </td>
                      <td className="p-2.5 align-top whitespace-nowrap">
                        <p className="font-semibold">{fatura.mes_referencia}</p>
                        <p className="text-[11px] text-muted-foreground">Venc. {formatDate(fatura.data_vencimento)}</p>
                      </td>
                      <td className="p-2.5 align-top text-right tabular-nums whitespace-nowrap">
                        <p className="font-bold">{formatCurrency(fatura.valor_total)}</p>
                        <p className="text-[11px] text-muted-foreground">{lancamentos} lanç.</p>
                      </td>
                      <CelulaSituacao situacao={situacao} />
                      <td className="p-2.5 align-top text-[11px] text-muted-foreground max-w-[260px]">{situacao.deveria}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {faturasComProblema.length > LIMITE && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setVerTodasFaturas(!verTodasFaturas)}>
              {verTodasFaturas ? 'Mostrar menos' : `Ver todas (${faturasComProblema.length})`}
            </Button>
          )}
        </div>
      )}

      {pendencias.lotesSemFatura.length > 0 && (
        <div className="mb-6">
          <Titulo
            icone={AlertTriangle}
            titulo="Importações sem fatura aplicada"
            quantidade={pendencias.lotesSemFatura.length}
            descricao="Lotes que não são a origem de nenhuma fatura: releituras, tentativas travadas e arquivos guardados." />
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-xs">
              <thead className="bg-muted/60">
                <tr>{['Arquivo', 'Status', 'Situação observada', 'Como deveria', 'Ações'].map((c) => (
                  <th key={c} className="p-2.5 text-left font-semibold">{c}</th>
                ))}</tr>
              </thead>
              <tbody>
                {lotesVisiveis.map(({ batch, motivo }) => {
                  const situacao = SITUACAO_LOTE[motivo];
                  return (
                    <tr key={batch.id} className="border-t">
                      <td className="p-2.5 align-top">
                        <p className="font-semibold max-w-[180px] truncate" title={batch.file_name}>{batch.file_name || 'Arquivo sem nome'}</p>
                        <p className="text-[11px] text-muted-foreground">{new Date(batch.created_date).toLocaleString('pt-BR')}</p>
                      </td>
                      <td className="p-2.5 align-top whitespace-nowrap">
                        <p className="font-semibold">{STATUS_LOTE[batch.status] || batch.status}</p>
                        <p className="text-[11px] text-muted-foreground">{batch.success_count ?? 0} salvos</p>
                      </td>
                      <CelulaSituacao situacao={situacao} />
                      <td className="p-2.5 align-top text-[11px] text-muted-foreground max-w-[260px]">{situacao.deveria}</td>
                      <td className="p-2.5 align-top">
                        <AcoesLoteImportacao batch={batch} onReler={onReler} onReverter={onReverter} onResultado={onResultado} busy={busy} compacto />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pendencias.lotesSemFatura.length > LIMITE && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setVerTodosLotes(!verTodosLotes)}>
              {verTodosLotes ? 'Mostrar menos' : `Ver todas (${pendencias.lotesSemFatura.length})`}
            </Button>
          )}
        </div>
      )}

      {pendencias.arquivosRepetidos.length > 0 && (
        <div className="mb-6">
          <Titulo
            icone={Copy}
            titulo="Mesmo arquivo importado mais de uma vez"
            quantidade={pendencias.arquivosRepetidos.length}
            descricao="O arquivo é idêntico (mesmo hash). A releitura não deve gerar fatura nova; o lote aplicado é o que está vinculado." />
          <ul className="space-y-1.5">
            {pendencias.arquivosRepetidos.map(({ nome, lotes }) => (
              <li key={nome + lotes[0].id} className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 px-2.5 py-1.5 text-[11px]">
                <span className="font-semibold">{nome}</span>
                <span className="text-muted-foreground">{lotes.length}× importado</span>
                <span className="text-muted-foreground">
                  {lotes.map((l) => `${new Date(l.created_date).toLocaleDateString('pt-BR')} (${l.success_count ?? 0} salvos)`).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pendencias.faturasDuplicadas.length > 0 && (
        <div>
          <Titulo
            icone={ShieldAlert}
            titulo="Possíveis faturas duplicadas"
            quantidade={pendencias.faturasDuplicadas.length}
            descricao="Mesma competência repetida no mesmo cartão, ou a mesma fatura em cartões diferentes." />
          <ul className="space-y-1.5">
            {pendencias.faturasDuplicadas.map(({ chave, faturas }) => (
              <li key={chave} className="rounded-lg border bg-muted/20 px-2.5 py-1.5 text-[11px]">
                <span className="font-semibold">{chave}</span>
                <span className="text-muted-foreground"> · {faturas.map((f) => `${formatDate(f.data_vencimento)} ${formatCurrency(f.valor_total)}`).join(' | ')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}