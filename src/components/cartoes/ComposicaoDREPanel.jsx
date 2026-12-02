import { Link } from 'react-router-dom';
import { Scale } from 'lucide-react';
import TabelaDemonstrativo from '@/components/dre/TabelaDemonstrativo';
import { linhaDRECartao, LINHAS_DRE_CARTAO } from '@/lib/linhasDRECartao';

const round = (n) => Math.round(n * 100) / 100;

export default function ComposicaoDREPanel({ mes, isAnnual, lancamentos, filtroDRE, onLinha }) {
  const soma = {};
  for (const l of lancamentos) { const k = linhaDRECartao(l); soma[k] = (soma[k] || 0) + (l.valor || 0); }
  const valores = Object.fromEntries(LINHAS_DRE_CARTAO.map((l) => [l.key, round(soma[l.key] || 0)]));
  valores.total_despesas_operacionais = round(LINHAS_DRE_CARTAO.filter((l) => l.kind === 'detalhe').reduce((s, l) => s + valores[l.key], 0));
  valores.total = round(valores.das + valores.cmv + valores.total_despesas_operacionais);
  const pct = (l) => l.deduz && l.kind !== 'total' && valores.total > 0 && valores[l.key] > 0
    ? <small className="block text-[10px] text-muted-foreground">{(valores[l.key] / valores.total * 100).toFixed(1)}%</small> : null;
  const colunas = [{ nome: 'Cartões', valor: (l) => valores[l.key], extra: pct }];

  return (
    <aside className="min-w-0 overflow-hidden rounded-xl border bg-card">
      <header className="border-b bg-muted/40 p-3">
        <h3 className="flex items-center gap-2 text-sm font-bold"><Scale size={16} />Cartões × DRE</h3>
        <p className="text-xs text-muted-foreground">{isAnnual ? `Ano civil de ${mes.slice(0, 4)}` : mes} · {lancamentos.length} lançamentos</p>
      </header>
      <TabelaDemonstrativo legenda="Composição dos cartões pelas linhas da DRE" linhas={LINHAS_DRE_CARTAO} colunas={colunas}
        selecionada={filtroDRE} acao={(l) => ['item', 'detalhe'].includes(l.kind) ? () => onLinha(l.key) : null} />
      <footer className="border-t p-3 text-xs text-muted-foreground">
        Usa somente os lançamentos das faturas filtradas, pelo mês de vencimento, e o tipo de compra de cada lançamento. Pagamentos, créditos e estornos ficam fora. Não inclui receitas nem movimentos bancários.{' '}
        <Link className="font-semibold text-primary" to={`/dre-operacional?mes=${mes}&modo=${isAnnual ? 'ano_civil' : 'mensal'}`}>Abrir DRE deste período</Link>
      </footer>
    </aside>
  );
}