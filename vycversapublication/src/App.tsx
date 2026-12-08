import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { AboutDeveloperSection } from './components/AboutDeveloperSection';
import { DownloadSection } from './components/DownloadSection';
import { FeaturesSection } from './components/FeaturesSection';
import { FooterSection } from './components/FooterSection';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { SkeuoShowcaseSection } from './components/SkeuoShowcaseSection';

export const App: React.FC = () => {
  const lenisRef = useRef<Lenis | null>(null);
  const [downloadStarted, setDownloadStarted] = useState(false);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
      lerp: 0.085,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const handleNavigate = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -80, duration: 1.1 });
    } else {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleDownloadTriggered = useCallback(() => {
    setDownloadStarted(true);
    window.setTimeout(() => setDownloadStarted(false), 6500);
  }, []);

  return (
    <div className="min-h-screen bg-[#05070C] text-slate-100 relative overflow-x-clip">
      <Navbar onNavigate={handleNavigate} onDownloadTriggered={handleDownloadTriggered} />

      <main>
        <HeroSection
          onExploreFeatures={() => handleNavigate('features')}
          onAboutDeveloper={() => handleNavigate('about-developer')}
          onDownloadTriggered={handleDownloadTriggered}
          downloadStarted={downloadStarted}
        />
        <AboutDeveloperSection />
        <FeaturesSection />
        <SkeuoShowcaseSection />
        <DownloadSection onDownloadTriggered={handleDownloadTriggered} />
      </main>

      <FooterSection onNavigate={handleNavigate} />
    </div>
  );
};

export default App;
