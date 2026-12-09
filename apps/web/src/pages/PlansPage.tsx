import { AppPageHeader } from '@/layouts/AppLayout';
import { HomePricingSection } from '@/components/marketing/HomePricingSection';
import { getAuthRole } from '@/utils/auth';
import { Link } from 'react-router-dom';

export default function PlansPage() {
  const role = getAuthRole();
  return (
    <div className="-mx-0">
      <AppPageHeader
        title="Planos"
        description="Escolha o pacote da organização. A liberação da cota continua com o administrador."
      />
      {role === 'ADMIN' && (
        <p className="mb-4 font-display text-sm text-white/70">
          Para liberar cotas depois do pagamento, use{' '}
          <Link to="/admin/planos" className="text-liga-blue hover:underline">
            Liberar planos
          </Link>
          .
        </p>
      )}
      <div className="-mx-6 lg:-mx-0">
        <HomePricingSection />
      </div>
    </div>
  );
}
