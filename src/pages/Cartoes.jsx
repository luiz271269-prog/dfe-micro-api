import { useState, useEffect, useMemo, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { lerCartoesEmOrdemOriginal } from '@/lib/lerPaginasRegistros';
import { Plus, CreditCard, ChevronDown, ChevronUp, Calendar, PieChart, DollarSign, AlertCircle } from 'lucide-react';
import { GradientCard } from '../components/shared/GradientCard';
import MonthNavigator, { ALL_MONTHS } from '../components/shared/MonthNavigator';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import PageHeader from '../components/shared/PageHeader';
import BotaoImportar from '@/components/importar/BotaoImportar';
import ConciliacaoCartoes from '../components/cartoes/ConciliacaoCartoes';
import DeduplicarCartoesButton from '../components/cartoes/DeduplicarCartoesButton';
import ReparoCartoesButton from '../components/cartoes/ReparoCartoesButton';
import FaturaImageViewer from '../components/cartoes/FaturaImageViewer';
import CartaoCalendarioCard from '../components/cartoes/CartaoCalendarioCard';
import LancamentosEditableTable from '../components/cartoes/LancamentosEditableTable';
import ReanalisarFaturaButton from '../components/cartoes/ReanalisarFaturaButton';
import { FileImage } from 'lucide-react';
import { formatCurrency, formatDate } from '../lib/formatters';
import { getCurrentMonth } from '../lib/currentMonth';
import { getCor } from '../lib/classificacaoUnificada';
import useCadastroClassificacao from '@/hooks/useCadastroClassificacao';
import RevisaoHistoricoCartoes from '@/components/cartoes/RevisaoHistoricoCartoes';
import ConciliacaoComprasCartao from '@/components/cartoes/ConciliacaoComprasCartao';
import FaturaSeparacao from '@/components/cartoes/FaturaSeparacao';
import useResumoFaturas from '@/hooks/useResumoFaturas';
import consultarLiquidacoes from '@/lib/consultarLiquidacoes';
import { situacaoFatura } from '@/lib/faturaCarteira';
import { arquivoDoLote } from '@/lib/papelImportacao';
import RevisaoObrasFaturas from '@/components/contas-pagar/RevisaoObrasFaturas';
import LinhasTipoRevisar from '@/components/cartoes/LinhasTipoRevisar';
import CartoesTotaisDialog from '@/components/cartoes/CartoesTotaisDialog';
import FiltrosCartoes, { FILTROS_VAZIOS } from '@/components/cartoes/FiltrosCartoes';
import ComposicaoDRECartoes from '@/components/cartoes/ComposicaoDRECartoes';

import BaixaManualButton from '@/components/shared/BaixaManualButton';
import BaixasSelecao from '@/components/baixas/BaixasSelecao';
import BaixaAcaoRegistro from '@/components/baixas/BaixaAcaoRegistro';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import '@/components/cobrancas/abasCobrancas.css';

const SEED_CARDS = [
{ nome: 'Acentra — Luiz Carlos', bandeira: 'Acentra', titular: 'Luiz Carlos', tipo: 'pessoal', dia_vencimento: 3, empresa_vinculada: 'pessoal', conta_bancaria_pagamento: 'conta pessoal LC', is_ativo: true },
{ nome: 'Sicoob — Luiz Carlos', bandeira: 'Sicoob', titular: 'Luiz Carlos', tipo: 'pessoal', dia_vencimento: 3, empresa_vinculada: 'pessoal', conta_bancaria_pagamento: 'conta pessoal LC', is_ativo: true },
{ nome: 'Acentra — KLI', bandeira: 'Acentra', titular: 'KLI Tecnologia', tipo: 'empresarial', dia_vencimento: 11, empresa_vinculada: 'KLI Tecnologia', conta_bancaria_pagamento: 'conta KLI', is_ativo: true },
{ nome: 'Acentra — Liesch', bandeira: 'Acentra', titular: 'Liesch Informática', tipo: 'empresarial', dia_vencimento: 11, empresa_vinculada: 'Liesch Informática', conta_bancaria_pagamento: 'Sicredi 37101-4', is_ativo: true },
{ nome: 'Sicoob — KLI', bandeira: 'Sicoob', titular: 'KLI Tecnologia', tipo: 'empresarial', dia_vencimento: 22, empresa_vinculada: 'KLI Tecnologia', conta_bancaria_pagamento: 'conta KLI', is_ativo: true },
{ nome: 'Sicredi — NeuralTec', bandeira: 'Sicredi', titular: 'NeuralTec Dist. Tecnologia Ltda', tipo: 'empresarial', dia_vencimento: 25, empresa_vinculada: 'NeuralTec', conta_bancaria_pagamento: 'Sicredi 36092-2', is_ativo: true },
{ nome: 'Magalu / LuizaCred', bandeira: 'Magalu', titular: 'pessoal', tipo: 'pessoal', dia_vencimento: 27, empresa_vinculada: 'pessoal', conta_bancaria_pagamento: 'Sicredi 36092-2', is_ativo: true }];


// O calendário é controlado pelo mês de VENCIMENTO da fatura, não pelo mês de referência (competência).
function mesVencimento(f) {
  return (f.data_vencimento || '').slice(0, 7) || f.mes_referencia || '';
}

// Pagamento da fatura do mês anterior (crédito no cartão) — não é despesa real, não deve entrar em totais
function isPagamentoFatura(l) {
  const desc = `${l.estabelecimento || ''} ${l.observacao || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (l.tipo_linha === 'pagamento') return true;
  // Valor negativo com texto de pagamento (ex.: "PAGAMENTO-BOLETO BANCARIO") é quitação da fatura, não compra.
  if ((l.valor || 0) < 0 && /pagamento|pagto|pgto|debito automatico|deb\.? ?automatico/.test(desc)) return true;
  return /pagamento.*fatura|pgto.*fatura|pagto.*fatura|credito.*pagamento/.test(desc);
}

// Cores das categorias vêm do vocabulário unificado (getCor)

// Estilo por bandeira/banco — cor própria de cada instituição
const BANDEIRAS = {
  Sicoob: { bar: 'bg-teal-700', icon: 'bg-teal-700 text-white', badge: 'bg-teal-100 text-teal-800', nameText: 'text-teal-800' },
  Sicredi: { bar: 'bg-green-600', icon: 'bg-green-600 text-white', badge: 'bg-green-100 text-green-800', nameText: 'text-green-700' },
  Acentra: { bar: 'bg-orange-500', icon: 'bg-orange-500 text-white', badge: 'bg-orange-100 text-orange-800', nameText: 'text-orange-700' },
  Magalu: { bar: 'bg-blue-600', icon: 'bg-blue-600 text-white', badge: 'bg-blue-100 text-blue-800', nameText: 'text-blue-700' },
  default: { bar: 'bg-slate-500', icon: 'bg-slate-600 text-white', badge: 'bg-slate-100 text-slate-700', nameText: 'text-slate-800' }
};

function CategoriaBreakdown({ lancamentos }) {
  const { opcoes: categoriaLabels } = useCadastroClassificacao('categoria');
  const validos = lancamentos.filter((l) => !l.observacao?.includes('Não faz parte') && !isPagamentoFatura(l));
  const cats = {};
  validos.forEach((l) => {
    const cat = l.categoria || 'outro';
    cats[cat] = (cats[cat] || 0) + (l.valor || 0);
  });
  const sorted = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((s, [, v]) => s + v, 0);

  return (
    <div className="mt-4 p-3 bg-muted/30 rounded-lg">
      <p className="text-xs font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
        <PieChart className="w-3.5 h-3.5" /> Gastos por Categoria
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {sorted.map(([cat, val]) =>
        <div key={cat} className="flex items-center justify-between bg-background rounded-md px-2 py-1.5 border">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${getCor('categoria', cat)}`}>
                {categoriaLabels[cat] || cat}
              </span>
            </div>
            <div className="text-right ml-1 shrink-0">
              <p className="text-xs font-bold">{formatCurrency(val)}</p>
              <p className="text-[10px] text-muted-foreground">{total > 0 ? (val / total * 100).toFixed(0) : 0}%</p>
            </div>
          </div>
        )}
      </div>
    </div>);

}

export default function Cartoes() {
  const [cartoes, setCartoes] = useState([]);
  const [faturas, setFaturas] = useState([]);
  const [lancamentos, setLancamentos] = useState([]);
  const [importBatches, setImportBatches] = useState([]);
  const [viewerFile, setViewerFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [isAnnual, setIsAnnual] = useState(false);
  const resumoFaturas = useResumoFaturas(selectedMonth, isAnnual);
  const [detalheTotal, setDetalheTotal] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [filtroDRE, setFiltroDRE] = useState('todas');
  const [aba, setAba] = useState('faturas');
  const [expandedCard, setExpandedCard] = useState(null);
  const [expandedFatura, setExpandedFatura] = useState(null);
  const [showFaturaForm, setShowFaturaForm] = useState(false);
  const [editingLanc, setEditingLanc] = useState(null);
  const classificados = useRef(new Map());
  const [faturaForm, setFaturaForm] = useState({
    conta_cartao_id: '', mes_referencia: '', data_vencimento: '',
    valor_total: '', status: 'aberta', data_pagamento: '', valor_pago: '0'
  });

  async function loadData(silent = false) {
    if (!silent) setLoading(true);
    let cards = await lerCartoesEmOrdemOriginal(base44.entities.ContaCartao);
    if (cards.length === 0) {
      await base44.entities.ContaCartao.bulkCreate(SEED_CARDS);
      cards = await lerCartoesEmOrdemOriginal(base44.entities.ContaCartao);
    }
    const [fats, lancs, batches] = await Promise.all([
    base44.entities.FaturaCartao.list('-data_vencimento', 200),
    base44.entities.LancamentoCartao.list('-data_lancamento', 1000),
    base44.entities.ImportBatch.filter({ batch_type: 'fatura_cartao' }, '-created_date', 200).catch(() => [])]
    );
    setCartoes(cards.sort((a, b) => (a.dia_vencimento || 0) - (b.dia_vencimento || 0)));
    const liquidacoes = await consultarLiquidacoes([], fats);
    setFaturas(liquidacoes.faturas);
    setLancamentos(lancs);
    setImportBatches(batches || []);
    resumoFaturas.refetch();
    if (!silent) setLoading(false);
  }

  useEffect(() => {
    loadData();
    let timer = null;
    let forcar = false;
    const pendentes = new Set();
    // Classificação feita nesta tela já foi aplicada localmente: não recarrega tudo do servidor.
    const debouncedLoad = (e) => {
      if (e?.detail?.classificacao) return;
      if (e?.type === 'update' && e.id) pendentes.add(e.id);else forcar = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        // O aviso do servidor pode chegar antes da resposta do salvamento; por isso a checagem é feita aqui.
        const soClassificacao = !forcar && [...pendentes].every((id) => Date.now() - (classificados.current.get(id) || 0) < 15000);
        pendentes.clear();forcar = false;
        if (!soClassificacao) loadData(true);
      }, 3000);
    };
    window.addEventListener('neuralfinRefresh', debouncedLoad);
    const unsubFat = base44.entities.FaturaCartao.subscribe(debouncedLoad);
    const unsubLanc = base44.entities.LancamentoCartao.subscribe(debouncedLoad);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('neuralfinRefresh', debouncedLoad);
      unsubFat();
      unsubLanc();
    };
  }, []);

  // Atualiza a classificação na tela sem recarregar tudo do servidor a cada clique.
  function patchLancamento(id, patch) {
    classificados.current.set(id, Date.now());
    setLancamentos((prev) => prev.map((l) => l.id === id ? { ...l, ...patch } : l));
  }

  async function handleFaturaSubmit(e) {
    e.preventDefault();
    await base44.entities.FaturaCartao.create({
      ...faturaForm,
      valor_total: parseFloat(faturaForm.valor_total),
      valor_pago: faturaForm.valor_pago ? parseFloat(faturaForm.valor_pago) : 0
    });
    setShowFaturaForm(false);
    setFaturaForm({ conta_cartao_id: '', mes_referencia: '', data_vencimento: '', valor_total: '', status: 'aberta', data_pagamento: '', valor_pago: '0' });
    loadData();
  }

  const monthTotals = useMemo(() => {
    const t = {};
    ALL_MONTHS.forEach((m) => {t[m] = 0;});
    faturas.forEach((f) => {
      const m = mesVencimento(f);
      if (m) t[m] = (t[m] || 0) + (f.valor_total || 0);
    });
    return t;
  }, [faturas]);

  const faturasDoMes = useMemo(() => {
    if (isAnnual) return faturas.filter((f) => mesVencimento(f).slice(0, 4) === selectedMonth.slice(0, 4));
    return faturas.filter((f) => mesVencimento(f) === selectedMonth);
  }, [faturas, selectedMonth, isAnnual]);

  const filtrosAtivos = useMemo(() => Object.keys(FILTROS_VAZIOS).some((k) => filtros[k] !== FILTROS_VAZIOS[k]), [filtros]);

  const filteredFaturas = useMemo(() => {
    if (!filtrosAtivos) return faturasDoMes;
    const porId = new Map(cartoes.map((c) => [c.id, c]));
    const de = filtros.valorDe === '' ? null : Number(filtros.valorDe);
    const ate = filtros.valorAte === '' ? null : Number(filtros.valorAte);
    return faturasDoMes.filter((f) => {
      const c = porId.get(f.conta_cartao_id) || {};
      if (filtros.bandeira !== 'todas' && c.bandeira !== filtros.bandeira) return false;
      if (filtros.tipo !== 'todos' && c.tipo !== filtros.tipo) return false;
      if (filtros.fatura !== 'todas' && (f.status || 'aberta') !== filtros.fatura) return false;
      if (filtros.pagamento !== 'todos' && situacaoFatura(f).liquidacao !== filtros.pagamento) return false;
      const valor = Number(f.valor_total || 0);
      if (de != null && valor < de) return false;
      if (ate != null && valor > ate) return false;
      return true;
    });
  }, [faturasDoMes, filtros, filtrosAtivos, cartoes]);

  // Agrupa cartões duplicados (mesmo nome criado por usuários diferentes) — soma faturas de todos os ids
  const cartoesAgrupados = useMemo(() => {
    const map = new Map();
    for (const c of cartoes) {
      const key = (c.nome || '').trim();
      if (!map.has(key)) {
        map.set(key, { ...c, ids: [c.id] });
      } else {
        map.get(key).ids.push(c.id);
      }
    }
    return Array.from(map.values()).sort((a, b) => (a.dia_vencimento || 0) - (b.dia_vencimento || 0));
  }, [cartoes]);

  // Uma peça por fatura do mês de vencimento: nenhuma fatura fica escondida atrás de outra do mesmo cartão.
  const tilesCalendario = useMemo(() => {
    const tiles = [];
    for (const c of cartoesAgrupados) {
      const faturasDoCartao = filteredFaturas.filter((f) => c.ids.includes(f.conta_cartao_id));
      if (!faturasDoCartao.length) {
        if (!filtrosAtivos) tiles.push({ cartao: c, fatura: null, dia: c.dia_vencimento || 0 });
        continue;
      }
      for (const f of faturasDoCartao) {
        tiles.push({ cartao: c, fatura: f, dia: Number((f.data_vencimento || '').slice(8, 10)) || c.dia_vencimento || 0 });
      }
    }
    return tiles.sort((a, b) => a.dia - b.dia || (a.cartao.nome || '').localeCompare(b.cartao.nome || ''));
  }, [cartoesAgrupados, filteredFaturas, filtrosAtivos]);

  // Composição: somente lançamentos das faturas que passaram pelos filtros.
  const lancamentosFiltrados = useMemo(() => {
    const ids = new Set(filteredFaturas.map((f) => f.id));
    return lancamentos.filter((l) => l.fatura_id && ids.has(l.fatura_id));
  }, [lancamentos, filteredFaturas]);

  function getCardFaturas(cardIdOrIds) {
    const ids = Array.isArray(cardIdOrIds) ? cardIdOrIds : [cardIdOrIds];
    return filteredFaturas.filter((f) => ids.includes(f.conta_cartao_id)).sort((a, b) => new Date(b.data_vencimento) - new Date(a.data_vencimento));
  }

  function getFaturaLancamentos(faturaId) {
    // Fonte única: TODOS os lançamentos da fatura no banco, sem descartar nenhum.
    // (Dedup real deve ser feito pelo botão "Deduplicar", não escondendo lançamentos aqui —
    // esconder fazia a lista "faltar" itens e não fechar com a fatura.)
    return lancamentos.
    filter((l) => l.fatura_id === faturaId).
    sort((a, b) => new Date(a.data_lancamento) - new Date(b.data_lancamento));
  }

  // Documento da fatura = exatamente o lote que a gerou. Sem lote identificado, nenhum arquivo é exibido
  // (nada de aproximar por cartão/valor — isso vinculava o PDF de outra fatura).
  function getFaturaArquivo(fat) {
    if (!fat.import_batch_id) return null;
    const b = importBatches.find((x) => x.id === fat.import_batch_id);
    if (!b) return null;
    const arquivo = arquivoDoLote(b);
    if (!arquivo.uri && !arquivo.url) return null;
    return { ...arquivo, nome: b.file_name || '' };
  }

  async function abrirArquivo(arquivo, titulo) {
    const url = arquivo.uri ? (await base44.integrations.Core.CreateFileSignedUrl({ file_uri: arquivo.uri, expires_in: 3600 })).signed_url : arquivo.url;
    setViewerFile({ url, titulo, nome: arquivo.nome });
  }

  function getLatestFatura(cardIdOrIds) {
    return getCardFaturas(cardIdOrIds)[0] || null;
  }

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>);


  // A obrigação é o total informado da fatura. Sua composição é conferida separadamente, sem substituir históricos.
  const totalMes = resumoFaturas.data?.total ?? null;
  const totalPagoMes = resumoFaturas.data?.pago ?? null;
  const saldoFaturas = resumoFaturas.data?.saldo ?? null;
  const resumoValor = (valor) => valor == null ? resumoFaturas.isError ? 'Indisponível' : 'Consultando...' : formatCurrency(valor);

  return (
    <div className="lg:px-6 lg:py-6 max-w-[1600px] mx-auto px-4 py-1">
      <PageHeader title="Cartões de Crédito" subtitle={`${cartoesAgrupados.length} cartões cadastrados`}>
        <BotaoImportar tipo="fatura_cartao" />
        <MonthNavigator
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          isAnnual={isAnnual}
          onToggleAnnual={() => setIsAnnual(!isAnnual)}
          monthTotals={monthTotals} />
        
        <DeduplicarCartoesButton onDone={loadData} />
        <ReparoCartoesButton onComplete={loadData} />
        <BaixaManualButton registros={filteredFaturas.map((f) => ({ tipo: 'FaturaCartao', id: f.id, descricao: `Fatura ${f.mes_referencia} · ${formatCurrency(f.valor_total)}` }))} onSaved={() => loadData(true)}>Baixar / conciliar</BaixaManualButton>
        <Button onClick={() => setShowFaturaForm(true)} className="gap-2 hidden"><Plus className="w-4 h-4" /> Nova Fatura</Button>
      </PageHeader>

      <Tabs value={aba} onValueChange={setAba} className="mb-5">
        <TabsList className="abas-cobrancas" aria-label="Abas de cartões">
          <TabsTrigger value="faturas" className="aba-cobrancas">Faturas</TabsTrigger>
          <TabsTrigger value="revisao" className="aba-cobrancas">Revisão de classificação</TabsTrigger>
        </TabsList>
      </Tabs>

      {aba === 'revisao' ? <RevisaoHistoricoCartoes mes={selectedMonth} anual={isAnnual} /> : <>
      <RevisaoObrasFaturas faturas={filteredFaturas} onSaved={() => loadData(true)} />
      <LinhasTipoRevisar onSaved={() => loadData(true)} />
      {/* Resumo do mês */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <button type="button" className="text-left" onClick={() => setDetalheTotal('total')} aria-label="Ver lançamentos de todas as faturas"><GradientCard title="Total Faturas" value={resumoValor(totalMes)} sub={`${resumoFaturas.data?.quantidade ?? '…'} faturas · Ver lançamentos`} icon={CreditCard} gradient="purple" /></button>
        <button type="button" className="text-left" onClick={() => setDetalheTotal('pago')} aria-label="Ver lançamentos de faturas com pagamento"><GradientCard title="Total Pago" value={resumoValor(totalPagoMes)} sub="Ver faturas com pagamento registrado" icon={DollarSign} gradient="green" /></button>
        <button type="button" className="text-left" onClick={() => setDetalheTotal('aberto')} aria-label="Ver lançamentos de faturas a pagar"><GradientCard title="A Pagar" value={resumoValor(saldoFaturas)} sub="Ver lançamentos das faturas com saldo" icon={AlertCircle} gradient="orange" /></button>
        <button type="button" className="text-left" onClick={() => setDetalheTotal('ativos')} aria-label="Ver lançamentos dos cartões ativos"><GradientCard title="Cartões Ativos" value={cartoes.filter((c) => c.is_ativo).length} sub={`${cartoes.length} cadastrados · Ver lançamentos`} icon={CreditCard} gradient="blue" /></button>
      </div>

      <p className="mb-5 text-xs text-muted-foreground hidden">Clique nos totais para investigar e comparar lançamentos e documentos. Abra uma fatura no calendário para editar e acessar as ações de pagamento. Documento vinculado identifica a compra ou despesa; não significa que a fatura foi paga. O calendário é controlado pelo mês de vencimento: cada fatura aparece na sua própria data, mesmo quando o mês de referência é diferente.</p>

      {detalheTotal && <CartoesTotaisDialog key={`${detalheTotal}-${selectedMonth}-${isAnnual}`} modo={detalheTotal} mes={selectedMonth} anual={isAnnual} fechar={() => setDetalheTotal(null)} />}

      <FiltrosCartoes filtros={filtros} onChange={setFiltros} cartoes={cartoes} filtradas={filteredFaturas.length} total={faturasDoMes.length} dre={filtroDRE} onDre={setFiltroDRE} />

      {/* Calendário de Vencimentos — cada tópico com o círculo do dia no topo e o card do cartão logo abaixo */}
      <div className="bg-card rounded-xl border p-5 mb-6">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
          <Calendar className="w-4 h-4" /> Calendário de Vencimentos
        </p>
        {tilesCalendario.length === 0 &&
          <p className="text-sm text-muted-foreground py-2">{filtrosAtivos ? 'Nenhuma fatura corresponde aos filtros.' : 'Nenhuma fatura neste período.'}</p>
          }
        <div className="flex flex-wrap gap-3 items-start">
          {tilesCalendario.map(({ cartao: c, fatura: f }) => {
              const arquivo = f ? getFaturaArquivo(f) : null;
              const faturasCount = filteredFaturas.filter((x) => c.ids.includes(x.conta_cartao_id)).length;
              const aberto = expandedCard === c.id && (f ? expandedFatura === f.id : !expandedFatura);
              return (
                <CartaoCalendarioCard
                  key={f ? f.id : c.id}
                  cartao={c}
                  fatura={f}
                  arquivo={arquivo}
                  semFaturaTexto={isAnnual ? `Sem fatura em ${selectedMonth.slice(0, 4)}` : `Sem fatura em ${selectedMonth}`}
                  faturasCount={faturasCount}
                  isExpanded={aberto}
                  onToggle={() => {
                    if (aberto) {
                      setExpandedCard(null);
                      setExpandedFatura(null);
                    } else {
                      setExpandedCard(c.id);
                      setExpandedFatura(f ? f.id : null);
                    }
                  }}
                  onViewFile={abrirArquivo} />);
            })}
        </div>
      </div>

      <ConciliacaoComprasCartao mes={selectedMonth} anual={isAnnual} />

      {/* Conciliação */}
      {filteredFaturas.length > 0 &&
        <ConciliacaoCartoes
          lancamentos={lancamentosFiltrados}
          selectedMonth={selectedMonth}
          isAnnual={isAnnual}
          totalFaturas={totalMes} />

        }

      {filteredFaturas.length > 0 &&
        <ComposicaoDRECartoes mes={selectedMonth} isAnnual={isAnnual} lancamentos={lancamentosFiltrados}
        filtroDRE={filtroDRE} onFiltroDRE={setFiltroDRE} onReload={() => loadData(true)} onPatch={patchLancamento} />
        }

      {/* Painel expandido — largura total na quebra abaixo */}
      {expandedCard && (() => {
          const c = cartoesAgrupados.find((x) => x.id === expandedCard);
          if (!c) return null;
          const cardFaturas = getCardFaturas(c.ids);
          return (
            <BaixasSelecao registros={cardFaturas.map((f) => ({ tipo: 'FaturaCartao', id: f.id, descricao: `${c.nome} · ${f.mes_referencia}` }))} onSaved={() => loadData(true)}>
          <div className="mt-4 bg-card rounded-xl border overflow-hidden">
            <div className="px-4 py-2.5 border-b bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <CreditCard className="w-4 h-4 text-primary shrink-0" />
                <span className="text-sm font-bold truncate">{c.nome}</span>
                <span className="text-[10px] text-muted-foreground truncate">{c.bandeira} · dia {c.dia_vencimento} · {c.conta_bancaria_pagamento}</span>
              </div>
              <button
                    onClick={() => {setExpandedCard(null);setExpandedFatura(null);}}
                    className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-muted">
                
                Fechar ✕
              </button>
            </div>
            <div className="bg-muted/10">
              {cardFaturas.length === 0 ?
                  <p className="px-6 py-4 text-sm text-muted-foreground">Nenhuma fatura cadastrada</p> :

                  cardFaturas.map((fat) => {
                    const fatLancs = getFaturaLancamentos(fat.id);
                    const isFatExpanded = expandedFatura === fat.id;
                    const pagamentos = fatLancs.filter((l) => isPagamentoFatura(l));
                    const validos = fatLancs.filter((l) => !l.observacao?.includes('Não faz parte') && !isPagamentoFatura(l));
                    const despesasParaTabela = fatLancs.filter((l) => !isPagamentoFatura(l));
                    const totalEmp = validos.filter((l) => l.natureza === 'empresarial').reduce((s, l) => s + (l.valor || 0), 0);
                    const totalPes = validos.filter((l) => l.natureza === 'pessoal').reduce((s, l) => s + (l.valor || 0), 0);
                    const totalPagamentos = pagamentos.reduce((s, l) => s + (l.valor || 0), 0);
                    // Total devido não é recalculado pela lista de composição.
                    const totalFaturaReal = Number(fat.valor_total || 0);
                    const liquidacao = situacaoFatura(fat);

                    return (
                      <div key={fat.id} className="border-b last:border-b-0">
                      <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setExpandedFatura(isFatExpanded ? null : fat.id)}
                          onKeyDown={(e) => {if (e.key === 'Enter' || e.key === ' ') {e.preventDefault();setExpandedFatura(isFatExpanded ? null : fat.id);}}}
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted/40 text-left transition-colors cursor-pointer">
                        <div className="flex-1 flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold">{fat.mes_referencia}</span>
                          <span className="text-[10px] font-semibold text-muted-foreground">{liquidacao.liquidacao} · {liquidacao.temporal}{liquidacao.inconsistencia_historica ? ' · Revisar histórico' : ''}</span>
                          <span className="text-[10px] text-muted-foreground">Venc. {formatDate(fat.data_vencimento)}</span>
                          {fatLancs.length > 0 && <span className="text-[10px] text-muted-foreground">{fatLancs.length} lanç.</span>}
                          {(() => {
                              const arq = getFaturaArquivo(fat);
                              if (!arq) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {e.stopPropagation();abrirArquivo(arq, `${c.nome} — ${fat.mes_referencia}`);}}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 hover:bg-blue-200 transition-colors"
                                  title="Ver fatura original importada">
                                <FileImage className="w-3 h-3" /> Ver original
                              </button>);

                            })()}
                          <ReanalisarFaturaButton faturaId={fat.id} titulo={`${c.nome} — ${fat.mes_referencia}`} />
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-bold">{formatCurrency(totalFaturaReal)}</span>
                          {fat.valor_pago > 0 && <p className="text-[10px] text-green-600 leading-tight">Pago: {formatCurrency(fat.valor_pago)}</p>}
                        </div>
                        {isFatExpanded ? <ChevronUp className="w-3 h-3 text-muted-foreground" /> : <ChevronDown className="w-3 h-3 text-muted-foreground" />}
                      </div>

                      {isFatExpanded &&
                        <div className="px-3 pb-3 bg-background">
                          <div className="flex flex-wrap items-center gap-3 py-3">
                            <BaixaAcaoRegistro entidade="FaturaCartao" registroId={fat.id} descricao={`${c.nome} · ${fat.mes_referencia}`} onSaved={() => loadData(true)} />
                            <span className="text-xs text-muted-foreground">{liquidacao.liquidacao} · Saldo: {formatCurrency(liquidacao.saldo)} · Pago considerado: {formatCurrency(liquidacao.valor_pago)}</span>
                          </div>
                          <FaturaSeparacao faturaId={fat.id} versao={fat.updated_date} />
                          {fatLancs.length === 0 ?
                          <p className="text-xs text-muted-foreground py-2">Nenhum lançamento cadastrado</p> :

                          <>
                              <div className="flex gap-1.5 mt-2 mb-2">
                                <div className="bg-blue-50 border border-blue-100 rounded px-2 py-1 text-[10px] flex-1">
                                  <p className="text-blue-600 font-semibold">Empresarial</p>
                                  <p className="font-bold text-blue-800 text-xs">{formatCurrency(totalEmp)}</p>
                                </div>
                                <div className="bg-purple-50 border border-purple-100 rounded px-2 py-1 text-[10px] flex-1">
                                  <p className="text-purple-600 font-semibold">Pessoal</p>
                                  <p className="font-bold text-purple-800 text-xs">{formatCurrency(totalPes)}</p>
                                </div>
                                <div className="bg-muted border rounded px-2 py-1 text-[10px] flex-1">
                                  <p className="text-muted-foreground font-semibold">Total</p>
                                  <p className="font-bold text-xs">{formatCurrency(totalFaturaReal)}</p>
                                </div>
                              </div>

                              <CategoriaBreakdown lancamentos={validos} />

                              <div className="mt-4">
                                <LancamentosEditableTable lancamentos={despesasParaTabela} onReload={() => loadData(true)} onPatch={patchLancamento} />
                              </div>

                              {pagamentos.length > 0 &&
                            <div className="mt-4 pt-3 border-t border-dashed">
                                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                                    Pagamentos informativos no cartão · não comprovam baixa bancária
                                  </p>
                                  <table className="w-full text-xs text-muted-foreground/70">
                                    <tbody>
                                      {pagamentos.map((l) =>
                                  <tr key={l.id} className="border-b last:border-b-0">
                                          <td className="py-1 whitespace-nowrap w-24">{formatDate(l.data_lancamento)}</td>
                                          <td className="py-1 italic" title={l.estabelecimento}>{l.estabelecimento}</td>
                                          <td className="py-1 text-right tabular-nums">{formatCurrency(l.valor)}</td>
                                        </tr>
                                  )}
                                      <tr>
                                        <td colSpan={2} className="py-1.5 text-right font-semibold uppercase text-[10px] tracking-wider">Total pagamentos</td>
                                        <td className="py-1.5 text-right font-bold tabular-nums">{formatCurrency(totalPagamentos)}</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                            }
                            </>
                          }
                        </div>
                        }
                    </div>);

                  })
                  }
            </div>
          </div></BaixasSelecao>);

        })()}
      </>}

      <FaturaImageViewer
        open={!!viewerFile}
        onOpenChange={(v) => {if (!v) setViewerFile(null);}}
        fileUrl={viewerFile?.url}
        nome={viewerFile?.nome}
        titulo={viewerFile?.titulo} />
      

      {/* Fatura Form */}
      <Dialog open={showFaturaForm} onOpenChange={setShowFaturaForm}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Nova Fatura</DialogTitle></DialogHeader>
          <form onSubmit={handleFaturaSubmit} className="space-y-4">
            <div>
              <Label>Cartão</Label>
              <Select value={faturaForm.conta_cartao_id} onValueChange={(v) => setFaturaForm({ ...faturaForm, conta_cartao_id: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>{cartoes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Mês Referência</Label><Input placeholder="2026-03" value={faturaForm.mes_referencia} onChange={(e) => setFaturaForm({ ...faturaForm, mes_referencia: e.target.value })} required /></div>
              <div><Label>Data Vencimento</Label><Input type="date" value={faturaForm.data_vencimento} onChange={(e) => setFaturaForm({ ...faturaForm, data_vencimento: e.target.value })} required /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Valor Total</Label><Input type="number" step="0.01" value={faturaForm.valor_total} onChange={(e) => setFaturaForm({ ...faturaForm, valor_total: e.target.value })} required /></div>
              <div>
                <Label>Status</Label>
                <Select value={faturaForm.status} onValueChange={(v) => setFaturaForm({ ...faturaForm, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aberta">Aberta</SelectItem>
                    <SelectItem value="paga_total">Paga Total</SelectItem>
                    <SelectItem value="vencida">Vencida</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Data Pagamento</Label><Input type="date" value={faturaForm.data_pagamento} onChange={(e) => setFaturaForm({ ...faturaForm, data_pagamento: e.target.value })} /></div>
              <div><Label>Valor Pago</Label><Input type="number" step="0.01" value={faturaForm.valor_pago} onChange={(e) => setFaturaForm({ ...faturaForm, valor_pago: e.target.value })} /></div>
            </div>
            <Button type="submit" className="w-full">Salvar Fatura</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>);

}