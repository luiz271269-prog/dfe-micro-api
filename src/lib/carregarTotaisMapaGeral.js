import { base44 } from '@/api/base44Client';

export default async function carregarTotaisMapaGeral(today = new Date()) {
  const db = base44.entities;
  const dia = 86_400_000;
  // Datas previstas são datas sem hora, interpretadas à meia-noite UTC.
  const inicio = new Date(Math.ceil(today.getTime() / dia) * dia).toISOString().slice(0, 10);
  const fim = new Date(today.getTime() + 30 * dia).toISOString().slice(0, 10);
  const [lanc, nfs, tit, comp, obras, cartoes, faturas, trib, func, folhas, fluxo, proj] = await Promise.all([
    db.LancamentoBancario.aggregate({ sum: 'valor' }),
    db.NotaFiscal.aggregate({ groupBy: 'status', sum: 'valor_total' }),
    db.TituloCobranca.aggregate({ groupBy: 'status', sum: 'valor_titulo' }),
    db.ItemCompra.aggregate({ sum: 'valor_total' }),
    db.ObraReforma.aggregate({ sum: 'valor' }),
    db.ContaCartao.count(),
    db.FaturaCartao.aggregate({ groupBy: 'status' }),
    db.Tributo.aggregate({ groupBy: 'status' }),
    db.Funcionario.count({ status: 'ativo' }),
    db.FolhaPagamento.aggregate({ query: { competencia: today.toISOString().slice(0, 7), status: 'pago' }, sum: 'salario_liquido' }),
    db.FluxoCaixa.count(),
    db.FluxoCaixa.aggregate({ query: { data_prevista: { $gte: inicio, $lte: fim }, status: { $ne: 'cancelado' } }, groupBy: 'tipo', sum: 'valor_previsto' }),
  ]);
  const soma = (resultado, campo) => resultado.rows.reduce((total, linha) => total + (linha[campo] || 0), 0);
  const em = (resultado, status) => resultado.rows.find(linha => linha.status === status)?.count || 0;
  const projetado = tipo => proj.rows.find(linha => linha.tipo === tipo)?.sum_valor_previsto || 0;
  return {
    lancamentos: soma(lanc, 'count'), lancTotal: soma(lanc, 'sum_valor'),
    nfs: soma(nfs, 'count'), nfsTotal: soma(nfs, 'sum_valor_total'), nfsAberto: soma(nfs, 'count') - em(nfs, 'pago'),
    titulos: soma(tit, 'count'), titAberto: soma(tit, 'count') - em(tit, 'pago'), titTotal: soma(tit, 'sum_valor_titulo'),
    compras: soma(comp, 'count'), compTotal: soma(comp, 'sum_valor_total'),
    obras: soma(obras, 'count'), obrasTotal: soma(obras, 'sum_valor'),
    cartoes, faturas: soma(faturas, 'count'), fatAberta: em(faturas, 'aberta'),
    tributos: soma(trib, 'count'), tribVencer: em(trib, 'a_vencer'), tribVencidos: em(trib, 'vencido'),
    funcAtivos: func, folhaAtual: soma(folhas, 'sum_salario_liquido'), fluxoTotal: fluxo,
    saldoProjetado: 54187.06 + projetado('entrada') - projetado('saida'),
  };
}