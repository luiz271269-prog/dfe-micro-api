import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ParametrosRescisao from '@/components/funcionarios/rascunho/ParametrosRescisao';
import HistoricoRescisao from '@/components/funcionarios/rascunho/HistoricoRescisao';
import VerbasRascunhoRescisao from '@/components/funcionarios/rascunho/VerbasRascunhoRescisao';
import { calcularRascunho, REVISAO_RESCISAO } from '@/components/funcionarios/rascunho/rescisaoRascunho';
import { lerHistoricoRescisao } from '@/components/funcionarios/rascunho/historicoRascunhoRescisao';
import { dataValida } from '@/components/funcionarios/rascunho/rescisaoDatas';

const hoje = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
export default function RascunhoRescisaoForm({ rascunho, funcionarios, onClose, onSaved }) {
  const [id, setId] = useState(rascunho?.funcionario_id || '');
  const [p, setP] = useState(rascunho?.parametros || { dataDesligamento: hoje(), tipo: 'sem_justa_causa', avisoPrevio: 'indenizado' });
  const [ajustes, setAjustes] = useState(rascunho?.ajustes || {});
  const [conferido, setConferido] = useState(rascunho?.parametros?.revisaoCalculo === REVISAO_RESCISAO && !!rascunho.parametros.feriasConferidas);
  const [busy, setBusy] = useState(false), [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);
  const func = funcionarios.find(f => f.id === id);
  const h = useQuery({ queryKey: ['historico-rascunho-rescisao', id, p.dataAdmissao, p.dataDesligamento], enabled: !!func && dataValida(p.dataAdmissao) && dataValida(p.dataDesligamento) && p.dataAdmissao <= p.dataDesligamento, queryFn: () => lerHistoricoRescisao({ ...func, data_admissao: p.dataAdmissao }, p.dataDesligamento) });
  const calc = calcularRascunho(p, ajustes);
  const podeSalvar = calc?.liquido != null && !!id && conferido && !busy;
  const mudar = (k, v) => { setP(a => ({ ...a, [k]: v })); if (['dataAdmissao', 'dataDesligamento', 'feriasPendentesDias', 'feriasDobradasDias'].includes(k)) setConferido(false); };
  function selecionar(novoId) {
    const f = funcionarios.find(item => item.id === novoId);
    if (!f) return;
    setId(novoId); setAjustes({}); setConferido(false);
    setP(a => ({ dataDesligamento: a.dataDesligamento, tipo: a.tipo, avisoPrevio: a.avisoPrevio, dataAdmissao: f.data_admissao || '', salarioBase: f.salario_base ?? '', mediaVariaveis: 0, saldoFgts: 0, saldoBanco: 0 }));
  }
  async function atualizarHistorico() {
    setAtualizando(true);
    try {
      const { data, isError } = await h.refetch();
      if (!isError && data) setP(a => ({ ...a, mediaVariaveis: data.media ?? a.mediaVariaveis, saldoBanco: data.saldoBanco ?? a.saldoBanco }));
    } finally { setAtualizando(false); }
  }
  async function salvar(e) {
    e.preventDefault(); if (!podeSalvar) return;
    setBusy(true); setErro('');
    try {
      const payload = { funcionario_id: id, funcionario_nome: func?.nome || rascunho?.funcionario_nome, data_desligamento: p.dataDesligamento, parametros: { ...p, salarioBase: Number(p.salarioBase), revisaoCalculo: REVISAO_RESCISAO, feriasConferidas: true }, ajustes, verbas: calc.verbas, total_liquido: calc.liquido };
      if (rascunho?.id) await base44.entities.RascunhoRescisao.update(rascunho.id, payload); else await base44.entities.RascunhoRescisao.create(payload);
      await onSaved(); onClose();
    } catch { setErro('Não foi possível concluir o salvamento do rascunho.'); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={v => { if (!v && !busy) onClose(); }}><DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
    <DialogHeader><DialogTitle>{rascunho ? 'Revisar pré-cálculo' : 'Novo pré-cálculo de rescisão'}</DialogTitle><DialogDescription>O salário informado vale só para este rascunho. Não altera o cadastro, não gera folha e não movimenta o caixa.</DialogDescription></DialogHeader>
    <form onSubmit={salvar}><fieldset disabled={busy || atualizando} className="space-y-4">
      {rascunho ? <p className="text-sm font-semibold">{rascunho.funcionario_nome}</p> : <label className="block text-sm">Funcionário<select required className="mt-1 block h-9 w-full rounded-md border bg-background px-2" value={id} onChange={e => selecionar(e.target.value)}><option value="" disabled>Selecione…</option>{funcionarios.map(f => <option key={f.id} value={f.id}>{f.nome} · {f.empresa}</option>)}</select></label>}
      {id && <><section className="space-y-2"><h3 className="font-semibold">Parâmetros do rascunho</h3><ParametrosRescisao value={p} onChange={mudar} /></section>
        <HistoricoRescisao historico={h.data} saldoConferido={conferido} avisoSemProjecao={p.avisoPrevio === 'indenizado' && ['sem_justa_causa', 'acordo'].includes(p.tipo) && !p.dataProjetada} />
        {h.isError && <p role="alert" className="text-sm text-destructive">Não foi possível consultar o histórico. Confira os dados manualmente ou atualize a consulta.</p>}
        {func && dataValida(p.dataAdmissao) && dataValida(p.dataDesligamento) && p.dataAdmissao <= p.dataDesligamento && <Button type="button" variant="outline" onClick={atualizarHistorico}>Atualizar médias e horas pelo histórico</Button>}
        {!calc && <p className="text-sm text-destructive">Confira as datas, o salário, os dias de saldo e férias e o limite da projeção do aviso.</p>}
        <VerbasRascunhoRescisao calc={calc} ajustes={ajustes} onChange={(k, valor) => { if (k === 'feriasVencidas') setConferido(false); setAjustes(a => { const b = { ...a }; if (valor === '') delete b[k]; else b[k] = valor; return b; }); }} />
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={conferido} onChange={e => setConferido(e.target.checked)} />Conferi o saldo de férias ou o valor ajustado com os registros e comprovantes disponíveis.</label>
        <label className="block text-sm">Observações<Input className="mt-1" maxLength={1000} value={p.observacoes || ''} onChange={e => mudar('observacoes', e.target.value)} /></label>
      </>}
      {(busy || h.isFetching) && <p role="status" className="text-sm text-muted-foreground">{busy ? 'Salvando…' : 'Consultando histórico…'}</p>}{erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={!podeSalvar}>Salvar como rascunho</Button></div>
    </fieldset></form>
  </DialogContent></Dialog>;
}