import type { ReactNode, MouseEvent } from 'react';
import { useState, useCallback, useRef } from 'react';

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  variant?: 'light' | 'dark';
  onClick?: () => void;
}

/**
 * Interactive 3D perspective card with pointer-driven tilt and subtle specular sheen.
 * Uses compositor-only transform/opacity transitions and respects prefers-reduced-motion.
 */
export function TiltCard3D({
  children,
  className = '',
  maxTilt = 7,
  variant = 'light',
  onClick,
}: TiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState('rotateX(0deg) rotateY(0deg) translateZ(0px)');
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const el = cardRef.current;
      if (!el) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotY = (px - 0.5) * 2 * maxTilt;
      const rotX = (0.5 - py) * 2 * maxTilt;
      setTransform(`rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(4px)`);
      setGlare({ x: px * 100, y: py * 100, opacity: variant === 'dark' ? 0.1 : 0.14 });
    },
    [maxTilt, variant]
  );

  const handleLeave = useCallback(() => {
    setTransform('rotateX(0deg) rotateY(0deg) translateZ(0px)');
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  }, []);

  const surfaceClasses =
    variant === 'dark'
      ? 'bg-gradient-to-br from-slate-900/95 via-blue-950/90 to-emerald-950/90 border-blue-800/50 text-slate-100'
      : 'bg-[#0d192b]/90 backdrop-blur-sm border-slate-700/70 text-slate-100';

  return (
    <div className="card-3d-stage h-full">
      <div
        ref={cardRef}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        onClick={onClick}
        style={{ transform }}
        className={`card-3d-body h-full rounded-xl border shadow-[0_14px_34px_-14px_rgba(0,0,0,0.65)] hover:shadow-[0_22px_44px_-14px_rgba(16,185,129,0.22)] overflow-hidden ${surfaceClasses} ${onClick ? 'cursor-pointer' : ''} ${className}`}
      >
        {children}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-200"
          style={{
            opacity: glare.opacity,
            background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.95), transparent 62%)`,
          }}
        />
      </div>
    </div>
  );
}
