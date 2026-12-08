import React from 'react';
import { Github, Mail, Shield } from 'lucide-react';
import {
  APP_NAME,
  DEVELOPER_INFO,
  GITHUB_REPO_URL,
  PRIVACY_POLICY_URL,
  SUPPORT_EMAIL,
} from '../data/publicationData';

interface FooterSectionProps {
  onNavigate: (sectionId: string) => void;
}

export const FooterSection: React.FC<FooterSectionProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-white/10 bg-[#030509]/85 backdrop-blur-xl px-4 sm:px-6 lg:px-10 py-10">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="vyc-skeuo-keycap w-9 h-9 rounded-xl flex items-center justify-center text-xs font-extrabold text-white">
            VV
          </span>
          <div>
            <div className="text-sm font-bold text-white">{APP_NAME}</div>
            <div className="text-xs text-slate-400">
              Developed by <strong className="text-slate-200">{DEVELOPER_INFO.name}</strong> · ©{' '}
              {new Date().getFullYear()}
            </div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-300">
          <button type="button" onClick={() => onNavigate('hero')} className="hover:text-white">
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('features')}
            className="hover:text-white"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about-developer')}
            className="hover:text-white"
          >
            Developer
          </button>
          <button
            type="button"
            onClick={() => onNavigate('download')}
            className="hover:text-white"
          >
            Download
          </button>
          <a
            href={PRIVACY_POLICY_URL}
            className="hover:text-white inline-flex items-center gap-1"
          >
            <Shield className="w-3 h-3 text-cyan-300" />
            <span>Privacy Policy</span>
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Vyc Versa GitHub"
            className="vyc-skeuo-btn-metal w-9 h-9 rounded-full flex items-center justify-center text-slate-200"
          >
            <Github className="w-4 h-4" />
          </a>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            aria-label="Email P. Ganesh"
            className="vyc-skeuo-btn-metal w-9 h-9 rounded-full flex items-center justify-center text-slate-200"
          >
            <Mail className="w-4 h-4" />
          </a>
        </div>
      </div>
    </footer>
  );
};
