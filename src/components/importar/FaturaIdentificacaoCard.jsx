import { CheckCircle, AlertTriangle, CreditCard, CalendarDays, FileWarning, ArrowRight } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/button';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function periodo(mes) {
  if (!/^\d{4}-\d{2}$/.test(mes || '')) return '—';
  const [ano, m] = mes.split('-');
  return `${MESES[Number(m) - 1]}/${ano}`;
}

function diaCurto(data) {
  return /^\d{4}-\d{2}-\d{2}$/.test(data || '') ? `${data.slice(8, 10)}/${data.slice(5, 7)}` : '—';
}

function DuplicataLinha({ item }) {
  return (
    <li className="flex flex-wrap items-center gap-x-2 text-[11px]">
      <span className="font-semibold">{item.cartaoNome}</span>
      <span className="text-muted-foreground">{periodo(item.mes_referencia)} · venc. {diaCurto(item.data_vencimento)}</span>
      <span className="tabular-nums font-semibold">{formatCurrency(item.valor_total || 0)}</span>
    </li>
  );
}

export default function FaturaIdentificacaoCard({ analise, cartoes = [], cartaoId, onSelectCartao, onDescartar }) {
  if (!analise) return null;
  const { identidade = {}, casamento = {}, resumo, duplicidade = {}, mes, venc, dupsInternas = 0 } = analise;
  const selecionado = cartoes.find((c) => c.id === cartaoId);
  const candidatos = (casamento.candidatos || []).map((c) => c.cartao);
  const compativel = !candidatos.length || candidatos.some((c) => c.id === cartaoId);
  const nomeArquivo = [identidade.nome, identidade.titular].filter(Boolean).join(' · ');
  const mesmoCartao = duplicidade.mesmoCartao || [];
  const mesmoArquivo = duplicidade.mesmoArquivo || [];
  const outroCartao = duplicidade.outroCartao || [];

  return (
    <div className="mb-3 rounded-xl border bg-card p-3 space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
        <div className="rounded-lg border bg-muted/20 px-2 py-1.5">
          <p className="text-muted-foreground flex items-center gap-1"><CreditCard className="w-3 h-3" /> Cartão no arquivo</p>
          <p className="font-bold truncate" title={nomeArquivo}>{nomeArquivo || 'não impresso'}</p>
          <p className="text-[10px] text-muted-foreground">
            {[identidade.bandeira, identidade.final && `final ${identidade.final}`].filter(Boolean).join(' · ') || '—'}
          </p>
        </div>
        <div className={`rounded-lg border px-2 py-1.5 ${compativel ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
          <p className="text-muted-foreground">Cartão selecionado</p>
          <p className={`font-bold truncate ${compativel ? 'text-emerald-800' : 'text-red-800'}`}>{selecionado?.nome || 'nenhum'}</p>
          <p className={`text-[10px] ${compativel ? 'text-emerald-700' : 'text-red-700'}`}>{compativel ? 'confere com o arquivo' : 'não é o cartão do arquivo'}</p>
        </div>
        <div className="rounded-lg border bg-muted/20 px-2 py-1.5">
          <p className="text-muted-foreground flex items-center gap-1"><CalendarDays className="w-3 h-3" /> Período</p>
          <p className="font-bold">{periodo(mes)}</p>
          <p className="text-[10px] text-muted-foreground">vencimento {diaCurto(venc)}</p>
        </div>
        <div className="rounded-lg border bg-muted/20 px-2 py-1.5">
          <p className="text-muted-foreground">Total da fatura</p>
          <p className="font-bold tabular-nums">{formatCurrency(resumo?.total || 0)}</p>
          <p className="text-[10px] text-muted-foreground">{resumo?.quantidade || 0} linhas impressas</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
        <div className="rounded-lg border bg-white/60 px-2 py-1.5">
          <p className="text-muted-foreground">Despesas / encargos</p>
          <p className="font-bold tabular-nums">{formatCurrency(resumo?.despesas || 0)}</p>
        </div>
        <div className="rounded-lg border bg-white/60 px-2 py-1.5">
          <p className="text-muted-foreground">Créditos / estornos</p>
          <p className="font-bold tabular-nums">{formatCurrency(resumo?.creditos || 0)}</p>
        </div>
        <div className="rounded-lg border bg-white/60 px-2 py-1.5">
          <p className="text-muted-foreground">Pagamentos antecipados</p>
          <p className="font-bold tabular-nums text-purple-700">{formatCurrency(resumo?.pagamentos || 0)}</p>
          <p className="text-[10px] text-muted-foreground">fora da composição</p>
        </div>
        <div className={`rounded-lg border px-2 py-1.5 ${resumo?.ok ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
          <p className="text-muted-foreground">Soma conferida</p>
          <p className={`font-bold tabular-nums ${resumo?.ok ? 'text-emerald-800' : 'text-red-800'}`}>{formatCurrency(resumo?.somaConsiderada || 0)}</p>
          <p className={`text-[10px] ${resumo?.ok ? 'text-emerald-700' : 'text-red-700'}`}>
            {resumo?.ok ? 'bate com o total' : `diferença ${formatCurrency(resumo?.diferenca || 0)}`}
          </p>
        </div>
      </div>

      {!compativel && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px]">
          <p className="font-bold text-red-800 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> Este arquivo não é deste cartão
          </p>
          <p className="text-red-700 mt-0.5">
            O documento identifica {candidatos.map((c) => c.nome).join(' / ')}. Para salvar, escolha o cartão correto.
            Se o cadastro estiver incompleto, ajuste o nome/titular do cartão em Cartões e processe o arquivo de novo.
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {candidatos.map((c) => (
              <Button key={c.id} size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => onSelectCartao?.(c.id)}>
                Usar {c.nome} <ArrowRight className="w-3 h-3" />
              </Button>
            ))}
          </div>
        </div>
      )}

      {compativel && casamento.ambiguo && !selecionado && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px]">
          <p className="font-bold text-amber-800 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> O arquivo cita um titular que existe em mais de um cartão
          </p>
          <p className="text-amber-700 mt-0.5">Escolha o cartão desta fatura antes de salvar.</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {candidatos.map((c) => (
              <Button key={c.id} size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => onSelectCartao?.(c.id)}>{c.nome}</Button>
            ))}
          </div>
        </div>
      )}

      {!casamento.identificado && !selecionado && (
        <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
          <FileWarning className="w-3.5 h-3.5" /> O cabeçalho não traz o titular do cartão. Selecione o cartão no calendário acima — sem isso a fatura não é salva.
        </p>
      )}

      {(mesmoCartao.length > 0 || mesmoArquivo.length > 0 || outroCartao.length > 0) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px]">
          <p className="font-bold text-amber-800 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> Esta fatura já aparece na base
          </p>
          {mesmoArquivo.length > 0 && (
            <div className="mt-1">
              <p className="text-amber-700 font-semibold">Mesmo arquivo já importado:</p>
              <ul>{mesmoArquivo.map((f) => <DuplicataLinha key={f.id} item={f} />)}</ul>
            </div>
          )}
          {mesmoCartao.length > 0 && (
            <div className="mt-1">
              <p className="text-amber-700 font-semibold">Mesmo cartão e período:</p>
              <ul>{mesmoCartao.map((f) => <DuplicataLinha key={f.id} item={f} />)}</ul>
            </div>
          )}
          {outroCartao.length > 0 && (
            <div className="mt-1">
              <p className="text-amber-700 font-semibold">Mesmo valor e vencimento em outro cartão:</p>
              <ul>{outroCartao.map((f) => <DuplicataLinha key={f.id} item={f} />)}</ul>
            </div>
          )}
          <p className="text-amber-700 mt-1.5">
            Nada é duplicado ao salvar: o que já existe é ignorado. Se o cartão estiver errado, ajuste acima antes de continuar.
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => window.open('/cartoes', '_blank')}>Ver faturas existentes</Button>
            <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={onDescartar}>Descartar esta importação</Button>
          </div>
        </div>
      )}

      {resumo?.ok && !dupsInternas && mesmoCartao.length === 0 && mesmoArquivo.length === 0 && outroCartao.length === 0 && (
        <p className="text-[11px] text-emerald-700 flex items-center gap-1.5">
          <CheckCircle className="w-3.5 h-3.5" /> Leitura fiel, cartão conferido e sem fatura repetida.
        </p>
      )}
      {dupsInternas > 0 && (
        <p className="text-[11px] text-purple-700">🧹 {dupsInternas} linha(s) repetida(s) dentro do próprio arquivo foram removidas.</p>
      )}
    </div>
  );
}