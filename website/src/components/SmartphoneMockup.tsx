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
      <div className="relative rounded-[38px] bg-gradient-to-b from-[#EAF3FA] via-[#F4F8FC] to-[#E8F0F8] border border-white/40 overflow-hidden h-[568px] flex flex-col text-slate-900">
        {/* Top Glass Reflection Strip */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white/55 to-transparent z-20"
        />

        {/* Dynamic Status / Camera Pill */}
        <div className="px-6 pt-3.5 pb-1.5 flex items-center justify-between text-[10px] font-mono-tech text-slate-600 z-10">
          <span>09:41</span>
          <span className="w-16 h-4 rounded-full bg-slate-900/90 border border-white/20" />
          <span>100%</span>
        </div>

        {/* Current App Floating Liquid Glass Header: Profile | VYCVERSA Pill | AI + Circular Sun Toggle */}
        <div className="relative px-3 py-2 flex items-center justify-between z-10">
          <span className="w-7 h-7 rounded-full bg-white/75 border border-white/95 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_12px_rgba(15,23,42,0.12)] backdrop-blur-xl">
            <User className="w-3.5 h-3.5 text-slate-800" />
          </span>
          <span className="px-4 py-1.5 rounded-full bg-white/78 border border-white/95 shadow-[inset_0_1.5px_1px_rgba(255,255,255,1),0_6px_16px_-6px_rgba(15,23,42,0.16)] backdrop-blur-xl text-[10px] font-extrabold uppercase tracking-[0.22em] text-slate-900">
            VYCVERSA
          </span>
          <div className="flex items-center gap-1.5">
            <span className="w-7 h-7 rounded-full bg-white/75 border border-white/95 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_12px_rgba(14,165,233,0.18)] backdrop-blur-xl">
              <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            </span>
            <span className="w-7 h-7 rounded-full bg-white/75 border border-white/95 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_12px_rgba(15,23,42,0.12)] backdrop-blur-xl">
              <Sun className="w-3.5 h-3.5 text-slate-800" />
            </span>
          </div>
        </div>

        {/* Screen Content */}
        <div className="relative flex-1 px-3.5 py-2.5 space-y-2.5 overflow-hidden">
          {variant === 'home' && (
            <>
              {/* Personalized Greeting */}
              <div className="space-y-0.5">
                <div className="text-[10px] font-semibold text-slate-900">Hey, Rishi 👋</div>
                <div className="text-[8px] uppercase tracking-[0.16em] text-slate-500">
                  All-in-One Tools
                </div>
                <div className="text-[11px] font-bold text-slate-900 leading-tight">
                  Everything you need in one place.
                </div>
              </div>

              {/* Liquid Glass Search Pill */}
              <div className="rounded-full bg-white/75 border border-white/95 shadow-[inset_0_1.5px_1px_rgba(255,255,255,1),0_6px_16px_-8px_rgba(15,23,42,0.16)] backdrop-blur-xl px-3.5 py-2 flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-[10px] text-slate-500">Search anything...</span>
              </div>

              {/* Hero Quick Actions */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-white/65 border border-white/90 shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_8px_18px_-10px_rgba(15,23,42,0.16)] p-2.5 space-y-1.5 backdrop-blur-xl">
                  <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-white/95 to-cyan-100/75 border border-white flex items-center justify-center shadow-sm">
                    <FileText className="w-3.5 h-3.5 text-[#0088FF]" />
                  </span>
                  <div className="text-[11px] font-semibold text-slate-900">Images to PDF</div>
                  <div className="text-[9px] text-slate-500">On-device export</div>
                </div>
                <div className="rounded-2xl bg-white/65 border border-white/90 shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_8px_18px_-10px_rgba(15,23,42,0.16)] p-2.5 space-y-1.5 backdrop-blur-xl">
                  <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-white/95 to-violet-100/75 border border-white flex items-center justify-center shadow-sm">
                    <QrCode className="w-3.5 h-3.5 text-slate-800" />
                  </span>
                  <div className="text-[11px] font-semibold text-slate-900">QR Studio</div>
                  <div className="text-[9px] text-slate-500">Scan & generate</div>
                </div>
              </div>

              {/* Categories Grid */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <span>Categories</span>
                  <span className="font-mono-tech text-[#0088FF]">13 suites</span>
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
                      className="rounded-2xl bg-white/62 border border-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_14px_-8px_rgba(15,23,42,0.14)] p-2 text-center backdrop-blur-xl"
                    >
                      <div className="text-[10px] font-semibold text-slate-900">{cat.name}</div>
                      <div className="text-[9px] font-mono-tech text-slate-500">{cat.count}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Strip */}
              <div className="rounded-2xl bg-white/65 border border-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_14px_-8px_rgba(15,23,42,0.14)] p-2.5 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-semibold text-slate-900">Unit Converter</div>
                  <div className="text-[9px] text-slate-500">Offline ready · Instant</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#0088FF] text-white text-[9px] font-semibold shadow-sm">
                  Open
                </span>
              </div>
            </>
          )}

          {variant === 'workspace' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-[#007AFF] font-mono-tech font-semibold">PDF & Documents</div>
                  <div className="text-sm font-bold text-slate-900">PDF Merger</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/75 border border-white/95 text-[9px] font-mono-tech text-slate-700 shadow-sm">
                  100% Local
                </span>
              </div>

              <div className="rounded-2xl border border-dashed border-[#007AFF]/40 bg-white/60 backdrop-blur-xl p-4 text-center space-y-1.5 shadow-[inset_0_1px_1px_rgba(255,255,255,1)]">
                <FileText className="w-5 h-5 text-[#007AFF] mx-auto" />
                <div className="text-[11px] font-semibold text-slate-900">2 Documents Queued</div>
                <div className="text-[9px] text-slate-500">proposal.pdf · appendix.pdf</div>
              </div>

              <div className="rounded-2xl bg-white/72 border border-white/95 backdrop-blur-xl p-3 space-y-2 shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_8px_18px_-10px_rgba(15,23,42,0.14)]">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-600">Output Name</span>
                  <span className="font-mono-tech font-semibold text-slate-900">vyc-merged.pdf</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/90 overflow-hidden">
                  <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#007AFF] to-cyan-400" />
                </div>
                <div className="text-[9px] text-[#007AFF] font-medium flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Saved directly to Downloads/VycVersa
                </div>
              </div>

              <div className="rounded-full bg-[#007AFF] text-white py-2 text-center text-[11px] font-semibold shadow-[0_6px_16px_-4px_rgba(0,122,255,0.45)]">
                Merge & Export PDF
              </div>
            </>
          )}

          {variant === 'notifications' && (
            <>
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-900">Real-Time Alerts</div>
                <span className="text-[9px] font-mono-tech font-semibold text-[#007AFF]">Android Channels</span>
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
                  className="rounded-2xl bg-white/75 backdrop-blur-xl border border-white/95 p-2.5 flex items-start gap-2.5 shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_6px_14px_-8px_rgba(15,23,42,0.14)]"
                >
                  <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-white to-sky-100/90 border border-white flex items-center justify-center shrink-0 shadow-sm">
                    <n.icon className="w-3.5 h-3.5 text-[#007AFF]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[9px] uppercase tracking-wider text-slate-500 font-mono-tech">
                      {n.tag}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-900 truncate">{n.title}</div>
                    <div className="text-[9px] text-slate-600 truncate">{n.body}</div>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* WWDC25 Morphing Liquid Glass Mini Bar on Right */}
          <div className="absolute right-2.5 bottom-16 rounded-full bg-white/72 backdrop-blur-2xl border border-white/95 p-1.5 flex flex-col items-center gap-2 shadow-[inset_0_1.5px_1.5px_rgba(255,255,255,1),inset_0_-1px_2px_rgba(15,23,42,0.06),0_10px_24px_-6px_rgba(15,23,42,0.22)]">
            <span className="w-6 h-6 rounded-full bg-white/80 border border-white flex items-center justify-center shadow-sm">
              <Heart className="w-3 h-3 text-[#007AFF]" strokeWidth={2.2} />
            </span>
            <span className="w-6 h-6 rounded-full bg-white/80 border border-white flex items-center justify-center shadow-sm">
              <Pencil className="w-3 h-3 text-[#007AFF]" strokeWidth={2.2} />
            </span>
            <span className="w-6 h-6 rounded-full bg-white/80 border border-white flex items-center justify-center shadow-sm">
              <Search className="w-3 h-3 text-[#007AFF]" strokeWidth={2.2} />
            </span>
          </div>
        </div>

        {/* KMP LiquidBottomTabs Capsule Dock with Chromatic Bubble + Plus Button */}
        <div className="px-2.5 pb-3.5 pt-1 flex items-center gap-2 z-10">
          <div className="flex-1 h-[46px] rounded-full bg-white/58 backdrop-blur-2xl border border-white/95 shadow-[inset_0_1.5px_1px_rgba(255,255,255,1),0_10px_24px_-10px_rgba(15,23,42,0.22)] px-1 grid grid-cols-4 items-center">
            <div className="h-[38px] rounded-full bg-gradient-to-b from-white/95 to-sky-50/90 border border-white shadow-[0_3px_10px_rgba(0,122,255,0.18),inset_0_1px_1px_rgba(255,255,255,1)] ring-1 ring-cyan-300/35 flex flex-col items-center justify-center text-[#007AFF]">
              <Home className="w-3.5 h-3.5" strokeWidth={2.25} />
              <span className="text-[7px] font-bold leading-none mt-0.5">Home</span>
            </div>
            <div className="flex flex-col items-center justify-center text-slate-600">
              <Layers className="w-3.5 h-3.5" />
              <span className="text-[7px] font-semibold leading-none mt-0.5">Tools</span>
            </div>
            <div className="flex flex-col items-center justify-center text-slate-600">
              <Bookmark className="w-3.5 h-3.5" />
              <span className="text-[7px] font-semibold leading-none mt-0.5">Saved</span>
            </div>
            <div className="flex flex-col items-center justify-center text-slate-600">
              <Clock className="w-3.5 h-3.5" />
              <span className="text-[7px] font-semibold leading-none mt-0.5">History</span>
            </div>
          </div>
          <div className="w-[46px] h-[46px] rounded-full bg-white/70 backdrop-blur-2xl border border-white/95 shadow-[inset_0_1.5px_1px_rgba(255,255,255,1),0_10px_24px_-10px_rgba(15,23,42,0.22)] flex items-center justify-center text-slate-900 shrink-0">
            <Plus className="w-4 h-4" strokeWidth={2.2} />
          </div>
        </div>
      </div>
    </div>
  );
};
