import React from 'react';
import { AboutSection } from './components/AboutSection';
import { AppPreviewSection } from './components/AppPreviewSection';
import { DownloadSection } from './components/DownloadSection';
import { FeaturesSection } from './components/FeaturesSection';
import { FooterSection } from './components/FooterSection';
import { HeroSection } from './components/HeroSection';
import { NavbarPill } from './components/NavbarPill';
import { OceanBackdrop } from './components/OceanBackdrop';
import { WhyChooseSection } from './components/WhyChooseSection';

export const App: React.FC = () => {
  return (
    <div className="relative min-h-screen text-slate-100 selection:bg-cyan-400/25 selection:text-cyan-100">
      <OceanBackdrop />
      <NavbarPill />

      <main className="relative z-10">
        <HeroSection />
        <AboutSection />
        <FeaturesSection />
        <AppPreviewSection />
        <WhyChooseSection />
        <DownloadSection />
      </main>

      <div className="relative z-10">
        <FooterSection />
      </div>
    </div>
  );
};

export default App;
