import { useRef } from 'react';
import { slamIn, useRevealOnScroll } from '../lib/motion';

export interface SkeletonSectionProps {
  id: string;
  number: string;
  stage: number;
  title: string;
  label: string;
  edgeLabel: string;
  bgClass: string;
  textClass?: string;
  mutedClass?: string;
  numberClass?: string;
  edgeClass?: string;
  cutAlt?: boolean;
}

export function SkeletonSection({
  id,
  number,
  stage,
  title,
  label,
  edgeLabel,
  bgClass,
  textClass = 'text-paper',
  mutedClass = 'text-paper-dim',
  numberClass = 'text-cyan',
  edgeClass = 'text-cyan',
  cutAlt = false,
}: SkeletonSectionProps) {
  const headingRef = useRef<HTMLDivElement>(null);

  useRevealOnScroll(headingRef, (el, instant) => {
    if (instant) {
      el.style.opacity = '1';
      el.style.transform = 'none';
      return;
    }
    return slamIn(el, {
      offsetX: 48,
      offsetY: -24,
      fromScale: 1.24,
    });
  });

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="relative w-full overflow-x-clip py-20 sm:py-28 lg:py-36 scroll-mt-12"
    >
      {/* Flat rectangular background slab */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 ${bgClass}`}
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* Huge section number */}
        <p
          aria-hidden="true"
          className={`hud-display text-[clamp(4.5rem,13vw,11rem)] leading-[0.86] tabular-nums ${numberClass}`}
        >
          {number}
        </p>

        {/* Big upright condensed game-style heading + plain mono label */}
        <div className="mt-3 sm:mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <div className="hud-mask-pad overflow-hidden">
            <div ref={headingRef}>
              <h2
                id={`${id}-heading`}
                className={`hud-display text-[length:var(--text-section)] ${textClass}`}
              >
                {title}
              </h2>
            </div>
          </div>

          <span
            className={`font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.14em] ${mutedClass}`}
          >
            {label}
          </span>
        </div>

        <p
          className={`mt-6 sm:mt-8 font-mono text-xs sm:text-sm uppercase tracking-[0.08em] ${mutedClass}`}
        >
          {`stage ${stage}: content coming`}
        </p>
      </div>
    </section>
  );
}
