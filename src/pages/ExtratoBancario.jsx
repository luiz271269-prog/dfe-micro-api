import { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { Plus, Search, Filter, Trash2, UserCheck, ListChecks } from 'lucide-react';
import { deduplicarImportacoes } from '@/functions/deduplicarImportacoes';
import { reclassificarPessoal } from '@/functions/reclassificarPessoal';
import { GradientCard } from '../components/shared/GradientCard';
import MonthNavigator from '../components/shared/MonthNavigator';
import MobileKPICarousel from '../components/shared/MobileKPICarousel';
import MobileFilterDrawer from '../components/shared/MobileFilterDrawer';
import ResponsiveListView from '../components/shared/ResponsiveListView';
import MobileListCard from '../components/shared/MobileListCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import PageHeader from '../components/shared/PageHeader';
import BotaoImportar from '@/components/importar/BotaoImportar';
import SortableTh from '../components/shared/SortableTh';
import ComprovantePicker from '../components/shared/ComprovantePicker';
import SeletorClassificacao from '../components/shared/SeletorClassificacao';
import CampoClassificacao from '../components/shared/CampoClassificacao';
import useCadastroClassificacao from '@/hooks/useCadastroClassificacao';
import { formatCurrency, formatDate } from '../lib/formatters';
import { getCurrentMonth } from '../lib/currentMonth';
import BaixasSelecao from '@/components/baixas/BaixasSelecao';
import BaixaAcaoRegistro from '@/components/baixas/BaixaAcaoRegistro';
import { aprenderEAplicarRegra, extrairTermoChave } from '../lib/autoCategorizacao';
import { CATEGORIAS_MOVIMENTO_FINANCEIRO } from '@/lib/naturezaCreditoExtrato';
import CorrigirNaturezaButton from '@/components/extrato/CorrigirNaturezaButton';
import NaturezaMovimentoBadge from '@/components/extrato/NaturezaMovimentoBadge';
import NaturezaResumo from '@/components/extrato/NaturezaResumo';
import SaneamentoDialog from '@/components/extrato/SaneamentoDialog';
import { ePendenteClassificacao } from '@/lib/saneamentoExtrato';
import ComparativoDREPanel from '@/components/extrato/ComparativoDREPanel';
import ResumoTopoExtrato from '@/components/extrato/ResumoTopoExtrato';
import LinhaDREChip from '@/components/extrato/LinhaDREChip';
import { useDREExtrato, linhaDREDe } from '@/components/extrato/linhasDRE';

const TIPOS_TOTALIZADORES = [
  ['estoque', 'Compras (estoque/revenda)'],
  ['despesas', 'Despesas fixas/variáveis'],
  ['impostos', 'Impostos (vendas + folha)'],
  ['folha', 'Folha'],
  ['obras', 'Obras / Reformas'],
  ['pro_labore', 'Pró-labore'],
];

export default function ExtratoBancario() {
  const [lancamentos, setLancamentos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filterCategoria, setFilterCategoria] = useState('all');
  const [filterTipo, setFilterTipo] = useState('all');
  const [filterDRE, setFilterDRE] = useState('all');
  const [filterSinal, setFilterSinal] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState('data');
  const [sortDir, setSortDir] = useState('desc');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [isAnnual, setIsAnnual] = useState(false);
  const [deduping, setDeduping] = useState(false);
  const [dedupResult, setDedupResult] = useState(null);
  const [reclassificando, setReclassificando] = useState(false);
  const [reclassResult, setReclassResult] = useState(null);
  const [showSaneamento, setShowSaneamento] = useState(false);
  const [form, setForm] = useState({
    data: '', descricao: '', valor: '', categoria: 'recebimento',
    origem_compra: 'empresa', tipo_compra: 'despesas',
    saldo_apos: '', conta_bancaria: 'NeuralTec 36092-2', detalhe: '', mes_referencia: ''
  });
  const { itens: tiposCadastro } = useCadastroClassificacao('tipo');
  const { opcoes: opcoesCategoria } = useCadastroClassificacao('categoria');
  const tiposTotalizadores = tiposCadastro.map(item => [item.chave, item.rotulo]);

  async function loadData() {
    setLoading(true);
    let attempts = 0;
    while (attempts < 3) {
      try {
        const data = await base44.entities.LancamentoBancario.list('-data', 10000);
        setLancamentos(data);
        break;
      } catch (e) {
        attempts++;
        const isRateLimit = e?.status === 429 || (e?.message || '').includes('Rate limit');
        if (isRateLimit && attempts < 3) {
          await new Promise(r => setTimeout(r, 1500 * attempts));
        } else {
          break;
        }
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('neuralfinRefresh', handler);
    return () => { window.removeEventListener('neuralfinRefresh', handler); };
  }, [selectedMonth, isAnnual]);

  const mapaDRE = useDREExtrato(selectedMonth, isAnnual).data?.mapa_extrato;

  const periodoLancamentos = useMemo(() => lancamentos.filter(l => {
    if (l.status_conciliacao === 'ignorar') return false;
    const periodo = l.mes_referencia || l.data?.slice(0, 7);
    return isAnnual ? periodo?.slice(0, 4) === selectedMonth.slice(0, 4) : periodo === selectedMonth;
  }), [lancamentos, selectedMonth, isAnnual]);

  const filtered = useMemo(() => periodoLancamentos.filter(l => {
    if (filterCategoria !== 'all' && l.categoria !== filterCategoria) return false;
    if (filterTipo !== 'all' && (l.tipo_compra !== filterTipo || CATEGORIAS_MOVIMENTO_FINANCEIRO.includes(l.categoria))) return false;
    if (filterSinal === 'entrada' && !((l.valor || 0) > 0)) return false;
    if (filterSinal === 'saida' && !((l.valor || 0) < 0)) return false;
    if (filterDRE !== 'all' && linhaDREDe(mapaDRE, l.id) !== filterDRE) return false;
    if (searchTerm && !l.descricao?.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  }), [periodoLancamentos, filterCategoria, filterTipo, filterSinal, filterDRE, mapaDRE, searchTerm]);

  function filtrar({ tipo = 'all', categoria = 'all', sinal = 'all', dre = 'all' }) {
    setFilterTipo(tipo); setFilterCategoria(categoria); setFilterSinal(sinal); setFilterDRE(dre);
  }

  function handleSort(field) {
    if (sortField === field) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortField(field); setSortDir(field === 'data' || field === 'valor' || field === 'saldo_apos' ? 'desc' : 'asc'); }
  }

  const sorted = useMemo(() => {
    const arr = [...filtered];
    const numeric = sortField === 'valor' || sortField === 'saldo_apos';
    arr.sort((a, b) => {
      const av = a[sortField], bv = b[sortField];
      let cmp;
      if (numeric) cmp = (av || 0) - (bv || 0);
      else cmp = String(av || '').localeCompare(String(bv || ''), 'pt-BR');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sortField, sortDir]);

  const totaisTipo = useMemo(() => {
    const totais = Object.fromEntries(tiposTotalizadores.map(([tipo]) => [tipo, 0]));
    totais.__aplicacoes = 0; totais.__resgates = 0;
    periodoLancamentos.forEach(l => {
      if (l.categoria === 'aplicacoes') { totais.__aplicacoes += l.valor || 0; return; }
      if (l.categoria === 'resgates') { totais.__resgates += l.valor || 0; return; }
      if (CATEGORIAS_MOVIMENTO_FINANCEIRO.includes(l.categoria)) return;
      if (Object.prototype.hasOwnProperty.call(totais, l.tipo_compra)) totais[l.tipo_compra] += l.valor || 0;
    });
    return totais;
  }, [periodoLancamentos, tiposCadastro]);

  const totalGeral = filtered.reduce((s, l) => s + (l.valor || 0), 0);

  // Chamado após o SeletorClassificacao já ter persistido a mudança no banco
  async function handleCategoriaChange(id, newCat) {
    const lanc = lancamentos.find(l => l.id === id);
    if (lanc?.categoria === newCat) return; // nada mudou

    // Atualização dinâmica: muda só o campo no estado local, sem recarregar a lista
    setLancamentos(prev => prev.map(l => (l.id === id ? { ...l, categoria: newCat } : l)));

    // Aprende regra e aplica a lançamentos semelhantes ainda na categoria antiga
    if (lanc?.descricao) {
      try {
        const { aplicados, termo_chave } = await aprenderEAplicarRegra({
          escopo: 'extrato',
          descricao: lanc.descricao,
          categoria: newCat,
          // só sobrescreve lançamentos que ainda estão na categoria que esse tinha antes
          categoriasPadraoSubstituiveis: [lanc.categoria],
        });
        if (aplicados > 0) {
          // Reflete as reclassificações em massa no estado local, sem recarregar
          setLancamentos(prev => prev.map(l => {
            if (l.id === id) return l;
            if (l.categoria === lanc.categoria && extrairTermoChave(l.descricao) === termo_chave) {
              return { ...l, categoria: newCat };
            }
            return l;
          }));
          setReclassResult({ total: aplicados, auto: true });
          setTimeout(() => setReclassResult(null), 5000);
        }
      } catch (e) { /* não bloqueia o update principal */ }
    }
  }

  async function handleReclassificarPessoal() {
    setReclassificando(true);
    setReclassResult(null);
    // Primeiro dry-run para mostrar o que vai mudar
    const preview = await reclassificarPessoal({ dry_run: true });
    const total = preview?.data?.total_encontrados || 0;
    if (total === 0) {
      setReclassResult({ total: 0 });
      setReclassificando(false);
      setTimeout(() => setReclassResult(null), 4000);
      return;
    }
    if (!confirm(`Encontrados ${total} lançamento(s) que parecem ser Pró-labore ou Folha de Pagamento e estão classificados em outra categoria.\n\nReclassificar todos como "Pessoal"?`)) {
      setReclassificando(false);
      return;
    }
    const res = await reclassificarPessoal({});
    setReclassResult({ total: res?.data?.total_reclassificados || 0 });
    setReclassificando(false);
    loadData();
    setTimeout(() => setReclassResult(null), 5000);
  }

  async function handleDedup() {
    if (!confirm('Remover lançamentos duplicados (mesma data + valor + conta)? Esta ação não pode ser desfeita.')) return;
    setDeduping(true);
    setDedupResult(null);
    const res = await deduplicarImportacoes({});
    const removidos = res?.data?.removed?.LancamentoBancario || 0;
    setDedupResult(removidos);
    setDeduping(false);
    loadData();
    setTimeout(() => setDedupResult(null), 5000);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await base44.entities.LancamentoBancario.create({
      ...form,
      valor: parseFloat(form.valor),
      saldo_apos: form.saldo_apos ? parseFloat(form.saldo_apos) : null,
    });
    setShowForm(false);
    setForm({ data: '', descricao: '', valor: '', categoria: 'recebimento', origem_compra: 'empresa', tipo_compra: 'despesas', saldo_apos: '', conta_bancaria: 'NeuralTec 36092-2', detalhe: '', mes_referencia: '' });
    loadData();
  }

  const monthTotals = useMemo(() => {
    const totals = {};
    lancamentos.forEach(l => {
      if (l.status_conciliacao === 'ignorar') return;
      const m = l.mes_referencia || l.data?.slice(0,7);
      if (m) totals[m] = (totals[m] || 0) + (l.valor || 0);
    });
    return totals;
  }, [lancamentos]);

  const activeFilterCount = (filterCategoria !== 'all' ? 1 : 0) + (filterTipo !== 'all' ? 1 : 0) + (filterSinal !== 'all' ? 1 : 0) + (searchTerm ? 1 : 0);
  const pendentesQtd = useMemo(() => periodoLancamentos.filter(ePendenteClassificacao).length, [periodoLancamentos]);

  return (
    <div className="p-3 sm:p-4 lg:px-6 lg:py-6 max-w-[1600px] mx-auto">
      <PageHeader title="Extrato Bancário" subtitle="NeuralTec · Sicredi 36092-2">
        <div className="flex gap-2 flex-wrap w-full md:w-auto">
          <BotaoImportar tipo="extrato_bancario" />
          <Button onClick={() => setShowForm(true)} className="gap-2 flex-1 md:flex-none" size="sm">
            <Plus className="w-4 h-4" /> Novo
          </Button>
          <Button variant="outline" onClick={handleReclassificarPessoal} disabled={reclassificando} className="gap-2 flex-1 md:flex-none" size="sm" title="Reclassificar Pró-labore e Folha como Pessoal">
            <UserCheck className="w-4 h-4" /> {reclassificando ? '...' : 'Reclassif. Pessoal'}
          </Button>
          <CorrigirNaturezaButton lancamentos={lancamentos} rotuloCategoria={opcoesCategoria} onDone={(r) => {
            setReclassResult({ natureza: true, ...r });
            if (r.total) loadData();
            setTimeout(() => setReclassResult(null), 6000);
          }} />
          <Button variant="outline" onClick={() => setShowSaneamento(true)} className="gap-2 flex-1 md:flex-none" size="sm" title="Classificar pendentes em lote pelo histórico de cada descrição">
            <ListChecks className="w-4 h-4" /> Saneamento{pendentesQtd ? ` (${pendentesQtd})` : ''}
          </Button>
          <Button variant="outline" onClick={handleDedup} disabled={deduping} className="gap-2 flex-1 md:flex-none" size="sm">
            <Trash2 className="w-4 h-4" /> {deduping ? '...' : 'Deduplicar'}
          </Button>
        </div>
      </PageHeader>

      {/* Month navigator — separado em linha própria no mobile */}
      <div className="mb-4 -mx-1 overflow-x-auto">
        <MonthNavigator
          selectedMonth={selectedMonth}
          onSelectMonth={m => { setSelectedMonth(m); }}
          isAnnual={isAnnual}
          onToggleAnnual={() => setIsAnnual(!isAnnual)}
          monthTotals={monthTotals}
        />
      </div>

      {dedupResult !== null && (
        <div className={`mb-4 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold ${dedupResult > 0 ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-blue-50 text-blue-800 border border-blue-200'}`}>
          {dedupResult > 0 ? `✓ ${dedupResult} duplicata(s) removida(s)` : '✓ Banco já está limpo'}
        </div>
      )}

      {reclassResult !== null && (
        <div className={`mb-4 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold ${reclassResult.total > 0 ? 'bg-violet-50 text-violet-800 border border-violet-200' : 'bg-blue-50 text-blue-800 border border-blue-200'}`}>
          {reclassResult.natureza
            ? (reclassResult.total > 0 ? `✓ ${reclassResult.total} lançamento(s) corrigido(s): ${reclassResult.receita} recebimento(s), ${reclassResult.aplicacao} aplicação(ões), ${reclassResult.resgate} resgate(s), ${reclassResult.transferencia} transferência(s)` : '✓ Nenhuma correção pendente com evidência clara')
            : reclassResult.auto
            ? `✓ Regra aprendida: ${reclassResult.total} outro(s) lançamento(s) semelhante(s) foram reclassificado(s) automaticamente`
            : reclassResult.total > 0
              ? `✓ ${reclassResult.total} lançamento(s) reclassificado(s) como Pessoal (Pró-labore / Folha)`
              : '✓ Nenhum lançamento pendente — classificações de Pessoal estão corretas'}
        </div>
      )}

      {/* Totalizadores padronizados pelos seis tipos de gasto */}
      <ResumoTopoExtrato lancamentos={periodoLancamentos} totaisTipo={totaisTipo}
        filtro={{ tipo: filterTipo, categoria: filterCategoria, sinal: filterSinal }} onFiltrar={filtrar} />

      <NaturezaResumo lancamentos={periodoLancamentos} />

      {/* Filtros — busca sempre visível, categoria no drawer no mobile */}
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar descrição..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9 h-9" />
        </div>
        <div className="md:hidden shrink-0 w-32">
          <MobileFilterDrawer activeCount={activeFilterCount}>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Categoria</Label>
              <Select value={filterCategoria} onValueChange={setFilterCategoria}>
                <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas Categorias</SelectItem>
                  {Object.entries(opcoesCategoria).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </MobileFilterDrawer>
        </div>
        <div className="hidden md:block">
          <Select value={filterCategoria} onValueChange={setFilterCategoria}>
            <SelectTrigger className="w-[180px]"><Filter className="w-4 h-4 mr-2" /><SelectValue placeholder="Categoria" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas Categorias</SelectItem>
              {Object.entries(opcoesCategoria).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Listagem responsiva */}
      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] items-start">
      <div className="lg:sticky lg:top-4">
        <ComparativoDREPanel mes={selectedMonth} isAnnual={isAnnual} lancamentos={periodoLancamentos}
          filtroDRE={filterDRE} onLinha={d => filtrar({ dre: filterDRE === d ? 'all' : d })} />
      </div>
      <div className="min-w-0">
      <BaixasSelecao registros={filtered.filter(l=>l.valor<0).map(l=>({tipo:'LancamentoBancario',id:l.id,descricao:l.descricao}))} onSaved={loadData} abaInicial="conciliar">
      <ResponsiveListView
        items={filtered}
        loading={loading}
        emptyMessage="Nenhum lançamento encontrado"
        mobileRender={(l) => (
          <MobileListCard
            topLeft={formatDate(l.data)}
            topRight={formatCurrency(l.valor)}
            topRightClass={(l.valor || 0) >= 0 ? 'text-green-600' : 'text-red-600'}
            title={l.descricao}
            subtitle={<>{l.detalhe}<NaturezaMovimentoBadge lancamento={l} rotuloCategoria={opcoesCategoria} /></>}
            meta={l.saldo_apos != null ? `Saldo: ${formatCurrency(l.saldo_apos)}` : null}
            footer={<div className="flex flex-wrap items-center gap-2"><ComprovantePicker entityName="LancamentoBancario" record={l} onChange={loadData} />{l.valor<0&&<BaixaAcaoRegistro entidade="LancamentoBancario" registroId={l.id} descricao={l.descricao} abaInicial="conciliar">Analisar / conciliar</BaixaAcaoRegistro>}</div>}
            badge={
              <span onClick={e => e.stopPropagation()}>
                <SeletorClassificacao eixo="categoria" entityName="LancamentoBancario" record={l} field="categoria" onChange={(id, f, v) => handleCategoriaChange(id, v)} />
              </span>
            }
          />
        )}
        mobileFooter={
          filtered.length > 0 && (
            <div className="bg-card border rounded-xl p-3 mt-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">Total ({filtered.length})</span>
                <span className={`font-bold tabular-nums ${totalGeral >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(totalGeral)}</span>
              </div>
            </div>
          )
        }
        desktop={
          <table className="w-full text-[11px] tabular-nums">
            <thead>
              <tr className="border-b bg-muted/40 text-[10px] uppercase">
                {[
                  ['data', 'Data', 'left'],
                  ['descricao', 'Descrição', 'left'],
                  ['categoria', 'Categoria', 'left'],
                  ['origem_compra', 'Quem comprou', 'left'],
                  ['tipo_compra', 'Tipo de compra', 'left'],
                  ['valor', 'Valor', 'right'],
                  ['saldo_apos', 'Saldo', 'right'],
                ].map(([field, label, align]) => (
                  <SortableTh key={field} field={field} align={align} className="py-2 px-3 font-bold"
                    sortField={sortField} sortDir={sortDir} onSort={handleSort}>
                    {label}
                  </SortableTh>
                ))}
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Comprovante</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">Carregando...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">Nenhum lançamento encontrado</td></tr>
              ) : (
                sorted.map(l => (
                  <tr key={l.id} className="border-b hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2 whitespace-nowrap">{formatDate(l.data)}</td>
                    <td className="px-3 py-2">
                      <p className="font-semibold">{l.descricao}</p>
                      {l.detalhe && <p className="text-[10px] text-muted-foreground">{l.detalhe}</p>}
                      <NaturezaMovimentoBadge lancamento={l} rotuloCategoria={opcoesCategoria} />
                    </td>
                    <td className="px-3 py-2">
                      <SeletorClassificacao eixo="categoria" entityName="LancamentoBancario" record={l} field="categoria" onChange={(id, f, v) => handleCategoriaChange(id, v)} />
                    </td>
                    <td className="px-3 py-2">
                      <SeletorClassificacao eixo="origem" entityName="LancamentoBancario" record={l} field="origem_compra" />
                    </td>
                    <td className="px-3 py-2">
                      <SeletorClassificacao eixo="tipo" entityName="LancamentoBancario" record={l} field="tipo_compra" />
                      <div><LinhaDREChip mapa={mapaDRE} id={l.id} /></div>
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold tabular-nums ${(l.valor || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(l.valor)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{l.saldo_apos != null ? formatCurrency(l.saldo_apos) : '—'}</td>
                    <td className="px-3 py-2"><div className="space-y-2"><ComprovantePicker entityName="LancamentoBancario" record={l} onChange={loadData} />{l.valor<0&&<BaixaAcaoRegistro entidade="LancamentoBancario" registroId={l.id} descricao={l.descricao} abaInicial="conciliar">Analisar / conciliar</BaixaAcaoRegistro>}</div></td>
                  </tr>
                ))
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr className="border-t-2 bg-muted/30">
                  <td colSpan={5} className="px-3 py-2 font-semibold">Total ({filtered.length} lançamentos)</td>
                  <td className={`px-3 py-2 text-right font-bold ${totalGeral >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(totalGeral)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
        }
      />
      </BaixasSelecao>
      </div>
      </div>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Novo Lançamento Bancário</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Data</Label><Input type="date" value={form.data} onChange={e => setForm({...form, data: e.target.value})} required /></div>
              <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={form.valor} onChange={e => setForm({...form, valor: e.target.value})} required /></div>
            </div>
            <div><Label>Descrição</Label><Input value={form.descricao} onChange={e => setForm({...form, descricao: e.target.value})} required /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CampoClassificacao eixo="categoria" label="Categoria" value={form.categoria} onChange={v => setForm({...form, categoria: v})} />
              <div><Label>Mês Referência</Label><Input placeholder="ex: 2025-03" value={form.mes_referencia} onChange={e => setForm({...form, mes_referencia: e.target.value})} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CampoClassificacao eixo="origem" label="Quem comprou (centro de custo)" value={form.origem_compra} onChange={v => setForm({...form, origem_compra: v})} />
              <CampoClassificacao eixo="tipo" label="Tipo de compra" value={form.tipo_compra} onChange={v => setForm({...form, tipo_compra: v})} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Saldo Após</Label><Input type="number" step="0.01" value={form.saldo_apos} onChange={e => setForm({...form, saldo_apos: e.target.value})} /></div>
              <div><Label>Conta Bancária</Label><Input value={form.conta_bancaria} onChange={e => setForm({...form, conta_bancaria: e.target.value})} /></div>
            </div>
            <div><Label>Detalhe</Label><Input value={form.detalhe} onChange={e => setForm({...form, detalhe: e.target.value})} /></div>
            <Button type="submit" className="w-full">Salvar Lançamento</Button>
          </form>
        </DialogContent>
      </Dialog>

      <SaneamentoDialog
        open={showSaneamento}
        onOpenChange={setShowSaneamento}
        lancamentos={periodoLancamentos}
        onDone={loadData}
      />
    </div>
  );
}