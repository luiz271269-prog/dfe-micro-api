import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/formatters';
import ParametrosRescisao from '@/components/funcionarios/rascunho/ParametrosRescisao';
import { CAMPOS_VERBAS, calcularRascunho, sugerirParametros } from '@/components/funcionarios/rascunho/rescisaoRascunho';

const hoje = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const historico = async func => {
  const pessoa = { $or: [{ funcionario_id: func.id }, { $and: [{ funcionario_nome: func.nome }, { $or: [{ funcionario_id: { $exists: false } }, { funcionario_id: '' }, { funcionario_id: null }] }] }] };
  const ler = async (entidade, ordem) => {
    const itens = []; let cursor;
    do { const p = await base44.entities[entidade].filter(pessoa, { sort: ordem, limit: 100, cursor }); itens.push(...p.items); cursor = p.has_more ? p.next_cursor : null; } while (cursor);
    return itens;
  };
  const [ferias, folhas, banco] = await Promise.all([ler('FeriasFuncionario','-data_inicio_gozo'), ler('FolhaPagamento','-competencia'), ler('BancoHoras','-data')]);
  return { ferias, folhas, banco };
};

export default function RascunhoRescisaoForm({ rascunho, funcionarios, onClose, onSaved }) {
  const [id,setId] = useState(rascunho?.funcionario_id || '');
  const [p,setP] = useState(rascunho?.parametros || { dataDesligamento: hoje(), tipo: 'sem_justa_causa', avisoPrevio: 'indenizado', saldoFgts: 0, observacoes: '' });
  const [ajustes,setAjustes] = useState(rascunho?.ajustes || {});
  const [busy,setBusy] = useState(false), [erro,setErro] = useState('');
  const calc = calcularRascunho(p, ajustes);
  const mudar = (k,v) => setP(a => ({ ...a, [k]: v }));
  async function carregar(idNovo, revisar = false) {
    const func = funcionarios.find(f => f.id === idNovo);
    if (!func) return;
    setBusy(true); setErro('');
    try {
      const dados = await historico(func);
      const base = sugerirParametros(func, p.dataDesligamento, dados, revisar ? p.dataAdmissao : func.data_admissao);
      setId(idNovo);
      setP(a => ({ ...a, ...(revisar ? { mediaVariaveis:base.mediaVariaveis, feriasPendentesDias:base.feriasPendentesDias, feriasDobradasDias:base.feriasDobradasDias, saldoBanco:base.saldoBanco } : base) }));
      if (!revisar) setAjustes({});
    } catch { setErro('Não foi possível consultar o histórico do funcionário.'); } finally { setBusy(false); }
  }
  async function salvar(e) {
    e.preventDefault(); if (!calc || busy || !id) return;
    setBusy(true); setErro('');
    try {
      const payload = { funcionario_id:id, funcionario_nome:funcionarios.find(f => f.id === id)?.nome || rascunho?.funcionario_nome, data_desligamento:p.dataDesligamento, parametros:p, ajustes, verbas:calc.verbas, total_liquido:calc.liquido };
      if (rascunho?.id) await base44.entities.RascunhoRescisao.update(rascunho.id,payload); else await base44.entities.RascunhoRescisao.create(payload);
      await onSaved(); onClose();
    } catch { setErro('Não foi possível concluir o salvamento do rascunho.'); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={v => { if (!v && !busy) onClose(); }}><DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
    <DialogHeader><DialogTitle>{rascunho ? 'Revisar pré-cálculo' : 'Novo pré-cálculo de rescisão'}</DialogTitle><DialogDescription>O rascunho não desliga o funcionário, não gera folha de rescisão e não movimenta o caixa.</DialogDescription></DialogHeader>
    <form onSubmit={salvar}><fieldset disabled={busy} className="space-y-4">
      {rascunho ? <p className="text-sm font-semibold">{rascunho.funcionario_nome}</p> : <label className="block text-sm">Funcionário<select required className="mt-1 block h-9 w-full rounded-md border bg-background px-2" value={id} onChange={e => carregar(e.target.value)}><option value="" disabled>Selecione…</option>{funcionarios.map(f => <option key={f.id} value={f.id}>{f.nome} · {f.empresa}</option>)}</select></label>}
      {id && <><ParametrosRescisao value={p} onChange={mudar} />
        {funcionarios.some(f => f.id === id) && <Button type="button" variant="outline" onClick={() => carregar(id,true)}>Atualizar médias, férias e horas pelo histórico</Button>}
        {!calc && <p className="text-sm text-destructive">Confira o salário, a ordem das datas e os dias de férias em dobro.</p>}
        {calc && <><p className="text-sm text-muted-foreground">As verbas sugeridas são recalculadas ao editar os parâmetros; ajustes manuais são preservados. Limpe um ajuste para voltar à sugestão.</p>
          <div className="grid gap-3 sm:grid-cols-3">{CAMPOS_VERBAS.map(([k,label]) => <label key={k} className="text-sm">{label}<Input className="mt-1" type="number" step="0.01" min="0" placeholder={String(calc.sugeridas[k])} value={ajustes[k] ?? ''} onChange={e => setAjustes(a => { const b = {...a}; if (e.target.value === '') delete b[k]; else b[k] = e.target.value; return b; })} /><span className="text-xs text-muted-foreground">Sugerido: {formatCurrency(calc.sugeridas[k])}</span></label>)}</div>
          <p className="rounded-lg bg-muted p-3 text-sm">Bruto: {formatCurrency(calc.bruto)} · Descontos: {formatCurrency(calc.descontos)} · <strong>Líquido estimado: {formatCurrency(calc.liquido)}</strong></p></>}
        <label className="block text-sm">Observações<Input className="mt-1" maxLength={1000} value={p.observacoes || ''} onChange={e => mudar('observacoes',e.target.value)} /></label>
      </>}
      {busy && <p role="status" className="text-sm text-muted-foreground">Processando…</p>}{erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={!calc || !id || busy}>Salvar como rascunho</Button></div>
    </fieldset></form>
  </DialogContent></Dialog>;
}