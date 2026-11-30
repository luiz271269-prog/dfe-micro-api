import PageHeader from '../components/shared/PageHeader';
import BotaoImportar from '@/components/importar/BotaoImportar';
import ContasAPagarPanel from '../components/contas-pagar/ContasAPagarPanel';
import SugestoesConciliacaoBanner from '../components/contas-pagar/SugestoesConciliacaoBanner';

export default function ContasAPagar() {
  return (
    <div className="p-4 lg:px-6 lg:py-6 max-w-[1600px] mx-auto">
      <PageHeader title="Contas a Pagar" subtitle="Visão consolidada: despesas, tributos, folha e faturas de cartão">
        <BotaoImportar tipo="dda_boletos" />
      </PageHeader>
      <ContasAPagarPanel />
      <SugestoesConciliacaoBanner />
    </div>
  );
}