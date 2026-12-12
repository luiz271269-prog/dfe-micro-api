import { useEffect, useState } from 'react';
import { RefreshCw, ShoppingCart } from 'lucide-react';
import { buscarComprasCentral } from '@/functions/buscarComprasCentral';
import { Button } from '@/components/ui/button';
import ComprasTitulosTable from '@/components/compras/ComprasTitulosTable';

import AplicarCompras from '@/components/compras/AplicarCompras';

export default function ComprasPortalCotacao({ onAplicado, onPedidos, onResumo, selectedMonth, isAnnual = false, filtroPagamento = 'all' }) {
  const [estado, setEstado] = useState({ loading: true, data: null, erro: '' });
  async function carregar(ativo = () => true) {
    setEstado({ loading: true, data: null, erro: '' });
    onResumo?.({ loading: true });
    try {
      const { data } = await buscarComprasCentral({ ...(selectedMonth ? { mes: selectedMonth, anual: isAnnual } : {}), forma_pagamento: filtroPagamento });
      if (!ativo()) return;
      const erro = data?.ok ? '' : data?.motivo || 'Não foi possível ler o portal.';
      setEstado({ loading: false, data: data?.ok ? data : null, erro });
      onPedidos?.(data?.ok ? data.pedidos_referencias || [] : []);
      onResumo?.(data?.ok ? data.resumo : { erro });
    } catch (error) {
      if (!ativo()) return;
      const erro = error.response?.data?.motivo || (error.response?.status === 403 ? 'A consulta de pedidos é restrita a administradores (HTTP 403).' : 'Não foi possível consultar o portal. Tente atualizar novamente.');
      setEstado({ loading: false, data: null, erro });
      onResumo?.({ erro });
      onPedidos?.([]);
    }
  }
  useEffect(() => { let ativo = true; carregar(() => ativo); return () => { ativo = false; }; }, [selectedMonth, isAnnual, filtroPagamento]);
  const documentos = estado.data?.documentos || [];
  return <section className="bg-card rounded-xl border overflow-hidden mb-6">
    <header className="flex flex-wrap items-center gap-2 px-4 py-3 border-b bg-muted/30">
      <ShoppingCart className="w-4 h-4 text-primary" /><h2 className="text-sm font-bold">Contas a pagar do Portal de Cotação</h2>
      {estado.data && <span className="text-xs text-muted-foreground">{documentos.length} títulos em aberto</span>}
      <Button variant="ghost" size="sm" className="ml-auto" onClick={() => carregar()} disabled={estado.loading}><RefreshCw className={`w-3.5 h-3.5 ${estado.loading ? 'animate-spin' : ''}`} /> Atualizar</Button>
      {onAplicado && <AplicarCompras onDone={() => { onAplicado(); carregar(); }} />}
    </header>
    <p className="px-4 py-2 text-xs text-muted-foreground">Período e totais pela data de criação da ordem no sistema de origem, incluindo suas parcelas em aberto mesmo com vencimento em outros meses. Consulta somente leitura; rateios e datas futuras são previsões. Pagamento informado na origem não confirma baixa no financeiro.</p>
    {estado.erro && <p role="alert" className="m-4 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">{estado.erro}</p>}
    {!estado.erro && <ComprasTitulosTable documentos={documentos} loading={estado.loading} embedded somenteLeitura resumo={estado.data?.resumo_filtrado} />}
  </section>;
}