import type { ReactNode, RefObject } from 'react';

interface HeadingHitProps {
  children: ReactNode;
  driftRef?: RefObject<HTMLDivElement | null>;
  hitRef?: RefObject<HTMLDivElement | null>;
  /** Flat backing colour block Tailwind class, chosen for >= 4.5:1 contrast behind the heading text. */
  blockClassName: string;
  /** Colour class for the 3 thin (<= 6px) horizontal speed lines. */
  lineClassName: string;
  /** Visual alignment wrapper class. */
  className?: string;
  /** Inner padding class for the backing block container. */
  innerClassName?: string;
}

/** Shared section heading hit-entrance wrapper: flat colour backing block + 3 thin speed lines + scroll-drift container. */
export function HeadingHit({
  children,
  driftRef,
  hitRef,
  blockClassName,
  lineClassName,
  className = '',
  innerClassName = 'px-3 py-1 sm:px-4',
}: HeadingHitProps) {
  return (
    <div ref={driftRef} className={`relative inline-block max-w-full ${className}`}>
      <div ref={hitRef} data-heading-hit="" className={`relative inline-block max-w-full ${innerClassName}`}>
        <div
          aria-hidden="true"
          data-hit-block=""
          className={`pointer-events-none absolute inset-0 z-0 ${blockClassName}`}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
          <span
            data-hit-line=""
            className={`absolute top-[18%] left-0 block h-[2px] w-1/2 opacity-0 ${lineClassName}`}
          />
          <span
            data-hit-line=""
            className={`absolute top-[52%] left-0 block h-[4px] w-2/3 opacity-0 ${lineClassName}`}
          />
          <span
            data-hit-line=""
            className={`absolute top-[80%] left-0 block h-[6px] w-2/5 opacity-0 ${lineClassName}`}
          />
        </div>
        <div data-hit-text="" className="relative z-[1]">
          {children}
        </div>
      </div>
    </div>
  );
}
