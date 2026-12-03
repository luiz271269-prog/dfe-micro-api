import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { conciliarSaquesPedidos } from '@/functions/conciliarSaquesPedidos';

const CHAVE = ['saques-pedidos', '2026-01', '2026-11'];
const chamar = async payload => {
  const r = await conciliarSaquesPedidos({ inicio: '2026-01', fim: '2026-11', ...payload });
  if (r.data?.error) throw new Error(r.data.error);
  return r.data;
};

export default function useSaquesPedidos() {
  const qc = useQueryClient();
  const simulacao = useQuery({ queryKey: CHAVE, queryFn: () => chamar({ acao: 'simular' }) });
  const atualizar = () => qc.invalidateQueries({ queryKey: CHAVE });
  const aplicar = useMutation({ mutationFn: () => chamar({ acao: 'aplicar' }), onSuccess: atualizar });
  const cambio = useMutation({ mutationFn: dados => chamar({ acao: 'informar_cambio', ...dados }), onSuccess: atualizar });
  return { simulacao, aplicar, cambio };
}