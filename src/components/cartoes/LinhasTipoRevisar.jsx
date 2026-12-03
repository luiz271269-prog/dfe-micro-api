import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { PREFIXO_REVISAR } from '@/lib/linhasFaturaExtraidas';

const TIPOS = { despesa: 'Despesa', credito: 'Crédito / estorno', pagamento: 'Pagamento' };

// Linhas importadas cujo tipo (despesa, crédito ou pagamento) a leitura não distinguiu.
export default function LinhasTipoRevisar({ onSaved }) {
  const [linhas, setLinhas] = useState([]);
  const [salvando, setSalvando] = useState(null);
  useEffect(() => {
    base44.entities.LancamentoCartao.filter({ tipo_linha: 'indefinido' }, { sort: 'data_lancamento', limit: 50 }).then((p) => setLinhas(p.items));
  }, []);
  if (!linhas.length) return null;

  async function definir(l, tipo_linha) {
    setSalvando(l.id);
    await base44.entities.LancamentoCartao.update(l.id, { tipo_linha, observacao: l.observacao?.startsWith(PREFIXO_REVISAR) ? '' : l.observacao });
    setLinhas((ls) => ls.filter((x) => x.id !== l.id));
    setSalvando(null);
    onSaved?.();
  }

  return (
    <div className="mb-5 rounded-xl border border-warning/40 bg-warning/5 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold"><AlertTriangle className="h-4 w-4 text-warning" /> {linhas.length} linha(s) de fatura com tipo a revisar</p>
      <p className="mb-3 text-xs text-muted-foreground">Ficam fora da DRE até a definição. Ao marcar como despesa, conclua a classificação na aba Revisão de classificação.</p>
      <div className="space-y-1.5">
        {linhas.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-3 py-2 text-xs">
            <span className="w-20 tabular-nums text-muted-foreground">{formatDate(l.data_lancamento)}</span>
            <span className="min-w-[180px] flex-1">{l.estabelecimento}{l.observacao && <span className="block text-[10px] text-muted-foreground">{l.observacao}</span>}</span>
            <span className="w-24 text-right font-semibold tabular-nums">{formatCurrency(l.valor)}</span>
            {salvando === l.id ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : (
              <select aria-label="Tipo da linha" defaultValue="" onChange={(e) => definir(l, e.target.value)} className="h-7 rounded border border-input bg-background px-1 text-xs">
                <option value="" disabled>Definir tipo…</option>
                {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}