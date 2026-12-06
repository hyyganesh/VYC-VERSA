import React from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

export const OceanBackdrop: React.FC = () => {
  const { scrollY } = useScroll();
  const slowY = useTransform(scrollY, [0, 2400], [0, -140]);
  const deepY = useTransform(scrollY, [0, 2400], [0, 110]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#02060D]"
    >
      {/* Abyssal vertical ocean gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 80% at 50% -10%, rgba(12, 42, 74, 0.55) 0%, rgba(4, 12, 26, 0.85) 48%, #02060D 100%)',
        }}
      />

      {/* Subtle ambient ocean cyan luminescence */}
      <motion.div
        style={{ y: slowY }}
        className="absolute -top-40 left-1/2 -translate-x-1/2 w-[920px] h-[580px] rounded-full opacity-40 blur-[130px] animate-abyss-drift"
      >
        <div
          className="w-full h-full rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(14, 116, 144, 0.42) 0%, rgba(29, 78, 216, 0.16) 55%, transparent 78%)',
          }}
        />
      </motion.div>

      {/* Secondary midnight depth glow */}
      <motion.div
        style={{ y: deepY }}
        className="absolute top-[42%] -right-48 w-[640px] h-[640px] rounded-full opacity-35 blur-[140px] animate-abyss-drift-reverse"
      >
        <div
          className="w-full h-full rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(2, 132, 199, 0.25) 0%, rgba(15, 23, 42, 0.2) 60%, transparent 80%)',
          }}
        />
      </motion.div>

      {/* Bottom horizon ocean mist */}
      <div
        className="absolute -bottom-48 -left-32 w-[720px] h-[520px] rounded-full opacity-25 blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(14, 116, 144, 0.36) 0%, transparent 72%)',
        }}
      />

      {/* Ultra-fine spatial depth grid lines */}
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(186, 230, 253, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(186, 230, 253, 0.5) 1px, transparent 1px)',
          backgroundSize: '88px 88px',
          maskImage: 'radial-gradient(ellipse at 50% 25%, black 15%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 25%, black 15%, transparent 75%)',
        }}
      />
    </div>
  );
};
