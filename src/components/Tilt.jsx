import { useRef } from 'react';
import { cn } from '../lib/utils';

// A card that leans toward the mouse in 3D and catches a soft light.
// Touch screens and "reduce motion" users get a plain card.
export default function Tilt({ children, max = 8, className, glare = true, lift = 8 }) {
  const ref = useRef(null);
  const raf = useRef(0);

  const enabled = () =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: hover)').matches &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const move = (e) => {
    if (!enabled() || !ref.current) return;
    const el = ref.current;
    const { left, top, width, height } = el.getBoundingClientRect();
    const px = (e.clientX - left) / width;
    const py = (e.clientY - top) / height;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.transform = `perspective(900px) rotateX(${((0.5 - py) * max * 2).toFixed(2)}deg) rotateY(${((px - 0.5) * max * 2).toFixed(2)}deg) translateZ(${lift}px)`;
      el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    });
  };

  const leave = () => {
    cancelAnimationFrame(raf.current);
    if (ref.current) ref.current.style.transform = '';
  };

  return (
    <div
      ref={ref}
      onMouseMove={move}
      onMouseLeave={leave}
      className={cn('tilt relative h-full transition-transform duration-200 ease-out will-change-transform', className)}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {children}
      {glare && <span aria-hidden="true" className="tilt-glare pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200" />}
    </div>
  );
}
