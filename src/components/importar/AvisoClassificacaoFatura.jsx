import { useState } from 'react';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import CampoSelectFatura from '@/components/importar/CampoSelectFatura';

// Aviso fixo da revisão: quantos lançamentos ainda impedem salvar e preenchimento em lote do que falta.
export default function AvisoClassificacaoFatura({ pendentes, naoExigem, opcoes, onPreencher }) {
  const [origem, setOrigem] = useState('');
  const [tipo, setTipo] = useState('');
  if (!pendentes) return (
    <div role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm">
      <CheckCircle className="h-4 w-4 shrink-0 text-success" />
      <span><strong>Classificação completa.</strong> Todas as despesas selecionadas têm categoria, natureza, quem comprou e tipo de compra. Salvar não registra pagamento da fatura.</span>
    </div>
  );
  return (
    <div role="status" className="mb-3 rounded-xl border border-warning/50 bg-warning/10 px-4 py-3">
      <div className="flex items-start gap-2 text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <span>
          <strong>{pendentes} lançamento(s) precisam de classificação para salvar.</strong> Toda despesa exige categoria, natureza, quem comprou e tipo de compra; os campos que faltam estão marcados em cada linha.
          {naoExigem > 0 && <> {naoExigem} crédito(s) ou pagamento(s) não exigem classificação.</>}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium">Quem comprou<div className="mt-1 w-44"><CampoSelectFatura label="Quem comprou para os pendentes" value={origem} opcoes={opcoes.origem} onChange={setOrigem} /></div></label>
        <label className="text-xs font-medium">Tipo de compra<div className="mt-1 w-48"><CampoSelectFatura label="Tipo de compra para os pendentes" value={tipo} opcoes={opcoes.tipo} onChange={setTipo} /></div></label>
        <Button size="sm" variant="outline" disabled={!origem && !tipo} onClick={() => onPreencher({ origem_compra: origem, tipo_compra: tipo })}>Aplicar onde falta</Button>
        <span className="text-[11px] text-muted-foreground">Preenche só os campos vazios das despesas selecionadas.</span>
      </div>
    </div>
  );
}