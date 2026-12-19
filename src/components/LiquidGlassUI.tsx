import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  tone?: 'neutral' | 'mint' | 'lavender' | 'cyan';
}

const TONE_GLOW: Record<NonNullable<GlassCardProps['tone']>, string> = {
  neutral: '',
  mint: 'ring-1 ring-emerald-300/35 dark:ring-emerald-300/20',
  lavender: 'ring-1 ring-violet-300/35 dark:ring-violet-300/20',
  cyan: 'ring-1 ring-cyan-300/35 dark:ring-cyan-300/20',
};

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  interactive = false,
  tone = 'neutral',
  ...rest
}) => (
  <div
    className={`vyc-lg-surface vyc-glass-card rounded-[28px] transition-all duration-200 ${
      interactive ? 'active:scale-[0.985] cursor-pointer hover:brightness-[1.03]' : ''
    } ${TONE_GLOW[tone]} ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'clear' | 'tinted' | 'lavender' | 'mint';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  children,
  className = '',
  variant = 'clear',
  size = 'md',
  type = 'button',
  ...rest
}) => {
  const sizeCls =
    size === 'sm'
      ? 'h-8 px-4 text-[13px] gap-1.5'
      : size === 'lg'
        ? 'h-12 px-6 text-[15px] gap-2'
        : size === 'xl'
          ? 'h-16 px-8 text-lg gap-2.5'
          : 'h-10 px-5 text-sm gap-2';

  const variantCls =
    variant === 'primary' || variant === 'tinted'
      ? 'bg-[#3291ff] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_24px_-10px_rgba(50,145,255,0.5)]'
      : variant === 'lavender'
        ? 'bg-gradient-to-br from-violet-300/45 to-indigo-300/30 dark:from-violet-500/35 dark:to-indigo-500/25 text-slate-900 dark:text-white border border-white/80 dark:border-white/25 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_10px_24px_-10px_rgba(124,58,237,0.3)]'
        : variant === 'mint'
          ? 'bg-gradient-to-br from-emerald-200/55 to-cyan-200/35 dark:from-emerald-500/30 dark:to-cyan-500/20 text-slate-900 dark:text-white border border-white/85 dark:border-white/25 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.9),0_10px_24px_-10px_rgba(16,185,129,0.28)]'
          : 'vyc-lg-pill border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/20 dark:bg-white/10 dark:text-white';

  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 transition-all duration-150 active:scale-[0.96] disabled:opacity-40 ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export interface GlassIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md' | 'lg';
}

export const GlassIconButton: React.FC<GlassIconButtonProps> = ({
  children,
  className = '',
  size = 'md',
  type = 'button',
  ...rest
}) => {
  const sizeCls =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  return (
    <button
      type={type}
      className={`vyc-lg-pill inline-flex items-center justify-center text-slate-800 dark:text-white transition-transform duration-150 active:scale-90 touch-manipulation ${sizeCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export interface GlassSearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  onFocus?: () => void;
  rightSlot?: React.ReactNode;
  className?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export const GlassSearchField: React.FC<GlassSearchFieldProps> = ({
  value,
  onChange,
  placeholder = 'Search anything...',
  onSubmit,
  onFocus,
  rightSlot,
  className = '',
  inputRef,
}) => (
  <form
    onSubmit={(e) => {
      e.preventDefault();
      onSubmit?.();
    }}
    className={`vyc-lg-pill relative flex items-center gap-2.5 p-1.5 pl-4 pr-2 transition-all duration-200 focus-within:ring-2 focus-within:ring-cyan-400/50 ${className}`}
  >
    <Search className="w-4 h-4 text-slate-600 dark:text-white/75 shrink-0" />
    <input
      ref={inputRef}
      type="text"
      value={value}
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="flex-1 min-w-0 bg-transparent py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-white/50 focus:outline-none"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="w-7 h-7 rounded-full flex items-center justify-center bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-white/80 hover:bg-slate-900/15 dark:hover:bg-white/20 transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
    {rightSlot}
  </form>
);

export const GlassTextInput: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { leftIcon?: React.ReactNode; rightSlot?: React.ReactNode }
> = ({ leftIcon, rightSlot, className = '', ...rest }) => (
  <div className="vyc-lg-pill flex items-center gap-2.5 px-4 py-2.5 focus-within:ring-2 focus-within:ring-cyan-400/50 transition-all">
    {leftIcon && <span className="text-slate-500 dark:text-white/60 shrink-0">{leftIcon}</span>}
    <input
      className={`flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-white/45 focus:outline-none ${className}`}
      {...rest}
    />
    {rightSlot}
  </div>
);

export const GlassSelect: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  children,
  className = '',
  ...rest
}) => (
  <div className="vyc-lg-pill relative inline-flex items-center w-full">
    <select
      className={`w-full appearance-none bg-transparent px-4 py-2.5 pr-9 text-sm text-slate-900 dark:text-white focus:outline-none ${className}`}
      {...rest}
    >
      {children}
    </select>
    <ChevronDown className="w-4 h-4 text-slate-600 dark:text-white/65 pointer-events-none absolute right-3.5" />
  </div>
);

export const GlassCheckbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="inline-flex items-center gap-2.5 text-left group"
  >
    <span
      className={`w-5 h-5 rounded-lg flex items-center justify-center border transition-all ${
        checked
          ? 'bg-gradient-to-br from-cyan-400 to-violet-500 border-white/80 text-white shadow-sm'
          : 'bg-white/45 dark:bg-white/10 border-slate-400/40 dark:border-white/25'
      }`}
    >
      {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
    </span>
    {label && <span className="text-xs sm:text-sm text-slate-800 dark:text-white/85">{label}</span>}
  </button>
);

export const GlassSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-[28px] w-[52px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 border backdrop-blur-xl ${
      checked
        ? 'bg-[#34C759] dark:bg-[#30D158] border-white/50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)]'
        : 'bg-[rgba(120,120,120,0.20)] dark:bg-[rgba(120,120,128,0.36)] border-white/40 dark:border-white/20 shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)]'
    }`}
  >
    <motion.span
      layout
      transition={{ type: 'spring', stiffness: 480, damping: 28 }}
      className={`h-[24px] w-[24px] rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,1)] ${
        checked ? 'translate-x-[24px]' : 'translate-x-0'
      }`}
    />
  </button>
);

export const GlassSlider: React.FC<{
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  ariaLabel?: string;
}> = ({ value, min = 0, max = 100, step = 1, onChange, ariaLabel }) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1, max - min)) * 100));
  return (
    <div className="relative h-7 w-full flex items-center">
      <div className="relative w-full h-[6px] rounded-full bg-[rgba(120,120,120,0.20)] dark:bg-[rgba(120,120,128,0.36)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#0088FF] dark:bg-[#0091FF]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
      <span
        aria-hidden="true"
        style={{ left: `calc(${pct}% - 11px)` }}
        className="pointer-events-none absolute w-[22px] h-[22px] rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,1)] border border-white/90 transition-[left] duration-75"
      />
    </div>
  );
};

export const GlassTabs: React.FC<{
  tabs: { id: string; label: string; icon?: React.ReactNode }[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
  layoutId?: string;
}> = ({ tabs, activeId, onSelect, className = '', layoutId = 'vyc-glass-tabs-lens' }) => (
  <div className={`vyc-lg-pill inline-flex items-center gap-1 p-1 overflow-x-auto no-scrollbar ${className}`}>
    {tabs.map((tab) => {
      const active = tab.id === activeId;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelect(tab.id)}
          className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
            active
              ? 'text-neutral-900 dark:text-white'
              : 'text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {active && (
            <motion.span
              layoutId={layoutId}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-white/90 dark:bg-white/20 border border-white/80 dark:border-white/25 shadow-sm"
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            {tab.icon}
            <span>{tab.label}</span>
          </span>
        </button>
      );
    })}
  </div>
);

export const GlassModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, children, maxWidthClass = 'max-w-md' }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 dark:bg-black/55 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 6 }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className={`vyc-lg-surface vyc-glass-card w-full ${maxWidthClass} rounded-[28px] p-5 text-slate-900 dark:text-white`}
        >
          {title && (
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-base font-bold">{title}</h3>
              <GlassIconButton size="sm" onClick={onClose} aria-label="Close modal">
                <X className="w-4 h-4" />
              </GlassIconButton>
            </div>
          )}
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const GlassToast: React.FC<{
  visible: boolean;
  message: string;
  icon?: React.ReactNode;
}> = ({ visible, message, icon }) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.95 }}
        transition={{ duration: 0.18 }}
        className="vyc-lg-pill fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white pointer-events-none"
      >
        {icon}
        <span>{message}</span>
      </motion.div>
    )}
  </AnimatePresence>
);

export const GlassSpinner: React.FC<{ label?: string }> = ({ label }) => (
  <div className="vyc-lg-pill inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 dark:text-white/90">
    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-600 dark:text-cyan-300" />
    {label && <span>{label}</span>}
  </div>
);

export const GlassIconTile: React.FC<{
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'circle';
  className?: string;
}> = ({ children, size = 'md', shape = 'rounded', className = '' }) => {
  const sizeCls =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  const shapeCls = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  return (
    <span
      className={`vyc-glass-icon-3d inline-flex items-center justify-center shrink-0 text-[var(--vyc-ink)] ${sizeCls} ${shapeCls} ${className}`}
    >
      <span className="relative z-10 flex items-center justify-center">{children}</span>
    </span>
  );
};
