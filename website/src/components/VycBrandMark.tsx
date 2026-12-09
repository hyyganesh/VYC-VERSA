import React from 'react';

interface VycBrandMarkProps {
  className?: string;
}

export const VycBrandMark: React.FC<VycBrandMarkProps> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="2"
      y="2"
      width="60"
      height="60"
      rx="16"
      fill="rgba(4, 12, 26, 0.9)"
      stroke="rgba(225, 29, 72, 0.48)"
      strokeWidth="2"
    />
    <line x1="60" y1="4" x2="36" y2="8" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
    <line x1="60" y1="4" x2="40" y2="20" stroke="rgba(225,29,72,0.75)" strokeWidth="1" />
    <line x1="60" y1="4" x2="52" y2="28" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
    <line x1="4" y1="60" x2="26" y2="56" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
    <line x1="4" y1="60" x2="20" y2="42" stroke="rgba(225,29,72,0.7)" strokeWidth="1" />
    <path
      d="M16 19L29.5 46H34.5L48 19H41.2L32 37.8L22.8 19H16Z"
      fill="#F8FAFC"
    />
    <path d="M27.2 19L32 29.2L36.8 19H27.2Z" fill="#7DD3FC" fillOpacity="0.72" />
  </svg>
);
