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
      stroke="rgba(165, 224, 255, 0.28)"
      strokeWidth="2"
    />
    <path
      d="M16 19L29.5 46H34.5L48 19H41.2L32 37.8L22.8 19H16Z"
      fill="#F8FAFC"
    />
    <path d="M27.2 19L32 29.2L36.8 19H27.2Z" fill="#7DD3FC" fillOpacity="0.72" />
  </svg>
);
