import React from 'react';

interface SpiderWebOverlayProps {
  isLight?: boolean;
}

/**
 * Ambient vector spider-web silk strands anchored cleanly in screen corners
 * for the Vyc Versa Spider-Man Version UI without obstructing touch or readability.
 */
export const SpiderWebOverlay: React.FC<SpiderWebOverlayProps> = ({ isLight = false }) => {
  const silkColor = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.15)';
  const redSilk = isLight ? 'rgba(225, 29, 72, 0.20)' : 'rgba(225, 29, 72, 0.28)';
  const blueGlow = isLight ? 'rgba(37, 99, 235, 0.12)' : 'rgba(37, 99, 235, 0.18)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
    >
      {/* Subtle Suit Crimson & Cobalt Ambient Depth */}
      <div
        className="absolute -top-28 -right-24 w-[380px] h-[380px] rounded-full blur-[90px]"
        style={{ background: `radial-gradient(circle, ${redSilk} 0%, transparent 72%)` }}
      />
      <div
        className="absolute -bottom-28 -left-24 w-[380px] h-[380px] rounded-full blur-[95px]"
        style={{ background: `radial-gradient(circle, ${blueGlow} 0%, transparent 72%)` }}
      />

      {/* Top-Right Corner Radial Web */}
      <svg
        viewBox="0 0 260 260"
        fill="none"
        className="absolute top-0 right-0 w-44 h-44 sm:w-64 sm:h-64 opacity-95"
      >
        {/* Radial spokes from (260, 0) */}
        <line x1="260" y1="0" x2="22" y2="12" stroke={silkColor} strokeWidth="1" />
        <line x1="260" y1="0" x2="48" y2="72" stroke={redSilk} strokeWidth="1.05" />
        <line x1="260" y1="0" x2="88" y2="136" stroke={silkColor} strokeWidth="1" />
        <line x1="260" y1="0" x2="146" y2="196" stroke={redSilk} strokeWidth="1.05" />
        <line x1="260" y1="0" x2="210" y2="236" stroke={silkColor} strokeWidth="1" />
        <line x1="260" y1="0" x2="254" y2="252" stroke={silkColor} strokeWidth="1" />

        {/* Concentric scalloped web rings */}
        <path
          d="M 205 3 Q 214 20 212 24 Q 226 32 224 38 Q 238 42 238 50 Q 248 54 252 60 Q 257 62 259 64"
          stroke={silkColor}
          strokeWidth="0.95"
        />
        <path
          d="M 152 6 Q 168 38 164 46 Q 186 58 182 68 Q 208 78 206 90 Q 228 96 234 108 Q 246 112 257 116"
          stroke={redSilk}
          strokeWidth="1"
        />
        <path
          d="M 96 9 Q 120 56 116 68 Q 146 84 142 98 Q 176 112 174 128 Q 204 138 214 156 Q 234 162 256 168"
          stroke={silkColor}
          strokeWidth="1"
        />
        <path
          d="M 38 11 Q 72 76 68 92 Q 106 114 102 132 Q 144 150 142 172 Q 180 184 196 208 Q 222 214 255 224"
          stroke={redSilk}
          strokeWidth="1.05"
        />
      </svg>

      {/* Top-Left Delicate Accent Web */}
      <svg
        viewBox="0 0 220 220"
        fill="none"
        className="absolute top-0 left-0 w-32 h-32 sm:w-48 sm:h-48 opacity-85"
      >
        <line x1="0" y1="0" x2="188" y2="10" stroke={silkColor} strokeWidth="0.95" />
        <line x1="0" y1="0" x2="162" y2="62" stroke={silkColor} strokeWidth="0.95" />
        <line x1="0" y1="0" x2="122" y2="118" stroke={redSilk} strokeWidth="1" />
        <line x1="0" y1="0" x2="66" y2="164" stroke={silkColor} strokeWidth="0.95" />
        <line x1="0" y1="0" x2="12" y2="192" stroke={silkColor} strokeWidth="0.95" />

        <path
          d="M 52 3 Q 46 22 42 22 Q 40 38 34 38 Q 26 48 20 48 Q 10 56 3 58"
          stroke={silkColor}
          strokeWidth="0.9"
        />
        <path
          d="M 104 5 Q 92 38 86 40 Q 82 68 68 68 Q 52 88 38 90 Q 20 104 6 108"
          stroke={redSilk}
          strokeWidth="0.95"
        />
        <path
          d="M 158 8 Q 138 56 132 58 Q 124 98 102 98 Q 78 128 54 132 Q 30 152 10 158"
          stroke={silkColor}
          strokeWidth="0.95"
        />
      </svg>

      {/* Bottom-Left Radial Web */}
      <svg
        viewBox="0 0 260 260"
        fill="none"
        className="absolute bottom-0 left-0 w-44 h-44 sm:w-64 sm:h-64 opacity-90"
      >
        <line x1="0" y1="260" x2="10" y2="28" stroke={silkColor} strokeWidth="1" />
        <line x1="0" y1="260" x2="68" y2="48" stroke={redSilk} strokeWidth="1.05" />
        <line x1="0" y1="260" x2="132" y2="88" stroke={silkColor} strokeWidth="1" />
        <line x1="0" y1="260" x2="192" y2="146" stroke={redSilk} strokeWidth="1.05" />
        <line x1="0" y1="260" x2="232" y2="208" stroke={silkColor} strokeWidth="1" />
        <line x1="0" y1="260" x2="248" y2="252" stroke={silkColor} strokeWidth="1" />

        <path
          d="M 3 202 Q 20 206 20 212 Q 34 216 34 224 Q 44 230 46 238 Q 54 244 58 258"
          stroke={silkColor}
          strokeWidth="0.95"
        />
        <path
          d="M 5 148 Q 36 154 38 164 Q 64 174 66 186 Q 88 198 92 212 Q 106 226 112 256"
          stroke={redSilk}
          strokeWidth="1"
        />
        <path
          d="M 7 92 Q 52 102 54 116 Q 94 132 98 150 Q 134 166 140 188 Q 160 208 168 254"
          stroke={silkColor}
          strokeWidth="1"
        />
        <path
          d="M 9 36 Q 68 50 72 68 Q 124 88 130 112 Q 178 134 186 164 Q 214 192 226 252"
          stroke={redSilk}
          strokeWidth="1.05"
        />
      </svg>

      {/* Bottom-Right Subtle Web Threading Behind Floating Dock */}
      <svg
        viewBox="0 0 200 200"
        fill="none"
        className="absolute bottom-0 right-0 w-32 h-32 sm:w-44 sm:h-44 opacity-80"
      >
        <line x1="200" y1="200" x2="188" y2="24" stroke={silkColor} strokeWidth="0.95" />
        <line x1="200" y1="200" x2="132" y2="54" stroke={redSilk} strokeWidth="1" />
        <line x1="200" y1="200" x2="72" y2="108" stroke={silkColor} strokeWidth="0.95" />
        <line x1="200" y1="200" x2="26" y2="168" stroke={silkColor} strokeWidth="0.95" />
        <path
          d="M 194 136 Q 168 140 166 146 Q 146 156 140 166 Q 122 178 118 194"
          stroke={silkColor}
          strokeWidth="0.95"
        />
        <path
          d="M 190 74 Q 144 82 138 92 Q 104 112 96 128 Q 66 154 58 190"
          stroke={redSilk}
          strokeWidth="1"
        />
      </svg>
    </div>
  );
};
