import { useLocation, useNavigate } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Mesmo caminho do cartão de importação: abre a tela Importar Documentos já no tipo,
// e guarda a rota de origem para voltar depois de concluir.
const ROTULOS = {
  relatorio_vendas_detalhado: 'Importar relatório de vendas',
  relatorio_nfs: 'Importar NFes emitidas',
  boletos_liquidados: 'Importar boletos liquidados',
  fatura_cartao: 'Importar fatura de cartão',
  extrato_bancario: 'Importar extrato bancário',
  folha_pagamento: 'Importar folha de pagamento',
  obra_reforma: 'Importar obra e reforma',
  despesas_operacionais: 'Importar despesas operacionais',
  compras_fornecedor: 'Importar compras por fornecedor',
  dda_boletos: 'Importar DDA / boletos a vencer',
};

export default function BotaoImportar({ tipo, rotulo }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-2"
      onClick={() => navigate(`/importar?tipo=${tipo}&retorno=${encodeURIComponent(location.pathname)}`)}>
      <Upload className="w-3.5 h-3.5" /> {rotulo || ROTULOS[tipo] || 'Importar arquivo'}
    </Button>
  );
}