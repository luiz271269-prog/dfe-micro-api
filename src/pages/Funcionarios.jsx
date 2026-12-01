import { useState, useEffect, useMemo } from 'react';
import PeriodoPagamentoFolha from '@/components/funcionarios/folha/PeriodoPagamentoFolha';
import VinculoJornadaFields from '@/components/funcionarios/VinculoJornadaFields';
import VinculoJornadaSection from '@/components/funcionarios/VinculoJornadaSection';
import ExcluirFuncionarioDuplicadoButton from '@/components/funcionarios/ExcluirFuncionarioDuplicadoButton';
import { gerenciarFuncionario } from '@/functions/gerenciarFuncionario';
import { dadosJornadaSalvos } from '@/lib/jornadaTrabalho';
import { base44 } from '@/api/base44Client';
import { Plus, Users, Download, Calendar, Briefcase, Clock, Sparkles, CheckCircle2, CalendarPlus, Palmtree, Wallet, UserMinus, ScanSearch } from 'lucide-react';
import TabsNexus from '../components/funcionarios/TabsNexus';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import PageHeader from '../components/shared/PageHeader';
import BotaoImportar from '@/components/importar/BotaoImportar';
import FeriasSection from '../components/funcionarios/FeriasSection';
import ControleFerias from '../components/funcionarios/ControleFerias';
import BancoHorasTab from '../components/funcionarios/BancoHorasTab';
import RescisoesTab from '../components/funcionarios/RescisoesTab';
import NavegacaoTemporalFolha from '../components/funcionarios/folha/NavegacaoTemporalFolha';
import KPIsFolha from '../components/funcionarios/folha/KPIsFolha';
import EvolucaoFolha from '../components/funcionarios/folha/EvolucaoFolha';
import FolhaPorDepartamento from '../components/funcionarios/folha/FolhaPorDepartamento';
import { mesesAnteriores, resumoCompetencia } from '../lib/folhaDashboardEngine';
import FolhaEventosDialog from '../components/funcionarios/FolhaEventosDialog';
import FolhaEventosPanel from '../components/funcionarios/FolhaEventosPanel';
import { calcularTotaisFolha } from '../lib/folhaEventos';
import BaixaFolhaPopover from '../components/funcionarios/BaixaFolhaPopover';
import BaixasSelecao from '@/components/baixas/BaixasSelecao';
import { formatCurrency, formatDate } from '../lib/formatters';
import { getCurrentMonth } from '../lib/currentMonth';
import MensagemLink from '../components/shared/MensagemLink';
import BaixaManualButton from '@/components/shared/BaixaManualButton';
import { calcularINSS, calcularFGTS } from '../lib/encargosEngine';
import { gerarFolhasPendentes } from '@/functions/gerarFolhasPendentes';
import ConfirmarSalariosFolha from '@/components/funcionarios/folha/ConfirmarSalariosFolha';
import { consolidarFolhasPorFuncionario } from '../lib/folhaIdentidade';
import { criarFolha, erroFolha } from '@/components/funcionarios/folha/folhaOperacoes';
import { gerenciarFolha } from '@/functions/gerenciarFolha';
import FuncionarioSemFolha from '@/components/funcionarios/folha/FuncionarioSemFolha';
import DuplicatasFolhaButton from '@/components/funcionarios/folha/DuplicatasFolhaButton';
import AlterarCompetenciaFolha from '@/components/funcionarios/folha/AlterarCompetenciaFolha';
import FolhaPosRescisaoAviso from '@/components/funcionarios/folha/FolhaPosRescisaoAviso';
import ConferenciaFolha from '@/components/funcionarios/conferencia/ConferenciaFolha';

const SETORES = ['vendas', 'assistencia', 'financeiro', 'compras', 'administrativo', 'telemarketing'];
const EMPRESAS = ['NeuralTec', 'Liesch'];
const TIPOS_CONTRATO = ['CLT', 'PJ', 'estagiario', 'temporario'];

const SETOR_CONFIG = {
  administrativo: { label: 'Administrativo', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  vendas:         { label: 'Vendas',          color: 'bg-green-100 text-green-700 border-green-200' },
  assistencia:    { label: 'Assistência',     color: 'bg-orange-100 text-orange-700 border-orange-200' },
  financeiro:     { label: 'Financeiro',      color: 'bg-purple-100 text-purple-700 border-purple-200' },
  compras:        { label: 'Compras',         color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  telemarketing:  { label: 'Telemarketing',   color: 'bg-pink-100 text-pink-700 border-pink-200' },
};

const STATUS_CONFIG = {
  ativo:     { label: 'Ativo',     color: 'bg-green-100 text-green-700' },
  ferias:    { label: 'Férias',    color: 'bg-blue-100 text-blue-700' },
  afastado:  { label: 'Afastado', color: 'bg-yellow-100 text-yellow-700' },
  desligado: { label: 'Desligado',color: 'bg-red-100 text-red-700' },
};

const FOLHA_STATUS = {
  pago:        { label: 'Pago',        color: 'bg-green-100 text-green-700' },
  pendente:    { label: 'Pendente',    color: 'bg-orange-100 text-orange-700' },
  adiantamento:{ label: 'Adiantamento',color: 'bg-blue-100 text-blue-700' },
};

function tempoEmpresa(dataAdmissao) {
  if (!dataAdmissao) return '—';
  const inicio = new Date(dataAdmissao);
  const hoje = new Date();
  const meses = (hoje.getFullYear() - inicio.getFullYear()) * 12 + (hoje.getMonth() - inicio.getMonth());
  if (meses < 12) return `${meses}m`;
  const anos = Math.floor(meses / 12);
  const m = meses % 12;
  return m > 0 ? `${anos}a ${m}m` : `${anos} ano${anos > 1 ? 's' : ''}`;
}

function FuncRow({ func, folhas, onClick }) {
  const status = STATUS_CONFIG[func.status] || { label: func.status, color: 'bg-slate-100 text-slate-700' };
  const historico = folhas.filter(f => f.funcionario_nome === func.nome);
  return (
    <tr
      onClick={() => onClick(func)}
      className="border-b hover:bg-muted/20 transition-colors cursor-pointer"
    >
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-xs shrink-0">
            {func.nome?.split(' ').map(n => n[0]).slice(0,2).join('')}
          </div>
          <div>
            <p className="font-semibold text-sm text-foreground">{func.nome}</p>
            <p className="text-xs text-muted-foreground">{func.cargo}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-xs text-muted-foreground">{func.empresa}</td>
      <td className="px-3 py-3 text-xs text-muted-foreground">{func.tipo_contrato}</td>
      <td className="px-3 py-3 text-sm font-semibold tabular-nums">{formatCurrency(func.salario_base)}</td>
      <td className="px-3 py-3 text-xs text-muted-foreground">{tempoEmpresa(func.data_admissao)}</td>
      <td className="px-3 py-3 text-xs text-muted-foreground">{historico.length > 0 ? `${historico.length} folha(s)` : '—'}</td>
      <td className="px-3 py-3">
        <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${status.color}`}>{status.label}</span>
      </td>
      <td className="px-3 py-3"><MensagemLink phone={func.telefone} compact onVincular={(tel) => base44.entities.Funcionario.update(func.id, { telefone: tel })} /></td>
    </tr>
  );
}

function FuncModal({ func, folhas, onClose, onSaved, onDeleted }) {
  if (!func) return null;
  const historico = folhas.filter(f => f.funcionario_nome === func.nome).sort((a,b) => b.competencia.localeCompare(a.competencia));
  const setor = SETOR_CONFIG[func.setor] || { label: func.setor, color: 'bg-slate-100 text-slate-700 border-slate-200' };
  return (
    <Dialog open={!!func} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
              {func.nome?.split(' ').map(n => n[0]).slice(0,2).join('')}
            </div>
            {func.nome}
            <MensagemLink phone={func.telefone} className="ml-auto" onVincular={(tel) => base44.entities.Funcionario.update(func.id, { telefone: tel })} />
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 text-sm mb-4">
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">Cargo</p>
            <p className="font-semibold">{func.cargo}</p>
          </div>
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">Setor</p>
            <span className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${setor.color}`}>{setor.label}</span>
          </div>
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">Empresa</p>
            <p className="font-semibold">{func.empresa}</p>
          </div>
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">Contrato</p>
            <p className="font-semibold">{func.tipo_contrato}</p>
          </div>
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">Admissão</p>
            <p className="font-semibold">{formatDate(func.data_admissao)}</p>
          </div>
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">Tempo de Empresa</p>
            <p className="font-semibold">{tempoEmpresa(func.data_admissao)}</p>
          </div>
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">Salário Base</p>
            <p className="text-lg font-bold text-primary">{formatCurrency(func.salario_base)}</p>
          </div>
          <div className="bg-muted/40 rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-0.5">CPF</p>
            <p className="font-semibold font-mono text-xs">{func.cpf || '—'}</p>
          </div>
        </div>
        <div className="flex justify-end mb-3"><ExcluirFuncionarioDuplicadoButton func={func} onDeleted={onDeleted} /></div>
        <VinculoJornadaSection key={func.id} func={func} onSaved={onSaved} />
        {func.observacoes && <p className="text-xs text-muted-foreground italic mb-4 bg-yellow-50 border border-yellow-200 rounded p-2">{func.observacoes}</p>}
        <FeriasSection func={func} />
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Histórico de Folhas</p>
        {historico.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhuma folha registrada</p>
        ) : (
          <div className="space-y-2">
            {historico.map(f => {
              const descontos = (f.desconto_inss||0)+(f.desconto_irrf||0)+(f.desconto_vt||0)+(f.desconto_vr||0)+(f.outros_descontos||0);
              const sc = FOLHA_STATUS[f.status] || FOLHA_STATUS.pendente;
              return (
                <div key={f.id} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2 text-sm">
                  <span className="font-mono text-xs text-muted-foreground w-16">{f.competencia}</span>
                  <span className="text-xs">Bruto: <b>{formatCurrency(f.salario_bruto)}</b></span>
                  {f.comissao > 0 && <span className="text-xs text-blue-600">+{formatCurrency(f.comissao)}</span>}
                  <span className="text-xs text-red-500">-{formatCurrency(descontos)}</span>
                  <span className="font-bold text-green-700 text-xs">{formatCurrency(f.salario_liquido)}</span>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${sc.color}`}>{sc.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function Funcionarios() {
  const [activeTab, setActiveTab] = useState('conferencia');
  const [funcionarios, setFuncionarios] = useState([]);
  const [folhas, setFolhas] = useState([]);
  const [vinculosFolha, setVinculosFolha] = useState({}); // { folhaId: somaAlocada }
  const [loading, setLoading] = useState(true);
  const [showFuncForm, setShowFuncForm] = useState(false);
  const [showFolhaForm, setShowFolhaForm] = useState(false);
  const [selectedFunc, setSelectedFunc] = useState(null);
  const [folhaEventos, setFolhaEventos] = useState(null); // folha aberta no painel de eventos
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = e => setIsDesktop(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  const [competencia, setCompetencia] = useState(getCurrentMonth());
  const [funcForm, setFuncForm] = useState({
    nome: '', cpf: '', telefone: '', cargo: '', setor: '', data_admissao: '', data_fichamento: '', jornada_trabalho: [], jornada_referencia_diaria: 8, jornada_referencia_semanal: 44, status: 'ativo', salario_base: '', tipo_contrato: 'CLT', empresa: 'NeuralTec'
  });
  const [salvandoFuncionario, setSalvandoFuncionario] = useState(false), [erroFuncionario, setErroFuncionario] = useState('');
  const [folhaForm, setFolhaForm] = useState({
    funcionario_nome: '', competencia: '', tipo: 'mensal', salario_bruto: '', desconto_inss: '0', desconto_irrf: '0',
    desconto_vt: '0', desconto_vr: '0', outros_descontos: '0', horas_extras: '0', comissao: '0',
    data_pagamento: '', status: 'pendente', fgts_valor: '0', empresa: 'NeuralTec'
  });
  const [gerando, setGerando] = useState(false);
  const [confirmacaoFolha, setConfirmacaoFolha] = useState(null);
  const [salvandoFolha, setSalvandoFolha] = useState(false);
  const [erroFormularioFolha, setErroFormularioFolha] = useState('');
  const [semFolha, setSemFolha] = useState([]);
  const [cursorSemFolha, setCursorSemFolha] = useState(null);
  const [carregandoAusentes, setCarregandoAusentes] = useState(false);
  const [erroAusentes, setErroAusentes] = useState('');
  const [refreshFolha, setRefreshFolha] = useState(0);
  useEffect(() => {
    let ativo = true;
    setSemFolha([]); setCursorSemFolha(null); setCarregandoAusentes(true); setErroAusentes('');
    gerenciarFolha({ action: 'ausentes', competencia }).then(res => {
      if (!ativo) return;
      setSemFolha(res.data.items); setCursorSemFolha(res.data.has_more ? res.data.next_cursor : null);
    }).catch(err => { if (ativo) setErroAusentes(erroFolha(err)); }).finally(() => { if (ativo) setCarregandoAusentes(false); });
    return () => { ativo = false; };
  }, [competencia, refreshFolha]);
  async function maisAusentes() {
    setCarregandoAusentes(true); setErroAusentes('');
    try {
      const res = await gerenciarFolha({ action: 'ausentes', competencia, cursor: cursorSemFolha });
      setSemFolha(prev => [...prev, ...res.data.items]); setCursorSemFolha(res.data.has_more ? res.data.next_cursor : null);
    } catch (err) { setErroAusentes(erroFolha(err)); }
    finally { setCarregandoAusentes(false); }
  }

  async function consultarSalarios() {
    const alvo = competencia;
    setConfirmacaoFolha({ competencia: alvo, itens: null, erro: '' });
    setGerando(true);
    try {
      const { data } = await gerarFolhasPendentes({ competencia: alvo, validate_only: true });
      setConfirmacaoFolha({ competencia: alvo, itens: data.detalhes, erro: '' });
    } catch (err) { setConfirmacaoFolha({ competencia: alvo, itens: null, erro: erroFolha(err) }); }
    finally { setGerando(false); }
  }

  async function handleGerarFolhas(salarios) {
    const alvo = confirmacaoFolha.competencia;
    setGerando(true);
    try {
      const { data } = await gerarFolhasPendentes({ competencia: alvo, salarios });
      const erros = data.erros || [];
      setToastFolha({ type: erros.length ? 'error' : data.folhas_geradas ? 'success' : 'info', msg: `${data.folhas_geradas} folha(s) gerada(s) para ${alvo}.${erros.length ? ' Algumas folhas não foram geradas; consulte os detalhes.' : ''}` });
      setConfirmacaoFolha(erros.length ? { competencia: alvo, itens: null, erro: erros.join(' ') } : null);
      setTimeout(() => setToastFolha(null), 10000);
      await loadData();
    } catch (err) { setConfirmacaoFolha({ competencia: alvo, itens: null, erro: erroFolha(err) }); }
    finally { setGerando(false); }
  }
  const [toastFolha, setToastFolha] = useState(null);


  async function loadData() {
    const [funcs, fols, vincs] = await Promise.all([
      base44.entities.Funcionario.list('-data_admissao', 500),
      base44.entities.FolhaPagamento.list('-competencia', 500),
      base44.entities.VinculoExtrato.filter({ entidade_tipo: 'FolhaPagamento' }, '-created_date', 2000),
    ]);
    setFuncionarios(funcs);
    setFolhas(fols);
    // Soma valor_alocado por folhaId (exclui adiantamentos para não inflar)
    const somaPorFolha = {};
    vincs.forEach(v => {
      if (v.tipo_vinculo === 'adiantamento') return;
      somaPorFolha[v.entidade_id] = (somaPorFolha[v.entidade_id] || 0) + (v.valor_alocado || 0);
    });
    setVinculosFolha(somaPorFolha);
    setRefreshFolha(v => v + 1);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('neuralfinRefresh', handler);
    const unsubFunc = base44.entities.Funcionario.subscribe(() => loadData());
    const unsubFolha = base44.entities.FolhaPagamento.subscribe(() => loadData());
    return () => { window.removeEventListener('neuralfinRefresh', handler); unsubFunc(); unsubFolha(); };
  }, []);

  async function handleFuncSubmit(e) {
    e.preventDefault(); if (salvandoFuncionario) return;
    setSalvandoFuncionario(true); setErroFuncionario('');
    try {
      await gerenciarFuncionario({ action: 'criar', data: { ...funcForm, ...dadosJornadaSalvos(funcForm), salario_base: parseFloat(funcForm.salario_base) } });
      setShowFuncForm(false);
      setFuncForm({ nome:'',cpf:'',telefone:'',cargo:'',setor:'',data_admissao:'',data_fichamento:'',jornada_trabalho:[],jornada_referencia_diaria:8,jornada_referencia_semanal:44,status:'ativo',salario_base:'',tipo_contrato:'CLT',empresa:'NeuralTec' });
      await loadData();
    } catch (err) { setErroFuncionario(erroFolha(err)); }
    finally { setSalvandoFuncionario(false); }
  }

  async function handleFolhaSubmit(e) {
    e.preventDefault();
    if (salvandoFolha) return;
    setSalvandoFolha(true); setErroFormularioFolha('');
    try {
    const descontos = ['desconto_inss','desconto_irrf','desconto_vt','desconto_vr','outros_descontos'].reduce((s,k)=>s+(parseFloat(folhaForm[k])||0),0);
    const adicionais = (parseFloat(folhaForm.horas_extras)||0)+(parseFloat(folhaForm.comissao)||0);
    const liquido = (parseFloat(folhaForm.salario_bruto)||0) + adicionais - descontos;
    await criarFolha({
      ...folhaForm,
      salario_bruto: parseFloat(folhaForm.salario_bruto),
      desconto_inss: parseFloat(folhaForm.desconto_inss)||0,
      desconto_irrf: parseFloat(folhaForm.desconto_irrf)||0,
      desconto_vt: parseFloat(folhaForm.desconto_vt)||0,
      desconto_vr: parseFloat(folhaForm.desconto_vr)||0,
      outros_descontos: parseFloat(folhaForm.outros_descontos)||0,
      horas_extras: parseFloat(folhaForm.horas_extras)||0,
      comissao: parseFloat(folhaForm.comissao)||0,
      salario_liquido: liquido,
      fgts_valor: parseFloat(folhaForm.fgts_valor)||0,
    }, folhaForm.tipo === 'mensal' ? { salarioAnterior: folhaForm.salario_cadastrado ?? null } : null);
    setShowFolhaForm(false);
    setFolhaForm(f => ({ ...f, funcionario_id: '', funcionario_nome: '', salario_bruto: '', salario_cadastrado: null }));
    await loadData();
    } catch (err) { setErroFormularioFolha(erroFolha(err)); }
    finally { setSalvandoFolha(false); }
  }

  const folhasConsolidadas = useMemo(
    () => consolidarFolhasPorFuncionario(folhas, funcionarios, true),
    [folhas, funcionarios]
  );
  const folhasMes = useMemo(
    () => folhasConsolidadas.filter(f => f.competencia === competencia),
    [folhasConsolidadas, competencia]
  );

  function valorPagoFolha(folha) {
    const porVinculos = (folha._idsGrupo || [folha.id]).reduce((s, id) => s + (vinculosFolha[id] || 0), 0);
    const informado = folha._valorPagoGrupo || folha.valor_pago || 0;
    const reconhecido = Math.max(porVinculos, informado, folha._algumaPaga ? folha.salario_liquido || 0 : 0);
    return Math.min(folha.salario_liquido || 0, reconhecido);
  }

  // Últimos 12 meses até a competência selecionada (dashboard)
  const resumos12 = useMemo(
    () => mesesAnteriores(competencia, 12).map(c => resumoCompetencia(folhasConsolidadas, funcionarios, c)),
    [folhasConsolidadas, funcionarios, competencia]
  );
  const fimAnoFolha = `${competencia.slice(0, 4)}-12`;
  const resumosNavegacao = useMemo(() => mesesAnteriores(fimAnoFolha, 12).map(c => resumoCompetencia(folhasConsolidadas, funcionarios, c)), [fimAnoFolha, folhasConsolidadas, funcionarios]);
  const resumoAtual = resumos12[resumos12.length - 1];
  const resumoAnterior = resumos12[resumos12.length - 2];

  // Totais folha
  const totalBruto   = folhasMes.reduce((s,f)=>s+(f.salario_bruto||0),0);
  const totalLiquido = folhasMes.reduce((s,f)=>s+(f.salario_liquido||0),0);
  const totalComissao= folhasMes.reduce((s,f)=>s+(f.comissao||0),0);
  const totalPago = folhasMes.reduce((s, f) => s + valorPagoFolha(f), 0);
  const totalSaldo = totalLiquido - totalPago;

  // Agrupar funcionários por setor
  const gruposFunc = useMemo(() => {
    const grupos = {};
    const ativos = funcionarios.filter(f => f.status !== 'desligado');
    ativos.forEach(f => {
      const s = f.setor || 'outros';
      if (!grupos[s]) grupos[s] = [];
      grupos[s].push(f);
    });
    return grupos;
  }, [funcionarios]);

  // Agrupar folha por setor
  const gruposFolha = useMemo(() => {
    const grupos = {};
    folhasMes.forEach(f => {
      const func = funcionarios.find(fn => fn.nome === f.funcionario_nome);
      const setor = func?.setor || 'outros';
      if (!grupos[setor]) grupos[setor] = [];
      grupos[setor].push({ ...f, _setor: setor });
    });
    semFolha.forEach(func => {
      const setor = func.setor || 'outros';
      if (!grupos[setor]) grupos[setor] = [];
      grupos[setor].push({ id: `ausente-${func.id}`, _semFolha: true, _funcionario: func });
    });
    return grupos;
  }, [folhasMes, funcionarios, semFolha]);

  const funcionariosAtivos = funcionarios.filter(f => f.status === 'ativo').length;

  function exportar() {
    const lines = [
      `Folha de Pagamento — ${competencia}`,
      `Gerado em: ${new Date().toLocaleDateString('pt-BR')}`,
      '',
      'Funcionário,Bruto,Comissão,Descontos,Líquido,Status',
      ...folhasMes.map(f => {
        const desc = calcularTotaisFolha(f).descontos;
        return `${f.funcionario_nome},${f.salario_bruto},${f.comissao||0},${desc},${f.salario_liquido},${f.status}`;
      }),
      '',
      `TOTAL,${totalBruto},${totalComissao},,${totalLiquido},`,
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `folha_${competencia}.csv`; a.click();
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-4 lg:px-6 lg:py-6 max-w-[1600px] mx-auto">
      <PageHeader grupo="folha" title="Pessoas (RH)" subtitle={`${funcionariosAtivos} funcionários ativos · ${funcionarios.length} cadastrados`}>
        <BaixaManualButton registros={folhasMes.filter(f=>!f._semFolha).map(f=>({tipo:'FolhaPagamento',id:f.id,descricao:`${f.funcionario_nome} · ${f.competencia}`}))} onSaved={loadData}>Baixar / conciliar</BaixaManualButton>
        {activeTab === 'funcionarios' && (
          <Button onClick={() => setShowFuncForm(true)} className="gap-2"><Plus className="w-4 h-4" /> Novo Funcionário</Button>
        )}
        {activeTab === 'folha' && (
          <div className="flex gap-2 flex-wrap">
            <BotaoImportar tipo="folha_pagamento" />
            <Button variant="outline" onClick={consultarSalarios} disabled={gerando} className="gap-2">
              {gerando ? (
                <><div className="w-3 h-3 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /> Gerando...</>
              ) : (
                <><CalendarPlus className="w-4 h-4" /> Gerar Folhas Pendentes</>
              )}
            </Button>
            <Button variant="outline" onClick={exportar} className="gap-2"><Download className="w-4 h-4" /> Exportar</Button>
            <Button onClick={() => { setErroFormularioFolha(''); setFolhaForm(f => ({ ...f, competencia })); setShowFolhaForm(true); }} className="gap-2"><Plus className="w-4 h-4" /> Lançar Folha</Button>
          </div>
        )}
      </PageHeader>

      {toastFolha && activeTab === 'folha' && (
        <div className={`mb-4 px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
          toastFolha.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' :
          toastFolha.type === 'info' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
          'bg-green-50 text-green-700 border border-green-200'
        }`}>
          {toastFolha.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
          {toastFolha.msg}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center gap-2 mb-1"><Users className="w-4 h-4 text-blue-500" /><p className="text-xs font-semibold text-muted-foreground">Ativos</p></div>
          <p className="text-2xl font-bold">{funcionariosAtivos}</p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center gap-2 mb-1"><Briefcase className="w-4 h-4 text-purple-500" /><p className="text-xs font-semibold text-muted-foreground">Setores</p></div>
          <p className="text-2xl font-bold">{Object.keys(gruposFunc).length}</p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center gap-2 mb-1"><Calendar className="w-4 h-4 text-green-500" /><p className="text-xs font-semibold text-muted-foreground">Folha {competencia}</p></div>
          <p className="text-xl font-bold text-green-700">{formatCurrency(totalLiquido)}</p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center gap-2 mb-1"><Clock className="w-4 h-4 text-orange-500" /><p className="text-xs font-semibold text-muted-foreground">A Pagar</p></div>
          <p className="text-xl font-bold text-orange-700">{formatCurrency(totalSaldo)}</p>
        </div>
      </div>

      {/* Tabs */}
      <TabsNexus
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          ['funcionarios', 'Funcionários', Users],
          ['folha', 'Folha de Pagamento', Wallet],
          ['conferencia', 'Conferência da Folha + PIX', ScanSearch],
          ['rescisoes', 'Rescisões', UserMinus],
        ]}
      />

      {/* ABA 1 — Funcionários */}
      {activeTab === 'funcionarios' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <EvolucaoFolha resumos={resumos12} />
            <FolhaPorDepartamento porSetor={resumoAtual.porSetor} setorConfig={SETOR_CONFIG} />
          </div>

          {Object.entries(gruposFunc).sort().map(([setor, funcs]) => {
            const sc = SETOR_CONFIG[setor] || { label: setor, color: 'bg-slate-100 text-slate-700' };
            return (
              <div key={setor}>
                <div className="flex items-center gap-2 mb-2">
                  <span className={`text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider border ${sc.color}`}>{sc.label}</span>
                  <span className="text-xs text-muted-foreground">{funcs.length} pessoa{funcs.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="bg-card rounded-xl border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30 text-xs">
                        <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Funcionário</th>
                        <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Empresa</th>
                        <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Contrato</th>
                        <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Salário Base</th>
                        <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Tempo</th>
                        <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Folhas</th>
                        <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Status</th>
                        <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Contato</th>
                      </tr>
                    </thead>
                    <tbody>
                      {funcs.map(f => <FuncRow key={f.id} func={f} folhas={folhasConsolidadas} onClick={setSelectedFunc} />)}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
          {Object.keys(gruposFunc).length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Nenhum funcionário ativo cadastrado</p>
            </div>
          )}

          <div className="border-t pt-6">
            <h3 className="text-base font-bold mb-3 flex items-center gap-2"><Palmtree className="w-4 h-4 text-blue-500" /> Férias</h3>
            <ControleFerias funcionarios={funcionarios} />
          </div>

          <div className="border-t pt-6">
            <h3 className="text-base font-bold mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-orange-500" /> Banco de Horas</h3>
            <BancoHorasTab funcionarios={funcionarios} />
          </div>
        </div>
      )}

      {/* ABA 2 — Folha de Pagamento */}
      {activeTab === 'folha' && (
        <BaixasSelecao registros={folhasMes.filter(f=>!f._semFolha).map(f=>({tipo:'FolhaPagamento',id:f.id,descricao:`${f.funcionario_nome} · ${f.competencia}`}))} onSaved={loadData}>
          <NavegacaoTemporalFolha resumos={resumosNavegacao} competencia={competencia} onChange={setCompetencia} />
          <PeriodoPagamentoFolha competencia={competencia} />

          <KPIsFolha atual={resumoAtual} anterior={resumoAnterior} totalPago={totalPago} totalSaldo={totalSaldo} />

          {/* Tabela por setor + coluna lateral de eventos (desktop) */}
          {carregandoAusentes && <p className="text-sm text-muted-foreground py-2">Conferindo funcionários sem folha...</p>}
          {erroAusentes && <p role="alert" className="text-sm text-destructive">{erroAusentes}</p>}
          {cursorSemFolha && <Button variant="outline" disabled={carregandoAusentes} onClick={maisAusentes}>Carregar mais funcionários sem folha</Button>}
          {folhasMes.length === 0 && semFolha.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground border rounded-xl bg-card">
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Nenhuma folha para {competencia}</p>
            </div>
          ) : (
            <div className={folhaEventos ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-4 lg:items-start' : ''}>
            {folhaEventos && (
              <aside className="hidden lg:block lg:order-2 lg:sticky lg:top-4 bg-card border rounded-xl p-4 max-h-[calc(100vh-2rem)] overflow-y-auto">
                <FolhaEventosPanel key={folhaEventos.id} folha={folhaEventos} folhas={folhas} funcionario={funcionarios.find(fn => fn.nome === folhaEventos.funcionario_nome) || null} onClose={() => setFolhaEventos(null)} onSaved={loadData} showClose />
              </aside>
            )}
            <div className="space-y-6 lg:order-1 min-w-0">
              {Object.entries(gruposFolha).sort().map(([setor, itens]) => {
                const sc = SETOR_CONFIG[setor] || { label: setor, color: 'bg-slate-100 text-slate-700' };
                const setorBruto  = itens.reduce((s,f)=>s+(f.salario_bruto||0),0);
                const setorLiq    = itens.reduce((s,f)=>s+(f.salario_liquido||0),0);
                const setorComiss = itens.reduce((s,f)=>s+(f.comissao||0),0);
                const setorPago   = itens.reduce((s, f) => s + valorPagoFolha(f), 0);
                return (
                  <div key={setor}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase border ${sc.color}`}>{sc.label}</span>
                    </div>
                    <div className="bg-card rounded-xl border overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b bg-muted/30 text-xs">
                              <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground">Funcionário</th>
                              <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground">Bruto</th>
                              <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground">Extras</th>
                              <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground">Comissão</th>
                              <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground">Descontos</th>
                              <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground">Líquido</th>
                              <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground">Pago</th>
                              <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground">Saldo</th>
                              <th className="text-center px-3 py-2.5 font-semibold text-muted-foreground">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {itens.map(f => {
                              if (f._semFolha) return <FuncionarioSemFolha key={f.id} funcionario={f._funcionario} />;
                              const tot = calcularTotaisFolha(f);
                              const desc = tot.descontos;
                              const extras = (f.horas_extras||0) + tot.proventosEventos;
                              const pagoVinculos = (f._idsGrupo || [f.id]).reduce((s, id) => s + (vinculosFolha[id] || 0), 0);
                              const pago = valorPagoFolha(f);
                              const saldo = Math.max(0, (f.salario_liquido || 0) - pago);
                              const isParcial = !f._algumaPaga && f.status !== 'pago' && pagoVinculos > 0;
                              const sc2 = isParcial
                                ? { label: 'Parcial', color: 'bg-yellow-100 text-yellow-700' }
                                : (FOLHA_STATUS[f.status] || FOLHA_STATUS.pendente);
                              return (
                                <tr key={f.id} onClick={() => setFolhaEventos(f)} title="Toque para lançar eventos (horas extras, comissão, proventos e descontos)"
                                  className={`border-b hover:bg-muted/20 transition-colors cursor-pointer ${folhaEventos?.id === f.id ? 'bg-primary/5 ring-1 ring-inset ring-primary/30' : ''}`}>
                                  <td className="px-4 py-2.5 font-semibold">
                                    {f.funcionario_nome}
                                    {!!f._duplicatas?.length && <><span className="ml-2 text-xs text-destructive">Duplicidade</span><DuplicatasFolhaButton folha={f} onSaved={async () => { setFolhaEventos(null); await loadData(); }} /></>}
                                    {(f.eventos?.length || 0) > 0 && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">{f.eventos.length} evento{f.eventos.length > 1 ? 's' : ''}</span>}
                                    {f.tipo === 'ferias' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold inline-flex items-center gap-1"><Palmtree className="w-3 h-3" /> Férias</span>}
                                    {f.tipo === 'decimo_terceiro' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-bold">13º</span>}
                                    {f.tipo === 'rescisao' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-bold">Rescisão</span>}
                                    <FolhaPosRescisaoAviso folha={f} onSaved={async () => { setFolhaEventos(null); await loadData(); }} />
                                    {!f._idsGrupo || f._idsGrupo.length <= 1 ? <AlterarCompetenciaFolha folha={f} onSaved={async () => { setFolhaEventos(null); await loadData(); }} /> : null}
                                  </td>
                                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(f.salario_bruto)}</td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-blue-600">{extras > 0 ? formatCurrency(extras) : '—'}</td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-blue-600">{f.comissao > 0 ? formatCurrency(f.comissao) : '—'}</td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-red-600">{desc > 0 ? formatCurrency(-desc) : '—'}</td>
                                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-green-700">{formatCurrency(f.salario_liquido)}</td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-green-600">{pago > 0 ? formatCurrency(pago) : '—'}</td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-orange-600">{saldo > 0 ? formatCurrency(saldo) : '—'}</td>
                                  <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                                    <BaixaFolhaPopover folha={f} statusLabel={sc2.label} statusColor={sc2.color} onSaved={loadData} />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 bg-muted/40 text-xs font-bold">
                              <td className="px-4 py-2.5">Subtotal {sc.label}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(setorBruto)}</td>
                              <td className="px-3 py-2.5"></td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-blue-600">{setorComiss > 0 ? formatCurrency(setorComiss) : '—'}</td>
                              <td className="px-3 py-2.5"></td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-green-700">{formatCurrency(setorLiq)}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-green-600">{formatCurrency(setorPago)}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-orange-600">{formatCurrency(setorLiq - setorPago)}</td>
                              <td></td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })}
              {/* Total geral */}
              <div className="bg-muted/50 rounded-xl border-2 border-primary/20 p-4 flex flex-wrap gap-6 items-center justify-between">
                <p className="font-bold text-sm">TOTAL GERAL — {competencia}</p>
                <div className="flex gap-6 flex-wrap text-sm">
                  <span>Bruto: <b>{formatCurrency(totalBruto)}</b></span>
                  <span className="text-blue-700">Comissões: <b>{formatCurrency(totalComissao)}</b></span>
                  <span className="text-green-700">Líquido: <b>{formatCurrency(totalLiquido)}</b></span>
                  <span className="text-green-600">Pago: <b>{formatCurrency(totalPago)}</b></span>
                  <span className="text-orange-700">A Pagar: <b>{formatCurrency(totalSaldo)}</b></span>
                </div>
              </div>
            </div>
            </div>
          )}
        </BaixasSelecao>
      )}

      {activeTab === 'conferencia' && <ConferenciaFolha competencia={competencia} onChangeCompetencia={setCompetencia} />}

      {/* ABA 5 — Rescisões */}
      {activeTab === 'rescisoes' && <RescisoesTab funcionarios={funcionarios} onChanged={loadData} />}


      {/* Modal detalhe funcionário */}
      <FuncModal func={selectedFunc} folhas={folhasConsolidadas} onClose={() => setSelectedFunc(null)} onSaved={func => { setSelectedFunc(func); loadData(); }} onDeleted={async () => { setSelectedFunc(null); await loadData(); }} />

      {/* Painel de eventos em janela — só em telas pequenas (no desktop fica em coluna ao lado da folha) */}
      {!isDesktop && <FolhaEventosDialog folha={folhaEventos} folhas={folhas} funcionario={folhaEventos ? (funcionarios.find(fn => fn.nome === folhaEventos.funcionario_nome) || null) : null} onClose={() => setFolhaEventos(null)} onSaved={loadData} />}

      {/* Form novo funcionário */}
      <Dialog open={showFuncForm} onOpenChange={setShowFuncForm}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Novo Funcionário</DialogTitle></DialogHeader>
          <form onSubmit={handleFuncSubmit} className="space-y-4">
            <div><Label>Nome</Label><Input value={funcForm.nome} onChange={e => setFuncForm({...funcForm, nome: e.target.value})} required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>CPF</Label><Input value={funcForm.cpf} onChange={e => setFuncForm({...funcForm, cpf: e.target.value})} /></div>
              <div><Label>Telefone / WhatsApp</Label><Input placeholder="(51) 99999-9999" value={funcForm.telefone} onChange={e => setFuncForm({...funcForm, telefone: e.target.value})} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Cargo</Label><Input value={funcForm.cargo} onChange={e => setFuncForm({...funcForm, cargo: e.target.value})} required /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Setor</Label>
                <Select value={funcForm.setor} onValueChange={v => setFuncForm({...funcForm, setor: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SETORES.map(s => <SelectItem key={s} value={s}>{SETOR_CONFIG[s]?.label || s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Empresa</Label>
                <Select value={funcForm.empresa} onValueChange={v => setFuncForm({...funcForm, empresa: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{EMPRESAS.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Data Admissão</Label><Input type="date" value={funcForm.data_admissao} onChange={e => setFuncForm({...funcForm, data_admissao: e.target.value})} required /></div>
              <div><Label>Tipo Contrato</Label>
                <Select value={funcForm.tipo_contrato} onValueChange={v => setFuncForm({...funcForm, tipo_contrato: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS_CONTRATO.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Salário Base</Label><Input type="number" step="0.01" value={funcForm.salario_base} onChange={e => setFuncForm({...funcForm, salario_base: e.target.value})} required /></div>
            <VinculoJornadaFields value={funcForm} onChange={setFuncForm} disabled={salvandoFuncionario} />
            {erroFuncionario && <p role="alert" className="text-sm text-destructive">{erroFuncionario}</p>}
            <Button type="submit" className="w-full" disabled={salvandoFuncionario}>{salvandoFuncionario ? 'Salvando...' : 'Salvar Funcionário'}</Button>
          </form>
        </DialogContent>
      </Dialog>

      {confirmacaoFolha && <ConfirmarSalariosFolha {...confirmacaoFolha} ocupado={gerando} onClose={() => setConfirmacaoFolha(null)} onConfirmar={handleGerarFolhas} />}

      {/* Form nova folha */}
      <Dialog open={showFolhaForm} onOpenChange={setShowFolhaForm}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Lançar Folha de Pagamento</DialogTitle></DialogHeader>
          <form onSubmit={handleFolhaSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Funcionário</Label>
                <Select value={folhaForm.funcionario_id || ''} onValueChange={v => {
                  const f = funcionarios.find(fn => fn.id === v);
                  setFolhaForm({...folhaForm, funcionario_id: v, funcionario_nome: f?.nome || '', salario_bruto: f?.salario_base?.toString() || '', salario_cadastrado: f?.salario_base ?? null, empresa: f?.empresa || ''});
                }}>
                  <SelectTrigger><SelectValue placeholder="Selecionar..." /></SelectTrigger>
                  <SelectContent>{funcionarios.map(f => <SelectItem key={f.id} value={f.id}>{f.nome} · {f.empresa}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Competência</Label><Input type="month" min={funcionarios.find(f => f.id === folhaForm.funcionario_id)?.data_admissao?.slice(0, 7)} value={folhaForm.competencia} onChange={e => setFolhaForm({...folhaForm, competencia: e.target.value})} required /></div>
            </div>
            <div><Label>Tipo de Folha</Label>
              <Select value={folhaForm.tipo} onValueChange={v => setFolhaForm({...folhaForm, tipo: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensal">Mensal (salário)</SelectItem>
                  <SelectItem value="ferias">Férias</SelectItem>
                  <SelectItem value="decimo_terceiro">13º Salário</SelectItem>
                  <SelectItem value="rescisao">Rescisão</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div><Label htmlFor="folha-salario">{folhaForm.tipo === 'mensal' ? 'Confirmar salário-base (R$)' : 'Salário Bruto'}</Label><Input id="folha-salario" type="number" min={folhaForm.tipo === 'mensal' ? '0.01' : undefined} step="0.01" value={folhaForm.salario_bruto} onChange={e => setFolhaForm({...folhaForm, salario_bruto: e.target.value})} required />{folhaForm.tipo === 'mensal' && folhaForm.funcionario_id && <p className="mt-1 text-xs text-muted-foreground">Cadastrado: {folhaForm.salario_cadastrado == null ? 'não informado' : formatCurrency(folhaForm.salario_cadastrado)}. O valor confirmado também será salvo no cadastro.</p>}</div>
              <div><Label>Horas Extras</Label><Input type="number" step="0.01" value={folhaForm.horas_extras} onChange={e => setFolhaForm({...folhaForm, horas_extras: e.target.value})} /></div>
              <div><Label>Comissão</Label><Input type="number" step="0.01" value={folhaForm.comissao} onChange={e => setFolhaForm({...folhaForm, comissao: e.target.value})} /></div>
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="outline" size="sm" className="gap-1 text-xs" onClick={() => {
                const base = (parseFloat(folhaForm.salario_bruto)||0)+(parseFloat(folhaForm.horas_extras)||0)+(parseFloat(folhaForm.comissao)||0);
                setFolhaForm({ ...folhaForm, desconto_inss: calcularINSS(base).toFixed(2), fgts_valor: calcularFGTS(base).toFixed(2) });
              }}>
                <Sparkles className="w-3 h-3" /> Calcular INSS/FGTS
              </Button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[['desconto_inss','INSS'],['desconto_irrf','IRRF'],['desconto_vt','VT'],['desconto_vr','VR']].map(([k,l]) => (
                <div key={k}><Label className="text-xs">{l}</Label><Input type="number" step="0.01" value={folhaForm[k]} onChange={e => setFolhaForm({...folhaForm, [k]: e.target.value})} /></div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div><Label>FGTS</Label><Input type="number" step="0.01" value={folhaForm.fgts_valor} onChange={e => setFolhaForm({...folhaForm, fgts_valor: e.target.value})} /></div>
              <div><Label>Data efetiva do pagamento</Label><Input type="date" value={folhaForm.data_pagamento} onChange={e => setFolhaForm({...folhaForm, data_pagamento: e.target.value})} /></div>
              <div><Label>Status</Label>
                <Select value={folhaForm.status} onValueChange={v => setFolhaForm({...folhaForm, status: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pendente">Pendente</SelectItem>
                    <SelectItem value="pago">Pago</SelectItem>
                    <SelectItem value="adiantamento">Adiantamento</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {erroFormularioFolha && <p role="alert" className="text-sm text-destructive">{erroFormularioFolha}</p>}
            <Button type="submit" className="w-full" disabled={salvandoFolha || !folhaForm.funcionario_id}>{salvandoFolha ? 'Salvando...' : folhaForm.tipo === 'mensal' ? 'Confirmar salário e gerar folha' : 'Salvar Folha'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}