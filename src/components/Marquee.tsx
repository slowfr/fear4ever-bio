import { useEffect, useLayoutEffect, useRef } from 'react';
import { subscribeScrollTick, useReducedMotion } from '../lib/motion';
import { createSectionParallax } from '../lib/scroll';

interface MarqueeProps {
  words: string[];
  speed?: number;
}

export function Marquee({ words, speed = 64 }: MarqueeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track || reduced) {
      if (track) {
        track.style.transform = 'translate3d(0px, 0, 0)';
        track.style.willChange = '';
      }
      return;
    }

    let offsetPx = 0;
    let halfWidth = track.scrollWidth / 2;
    let inView = false;
    let tabVisible = document.visibilityState === 'visible';

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) {
          halfWidth = track.scrollWidth / 2;
        }
      },
      { threshold: 0 },
    );
    observer.observe(container);

    const onVisibility = () => {
      tabVisible = document.visibilityState === 'visible';
      if (!tabVisible) {
        track.style.willChange = '';
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onResize = () => {
      halfWidth = track.scrollWidth / 2;
    };
    window.addEventListener('resize', onResize, { passive: true });

    const unsubscribe = subscribeScrollTick((dt, velocity) => {
      if (!inView || !tabVisible || halfWidth <= 0) {
        return;
      }
      const boost = Math.min(Math.abs(velocity) * 0.45, 520);
      offsetPx += (speed + boost) * dt;
      if (offsetPx >= halfWidth) {
        offsetPx -= halfWidth;
      }
      track.style.transform = `translate3d(${-offsetPx}px, 0, 0)`;
    });

    return () => {
      unsubscribe();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      track.style.willChange = '';
    };
  }, [reduced, speed, words]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const layer = parallaxRef.current;
    if (!container || !layer || reduced) {
      return;
    }
    return createSectionParallax(
      container,
      [{ el: layer, speed: -0.22, name: 'marquee-track' }],
      { start: 'top bottom', end: 'bottom top', scrub: 0.4 },
    );
  }, [reduced]);

  const items = [...words, ...words, ...words, ...words];

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative w-full overflow-hidden bg-ink py-8 sm:py-10 border-y-2 border-ink-2 select-none"
    >
      <div ref={parallaxRef}>
        <div
          ref={trackRef}
          className="flex w-max items-center gap-8 sm:gap-12 pr-8 sm:pr-12"
        >
          {items.map((word, index) => (
            <span
              key={`${word}-${index}`}
              className="marquee-stroke px-1 text-[clamp(3.6rem,10vw,8.5rem)] whitespace-nowrap"
            >
              {word}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
