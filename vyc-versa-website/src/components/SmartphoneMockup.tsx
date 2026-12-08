import React from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  FileText,
  Heart,
  Home,
  Layers,
  Pencil,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';

export type MockupScreenVariant = 'home' | 'workspace' | 'notifications';

interface SmartphoneMockupProps {
  variant?: MockupScreenVariant;
  className?: string;
}

export const SmartphoneMockup: React.FC<SmartphoneMockupProps> = ({
  variant = 'home',
  className = '',
}) => {
  return (
    <div
      className={`relative mx-auto w-[276px] sm:w-[296px] rounded-[46px] p-[9px] bg-gradient-to-b from-cyan-200/25 via-slate-400/15 to-cyan-300/10 shadow-[0_34px_90px_-20px_rgba(0,10,28,0.95)] ${className}`}
    >
      {/* Inner Titanium & Glass Bezel */}
      <div className="relative rounded-[38px] bg-[#040914] border border-white/10 overflow-hidden h-[568px] flex flex-col">
        {/* Top Glass Reflection Strip */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-cyan-200/[0.06] to-transparent z-20"
        />

        {/* Dynamic Status / Camera Pill */}
        <div className="px-6 pt-3.5 pb-2 flex items-center justify-between text-[10px] font-mono-tech text-slate-400 z-10">
          <span>09:41</span>
          <span className="w-16 h-4 rounded-full bg-black border border-white/10" />
          <span>100%</span>
        </div>

        {/* Vyc Versa Monochrome 3-Zone Top Bar */}
        <div className="relative px-3.5 py-2 flex items-center justify-between border-b border-white/10 z-10">
          <span className="w-7 h-7 rounded-full bg-white/[0.08] border border-white/25 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]">
            <User className="w-3.5 h-3.5 text-white" />
          </span>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white">
            VYC VERSA
          </span>
          <span className="relative inline-flex items-center w-[48px] h-[20px] rounded-full bg-white/[0.08] border border-white/25 px-1.5">
            <span className="text-[7px] font-semibold text-white/90">Dark</span>
            <span className="absolute -right-0.5 w-[22px] h-[22px] rounded-full bg-white/20 border border-white/55 backdrop-blur-md flex items-center justify-center shadow-[0_0_8px_rgba(255,255,255,0.35)]">
              <Sun className="w-2.5 h-2.5 text-white" />
            </span>
          </span>
        </div>

        {/* Screen Content */}
        <div className="relative flex-1 px-3.5 py-2.5 space-y-2.5 overflow-hidden">
          {variant === 'home' && (
            <>
              {/* Personalized Greeting */}
              <div className="space-y-0.5">
                <div className="text-[10px] font-semibold text-white">Hey, Rishi 👋</div>
                <div className="text-[8px] uppercase tracking-[0.16em] text-slate-400">
                  All-in-One Tools
                </div>
                <div className="text-[11px] font-bold text-white leading-tight">
                  Everything you need in one place.
                </div>
              </div>

              {/* Search Pill */}
              <div className="rounded-2xl bg-white/[0.05] border border-white/12 px-3 py-2 flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] text-slate-400">Search 130+ offline tools...</span>
              </div>

              {/* Hero Quick Actions */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-gradient-to-br from-cyan-400/15 to-slate-900/80 border border-cyan-200/20 p-3 space-y-1.5">
                  <span className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center">
                    <FileText className="w-3.5 h-3.5 text-cyan-200" />
                  </span>
                  <div className="text-[11px] font-semibold text-white">Images to PDF</div>
                  <div className="text-[9px] text-slate-400">On-device export</div>
                </div>
                <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-3 space-y-1.5">
                  <span className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center">
                    <QrCode className="w-3.5 h-3.5 text-slate-200" />
                  </span>
                  <div className="text-[11px] font-semibold text-white">QR Studio</div>
                  <div className="text-[9px] text-slate-400">Scan & generate</div>
                </div>
              </div>

              {/* Categories Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>Categories</span>
                  <span className="font-mono-tech text-cyan-300/80">13 suites</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { name: 'Convert', count: '15' },
                    { name: 'Calc', count: '15' },
                    { name: 'Image', count: '10' },
                    { name: 'PDF', count: '10' },
                    { name: 'Files', count: '8' },
                    { name: 'Time', count: '10' },
                  ].map((cat) => (
                    <div
                      key={cat.name}
                      className="rounded-xl bg-white/[0.04] border border-white/10 p-2 text-center"
                    >
                      <div className="text-[10px] font-semibold text-white">{cat.name}</div>
                      <div className="text-[9px] font-mono-tech text-slate-400">{cat.count}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Strip */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-2.5 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-semibold text-white">Unit Converter</div>
                  <div className="text-[9px] text-slate-400">Offline ready · Instant</div>
                </div>
                <span className="px-2 py-1 rounded-lg bg-white text-black text-[9px] font-semibold">
                  Open
                </span>
              </div>
            </>
          )}

          {variant === 'workspace' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-cyan-300 font-mono-tech">PDF & Documents</div>
                  <div className="text-sm font-bold text-white">PDF Merger</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-mono-tech text-slate-300">
                  100% Local
                </span>
              </div>

              <div className="rounded-2xl border border-dashed border-cyan-200/25 bg-cyan-500/[0.04] p-4 text-center space-y-1.5">
                <FileText className="w-5 h-5 text-cyan-200 mx-auto" />
                <div className="text-[11px] font-semibold text-white">2 Documents Queued</div>
                <div className="text-[9px] text-slate-400">proposal.pdf · appendix.pdf</div>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-300">Output Name</span>
                  <span className="font-mono-tech text-white">vyc-merged.pdf</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-cyan-400 to-white" />
                </div>
                <div className="text-[9px] text-cyan-200/80 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Saved directly to Downloads/VycVersa
                </div>
              </div>

              <div className="rounded-xl bg-white text-black py-2 text-center text-[11px] font-semibold">
                Merge & Export PDF
              </div>
            </>
          )}

          {variant === 'notifications' && (
            <>
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-white">Real-Time Alerts</div>
                <span className="text-[9px] font-mono-tech text-cyan-300">Android Channels</span>
              </div>

              {[
                {
                  icon: CheckCircle2,
                  tag: 'Conversion',
                  title: 'Conversion Completed!',
                  body: 'vyc-merged.pdf — Ready to download.',
                },
                {
                  icon: FileText,
                  tag: 'Downloads',
                  title: 'Download Complete!',
                  body: 'Saved to Downloads/VycVersa/',
                },
                {
                  icon: Clock,
                  tag: 'Timers',
                  title: 'Timer Completed!',
                  body: 'Your focus timer has finished.',
                },
              ].map((n) => (
                <div
                  key={n.title}
                  className="rounded-2xl bg-white/[0.06] border border-cyan-200/15 p-2.5 flex items-start gap-2.5"
                >
                  <span className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <n.icon className="w-3.5 h-3.5 text-cyan-200" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[9px] uppercase tracking-wider text-slate-400 font-mono-tech">
                      {n.tag}
                    </div>
                    <div className="text-[11px] font-semibold text-white truncate">{n.title}</div>
                    <div className="text-[9px] text-slate-300 truncate">{n.body}</div>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Signature Vertical Glass Toolbar on Right */}
          <div className="absolute right-3 bottom-16 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/20 p-1.5 flex flex-col items-center gap-2.5 shadow-lg">
            <Heart className="w-3 h-3 text-slate-200" />
            <Pencil className="w-3 h-3 text-slate-200" />
            <Search className="w-3 h-3 text-slate-200" />
          </div>
        </div>

        {/* Signature Horizontal Bottom Glass Dock + Plus Button */}
        <div className="px-3 pb-3.5 pt-1 flex items-center gap-2">
          <div className="flex-1 rounded-full bg-white/[0.07] backdrop-blur-xl border border-white/15 px-4 py-2 flex items-center justify-between text-slate-300">
            <Home className="w-3.5 h-3.5 text-white" />
            <Layers className="w-3.5 h-3.5" />
            <Bookmark className="w-3.5 h-3.5" />
            <Clock className="w-3.5 h-3.5" />
          </div>
          <div className="w-9 h-9 rounded-full bg-white/[0.1] border border-white/20 flex items-center justify-center text-white shrink-0">
            <Plus className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
};
