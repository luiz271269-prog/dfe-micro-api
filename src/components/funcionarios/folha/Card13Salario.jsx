import { Gift } from 'lucide-react';
import { formatCurrency } from '../../../lib/formatters';

// Card do 13º salário: aparece em novembro (1ª parcela, até 30/11) e dezembro (2ª parcela, até 20/12).
export default function Card13Salario({ resumos, competencia }) {
  const mes = Number(competencia.split('-')[1]);
  if (mes !== 11 && mes !== 12) return null;
  const resumo = resumos.find(r => r.competencia === competencia);
  if (!resumo) return null;

  const itens13 = resumo.itens.filter(f => f.tipo === 'decimo_terceiro');
  const mensais = resumo.itens.filter(f => !f.tipo || f.tipo === 'mensal');
  const lancado = itens13.reduce((s, f) => s + (f.salario_liquido || 0), 0);
  const estimado = mensais.reduce((s, f) => s + (f.salario_bruto || 0), 0) / 2;
  const nomes = new Set(itens13.map(f => f.funcionario_nome)).size;
  const pagos = itens13.filter(f => f.status === 'pago').length;
  const parcela = mes === 11 ? '1ª parcela · vence 30/11' : '2ª parcela · vence 20/12';

  return (
    <div className="mt-2 rounded-lg border border-purple-300 bg-purple-50 px-3 py-2 flex flex-wrap items-center gap-x-6 gap-y-1">
      <div className="flex items-center gap-2">
        <Gift className="w-4 h-4 text-purple-700" />
        <div>
          <p className="text-xs font-bold text-purple-900">13º salário {competencia.slice(0, 4)}</p>
          <p className="text-[10px] text-purple-700">{parcela}</p>
        </div>
      </div>
      {itens13.length > 0 ? (
        <div className="text-xs text-purple-900">
          <span className="font-bold tabular-nums">{formatCurrency(lancado)}</span> lançado · {nomes} func. · {pagos}/{itens13.length} pagos
        </div>
      ) : (
        <div className="text-xs text-purple-900">
          Nenhum 13º lançado · estimativa da parcela: <span className="font-bold tabular-nums">{formatCurrency(estimado)}</span> (bruto)
        </div>
      )}
    </div>
  );
}