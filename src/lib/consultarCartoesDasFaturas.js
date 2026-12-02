import { base44 } from '@/api/base44Client';
import { lerPaginasRegistros } from '@/lib/lerPaginasRegistros';

export default async function consultarCartoesDasFaturas(faturas, fields) {
  const ids = [...new Set(faturas.map(fatura => fatura.conta_cartao_id).filter(Boolean))];
  const consultas = [];
  for (let i = 0; i < ids.length; i += 100) {
    const query = { id: { $in: ids.slice(i, i + 100) } };
    consultas.push(lerPaginasRegistros(options => base44.entities.ContaCartao.filter(query, { ...options, ...(fields ? { fields } : {}) })));
  }
  return (await Promise.all(consultas)).flat();
}