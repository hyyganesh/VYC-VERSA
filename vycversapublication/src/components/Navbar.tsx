import React, { useState } from 'react';
import { Download, Menu, X } from 'lucide-react';
import { APK_DOWNLOAD_URL, APK_FILE_NAME, APP_NAME } from '../data/publicationData';

interface NavbarProps {
  onNavigate: (sectionId: string) => void;
  onDownloadTriggered: () => void;
}

const NAV_LINKS = [
  { id: 'hero', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'craft', label: 'UI Craft' },
  { id: 'about-developer', label: 'P. Ganesh' },
  { id: 'download', label: 'Download' },
];

export const Navbar: React.FC<NavbarProps> = ({ onNavigate, onDownloadTriggered }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (id: string) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="fixed top-4 inset-x-0 z-50 px-4 sm:px-6 pointer-events-none">
      <div className="max-w-6xl mx-auto pointer-events-auto">
        <div className="vyc-glass-nav rounded-full px-3 sm:px-4 py-2 flex items-center justify-between gap-3">
          {/* Tactile Brand Badge */}
          <button
            type="button"
            onClick={() => handleLink('hero')}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-white/5 transition-colors"
          >
            <span className="vyc-skeuo-keycap w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold tracking-tight text-white">
              VV
            </span>
            <span className="text-sm font-bold tracking-tight text-white">{APP_NAME}</span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLink(item.id)}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right CTA + Mobile Menu Toggle */}
          <div className="flex items-center gap-2">
            <a
              href={APK_DOWNLOAD_URL}
              download={APK_FILE_NAME}
              onClick={onDownloadTriggered}
              className="vyc-skeuo-btn-primary rounded-full px-4 py-2 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-cyan-300" />
              <span>Get APK</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="md:hidden vyc-skeuo-keycap w-9 h-9 rounded-full flex items-center justify-center text-slate-200"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Glass Dropdown */}
        {mobileOpen && (
          <div className="mt-2 vyc-glass-panel rounded-3xl p-3 flex flex-col gap-1 md:hidden">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLink(item.id)}
                className="w-full text-left px-4 py-2.5 rounded-2xl text-sm font-medium text-slate-200 hover:bg-white/10 transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
};
