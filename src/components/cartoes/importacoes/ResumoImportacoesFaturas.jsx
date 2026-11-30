// Contadores do topo: o que está aplicado e o que ficou fora da lista principal.
export default function ResumoImportacoesFaturas({ resumo }) {
  const itens = [
    { rotulo: 'Faturas no sistema', valor: resumo.faturas, tom: 'text-foreground' },
    { rotulo: 'Aplicadas com documento', valor: resumo.aplicadas, tom: 'text-green-700' },
    { rotulo: 'Sem documento vinculado', valor: resumo.semVinculo, tom: 'text-orange-600' },
    { rotulo: 'Lotes sem fatura', valor: resumo.lotesSemFatura, tom: 'text-slate-600' },
  ];
  return (
    <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {itens.map((i) => (
        <div key={i.rotulo} className="rounded-xl border bg-card px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{i.rotulo}</p>
          <p className={`text-lg font-extrabold tabular-nums leading-tight ${i.tom}`}>{i.valor}</p>
        </div>
      ))}
    </div>
  );
}