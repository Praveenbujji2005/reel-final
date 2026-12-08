import HeroSection from '@/components/hero/Hero';
import Footer from '@/components/layout/Footer';
import MetaPixel from '@/components/analytics/MetaPixel';
import HomeHeaderClient from '@/components/home/HomeHeaderClient';
import HomeBelowFoldClient from '@/components/home/HomeBelowFoldClient';

export default function HomePage() {
  return (
    <>
      <MetaPixel viewContentId="pricing" />
      <HomeHeaderClient />
      <main className="relative z-10 flex-1">
        <HeroSection />
        <HomeBelowFoldClient />
      </main>
      <Footer />
    </>
  );
}
