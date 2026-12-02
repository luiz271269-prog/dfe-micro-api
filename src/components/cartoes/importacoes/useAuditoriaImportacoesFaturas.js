import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { arquivoDoLote } from '@/lib/papelImportacao';
import consultarCartoesDasFaturas from '@/lib/consultarCartoesDasFaturas';
import { motivoDoLote, ORDEM_LOTE } from '@/components/cartoes/importacoes/rotulosImportacao';

const comoLista = (r) => (Array.isArray(r) ? r : r?.items || []);

// Documento da fatura = exatamente o lote que a gerou (mesma regra do card do cartão).
function documentoDoLote(lote) {
  if (!lote) return null;
  const arquivo = arquivoDoLote(lote);
  return arquivo.uri || arquivo.url ? arquivo : null;
}

const porVencimento = (a, b) =>
  String(b.fatura.data_vencimento || '').localeCompare(String(a.fatura.data_vencimento || ''));

export default function useAuditoriaImportacoesFaturas(refresh) {
  const [estado, setEstado] = useState({ carregando: true, erro: null, aplicadas: [], pendencias: null, resumo: null });

  useEffect(() => {
    let ativo = true;
    setEstado((e) => ({ ...e, carregando: true, erro: null }));
    (async () => {
      try {
        const [faturas, lotes, contagem] = await Promise.all([
          base44.entities.FaturaCartao.list('-data_vencimento', 300),
          base44.entities.ImportBatch.filter({ batch_type: 'fatura_cartao' }, '-created_date', 300),
          base44.entities.LancamentoCartao.aggregate({ groupBy: 'fatura_id' }),
        ]);
        const listaFaturas = comoLista(faturas);
        const listaLotes = comoLista(lotes);
        const cartoes = await consultarCartoesDasFaturas(listaFaturas);
        const mapaCartoes = new Map(cartoes.map((c) => [c.id, c]));
        const mapaLotes = new Map(listaLotes.map((b) => [b.id, b]));
        const lancamentos = new Map((contagem.rows || []).map((r) => [r.fatura_id, r.count]));

        const aplicadas = [];
        const faturasSemVinculo = [];
        const faturasSemCartao = [];
        const faturasLoteSemArquivo = [];

        for (const fatura of listaFaturas) {
          const cartao = mapaCartoes.get(fatura.conta_cartao_id) || null;
          const lote = fatura.import_batch_id ? mapaLotes.get(fatura.import_batch_id) || null : null;
          const arquivo = documentoDoLote(lote);
          const item = { fatura, cartao, lote, arquivo, lancamentos: lancamentos.get(fatura.id) || 0 };
          if (!cartao) faturasSemCartao.push(item);
          else if (lote && arquivo) aplicadas.push(item);
          else if (lote) faturasLoteSemArquivo.push(item);
          else faturasSemVinculo.push(item);
        }
        aplicadas.sort(porVencimento);
        faturasSemVinculo.sort(porVencimento);
        faturasLoteSemArquivo.sort(porVencimento);
        faturasSemCartao.sort(porVencimento);

        const lotesUsados = new Set(listaFaturas.map((f) => f.import_batch_id).filter(Boolean));
        const lotesSemFatura = listaLotes
          .filter((b) => !lotesUsados.has(b.id))
          .map((batch) => ({ batch, motivo: motivoDoLote(batch) }))
          .sort((a, b) =>
            ORDEM_LOTE.indexOf(a.motivo) - ORDEM_LOTE.indexOf(b.motivo) ||
            String(b.batch.created_date).localeCompare(String(a.batch.created_date)));

        const grupos = new Map();
        for (const batch of listaLotes) {
          const chave = batch.file_hash || `nome:${(batch.file_name || '').trim().toLowerCase()}`;
          if (!chave || chave === 'nome:') continue;
          if (!grupos.has(chave)) grupos.set(chave, []);
          grupos.get(chave).push(batch);
        }
        const arquivosRepetidos = [...grupos.values()]
          .filter((g) => g.length > 1)
          .map((g) => ({
            nome: g[0].file_name || 'Arquivo sem nome',
            lotes: [...g].sort((a, b) => String(a.created_date).localeCompare(String(b.created_date))),
          }));

        const porCartaoMes = new Map();
        const porMesValor = new Map();
        for (const f of listaFaturas) {
          if (f.conta_cartao_id) {
            const k = `${f.conta_cartao_id}|${f.mes_referencia}`;
            porCartaoMes.set(k, [...(porCartaoMes.get(k) || []), f]);
          }
          if (Number(f.valor_total) > 0) {
            const k = `${f.mes_referencia}|${Number(f.valor_total).toFixed(2)}|${String(f.data_vencimento || '').slice(0, 10)}`;
            porMesValor.set(k, [...(porMesValor.get(k) || []), f]);
          }
        }
        const faturasDuplicadas = [];
        for (const [k, grupo] of porCartaoMes) {
          if (grupo.length > 1) faturasDuplicadas.push({ chave: `mesmo cartão e mês (${k.split('|')[1]})`, faturas: grupo });
        }
        for (const grupo of porMesValor.values()) {
          const cartoesDistintos = new Set(grupo.map((f) => f.conta_cartao_id).filter(Boolean));
          if (grupo.length > 1 && cartoesDistintos.size > 1) {
            faturasDuplicadas.push({ chave: `mesma fatura em cartões diferentes (${grupo[0].mes_referencia})`, faturas: grupo });
          }
        }

        if (!ativo) return;
        setEstado({
          carregando: false,
          erro: null,
          aplicadas,
          pendencias: { faturasSemVinculo, faturasSemCartao, faturasLoteSemArquivo, lotesSemFatura, arquivosRepetidos, faturasDuplicadas },
          resumo: {
            faturas: listaFaturas.length,
            aplicadas: aplicadas.length,
            semVinculo: faturasSemVinculo.length + faturasLoteSemArquivo.length + faturasSemCartao.length,
            lotes: listaLotes.length,
            lotesSemFatura: lotesSemFatura.length,
            arquivosRepetidos: arquivosRepetidos.length,
          },
        });
      } catch (e) {
        if (ativo) setEstado({ carregando: false, erro: e.message, aplicadas: [], pendencias: null, resumo: null });
      }
    })();
    return () => { ativo = false; };
  }, [refresh]);

  return estado;
}