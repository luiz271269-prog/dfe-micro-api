import { useMemo } from 'react';
import useCadastroClassificacao from '@/hooks/useCadastroClassificacao';

// Opções válidas de categoria, quem comprou e tipo de compra para a revisão da fatura.
export default function useOpcoesClassificacaoFatura() {
  const categoria = useCadastroClassificacao('categoria');
  const origem = useCadastroClassificacao('origem');
  const tipo = useCadastroClassificacao('tipo');
  return useMemo(
    () => ({ categoria: categoria.opcoes, origem: origem.opcoes, tipo: tipo.opcoes, carregando: categoria.isLoading }),
    [categoria.opcoes, origem.opcoes, tipo.opcoes, categoria.isLoading]
  );
}