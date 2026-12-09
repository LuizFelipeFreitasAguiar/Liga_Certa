import { Navigate } from 'react-router-dom';
import { MarketingHeader, HeroBackground } from '@/components/layout/MarketingLayout';
import { HomeHeroSection } from '@/components/marketing/HomeHeroSection';
import { HomeFeaturesSection } from '@/components/marketing/HomeFeaturesSection';
import { HomePricingSection } from '@/components/marketing/HomePricingSection';
import { HomeContactSection } from '@/components/marketing/HomeContactSection';
import { HomeFooterSection } from '@/components/marketing/HomeFooterSection';
import { isAuthenticated, mustChangePassword } from '@/utils/auth';

export default function HomePage() {
  if (isAuthenticated()) {
    return <Navigate to={mustChangePassword() ? '/change-password' : '/dashboard'} replace />;
  }

  return (
    <div className="min-h-screen bg-liga-navy">
      <HeroBackground>
        <MarketingHeader />
        <HomeHeroSection />
      </HeroBackground>

      <HomeFeaturesSection />
      <HomePricingSection />
      <HomeContactSection />
      <HomeFooterSection />
    </div>
  );
}
