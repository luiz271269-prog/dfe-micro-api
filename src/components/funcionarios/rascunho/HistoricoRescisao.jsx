import { formatCurrency, formatDate } from '@/lib/formatters';

export default function HistoricoRescisao({ historico, saldoConferido, avisoSemProjecao }) {
  const h = historico;
  return <div className="space-y-1 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
    <p className="font-semibold">Conferência com a contabilidade</p>
    {!h && <p>Histórico ainda não conferido para este desligamento.</p>}
    {h && <><p>{h.ferias} registro(s) de férias iniciadas até o desligamento; {h.comprovantes} com documento anexado. {h.ultimaFerias && `Último início registrado: ${formatDate(h.ultimaFerias)}.`}</p>
      {h.ferias === 0 && <p>Sem registros de férias no período. Isso não comprova que os dias estejam pendentes ou em dobro.</p>}
      <p>{h.mesesMedia}/12 competências sem duplicidade na média de variáveis. {h.mesesMedia < 12 && 'Histórico incompleto: confira os holerites.'} {h.duplicadas > 0 && 'Competências duplicadas foram excluídas.'}</p>
      {h.media != null && <p>Média de comissão e horas extras no histórico: {formatCurrency(h.media)}.</p>}
      {h.banco === 0 ? <p>Sem lançamentos de banco de horas no período. Confirme o saldo antes de aplicar descontos.</p> : <p>Banco de horas: {h.saldoBanco} h em {h.banco} lançamento(s). Confira se o saldo está completo.</p>}</>}
    <p>{saldoConferido ? 'Saldo de férias informado no rascunho; mantenha os comprovantes como referência.' : 'Confirme os dias de férias pendentes e em dobro com recibos e períodos aquisitivos, inclusive se o saldo for zero.'}</p>
    {avisoSemProjecao && <p>Sem data projetada informada, os avos usam a data de desligamento.</p>}
    <p>FGTS, adiantamentos e descontos legais devem ser conferidos na memória da contabilidade. Esta é uma estimativa, não um valor para pagamento.</p>
  </div>;
}