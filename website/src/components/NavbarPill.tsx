import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { VycBrandMark } from './VycBrandMark';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
];

export const NavbarPill: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed top-4 sm:top-6 inset-x-0 z-50 px-4 flex flex-col items-center pointer-events-none">
      {/* Centered Oval-Shaped Liquid Glass Navigation Pill */}
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto ocean-glass-pill rounded-full px-3 sm:px-5 py-2 flex items-center gap-3 sm:gap-5 max-w-full"
      >
        <a
          href="#home"
          className="flex items-center gap-2 pr-2 sm:pr-4 border-r border-cyan-200/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60 rounded-full"
        >
          <VycBrandMark className="w-6 h-6 shrink-0" />
          <span className="text-xs sm:text-sm font-bold tracking-[0.14em] text-white whitespace-nowrap">
            VYC VERSA
          </span>
        </a>

        {/* Desktop Links: Home | Features | About | Contact */}
        <div className="hidden sm:flex items-center gap-1">
          {NAV_LINKS.map((item, idx) => (
            <React.Fragment key={item.href}>
              <a
                href={item.href}
                className="px-3 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
              >
                {item.label}
              </a>
              {idx < NAV_LINKS.length - 1 && (
                <span aria-hidden="true" className="text-cyan-200/20 text-xs select-none">
                  |
                </span>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Mobile Menu Trigger inside Pill */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="sm:hidden w-8 h-8 rounded-full flex items-center justify-center text-slate-200 hover:bg-white/10 transition-colors"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </nav>

      {/* Mobile Dropdown Pill */}
      {mobileOpen && (
        <div className="pointer-events-auto sm:hidden mt-2.5 w-full max-w-xs ocean-glass-pill rounded-3xl p-2 flex flex-col gap-1">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
};
