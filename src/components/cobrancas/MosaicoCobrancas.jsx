import { Search } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import '@/components/cobrancas/mosaicoCobrancas.css';

// Resumo e filtro em um só lugar: cada opção mostra valor e quantidade e filtra a tabela ao clicar.
export default function MosaicoCobrancas({ opcoes, ativo, onSelecionar, busca, onBuscar }) {
  return (
    <section aria-label="Resumo e filtros de cobranças" className="mosaico-cob">
      <div className="mosaico-cob-grade">
        {opcoes.map((o) => (
          <button key={o.key} type="button" aria-pressed={ativo === o.key} onClick={() => onSelecionar(o.key)} className="mosaico-cob-opcao">
            <span className="mosaico-cob-nome">{o.label}</span>
            <span className="mosaico-cob-valor">{formatCurrency(o.valor)}</span>
            <span className="mosaico-cob-sub">{o.sub}</span>
            <span className="mosaico-cob-bolha">{o.quantidade}</span>
          </button>
        ))}
      </div>
      <label className="mosaico-cob-busca">
        <Search aria-hidden="true" />
        <input type="search" aria-label="Buscar cliente ou número" placeholder="Buscar cliente ou nº..." value={busca} onChange={(e) => onBuscar(e.target.value)} />
      </label>
    </section>
  );
}