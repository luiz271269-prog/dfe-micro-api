import { useQuery } from '@tanstack/react-query';
import { Landmark, PencilLine } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { MEIOS_RECEBIMENTO, meioDaDescricao } from '@/lib/meioRecebimento';

async function carregarVinculos(tituloId) {
  const vinculos = await base44.entities.VinculoExtrato.filter({ entidade_tipo: 'TituloCobranca', entidade_id: tituloId });
  if (!vinculos.length) return [];
  const bancos = await base44.entities.LancamentoBancario.filter({ id: { $in: vinculos.map(v => v.lancamento_bancario_id) } });
  return vinculos.map(v => ({ ...v, banco: bancos.find(b => b.id === v.lancamento_bancario_id) }));
}

// Histórico do título: distingue crédito vinculado ao extrato de registro manual sem conciliação.
export default function HistoricoRecebimentosTitulo({ titulo }) {
  const vinculos = useQuery({ queryKey: ['recebimentos-titulo', titulo.id, titulo.updated_date], queryFn: () => carregarVinculos(titulo.id) });
  const manuais = titulo.pagamentos_manuais || [];
  const linhas = [
    ...(vinculos.data || []).map(v => ({ id: v.id, extrato: true, data: v.banco?.data, valor: v.valor_alocado, meio: meioDaDescricao(v.banco?.descricao), conta: v.banco?.conta_bancaria, descricao: v.banco?.descricao || 'Crédito do extrato', nota: v.observacao })),
    ...manuais.map(p => ({ id: p.id, extrato: false, data: p.data, valor: p.valor, meio: p.forma, conta: p.conta_bancaria, descricao: p.descricao })),
  ].sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
  const outros = Math.round(((titulo.valor_pago || 0) - linhas.reduce((s, l) => s + (l.valor || 0), 0)) * 100) / 100;

  return (
    <section aria-labelledby="historico-recebimentos" className="space-y-2 border-t pt-4">
      <h3 id="historico-recebimentos" className="text-sm font-semibold">Histórico de recebimentos</h3>
      {vinculos.isLoading ? <p className="text-xs text-muted-foreground">Carregando histórico…</p>
        : vinculos.isError ? <p role="alert" className="text-xs text-destructive">{vinculos.error.message}</p>
        : !linhas.length && outros <= 0 ? <p className="text-xs text-muted-foreground">Nenhum recebimento registrado para este título.</p>
        : <ul className="divide-y rounded-lg border text-xs">
          {linhas.map(l => { const Icone = l.extrato ? Landmark : PencilLine; return (
            <li key={l.id} className="flex items-start gap-3 px-3 py-2">
              <Icone className={`mt-0.5 h-4 w-4 shrink-0 ${l.extrato ? 'text-success' : 'text-warning'}`} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${l.extrato ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}>{l.extrato ? 'Vinculado ao extrato' : 'Manual · sem conciliação'}</span>
                  <span className="text-muted-foreground">{formatDate(l.data)} · {MEIOS_RECEBIMENTO[l.meio] || 'Meio não identificado'}{l.conta ? ` · ${l.conta}` : ''}</span>
                </p>
                <p className="mt-0.5 truncate text-foreground">{l.descricao}</p>
                {l.nota && <p className="truncate text-muted-foreground">{l.nota}</p>}
              </div>
              <b className="shrink-0 tabular-nums">{formatCurrency(l.valor)}</b>
            </li>
          ); })}
          {outros > 0.009 && <li className="flex justify-between gap-3 px-3 py-2 text-muted-foreground"><span>Recebido por outros fluxos, sem detalhe neste histórico</span><b className="tabular-nums">{formatCurrency(outros)}</b></li>}
        </ul>}
    </section>
  );
}