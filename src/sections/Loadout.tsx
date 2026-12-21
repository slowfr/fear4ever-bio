import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Crosshair, Sparkle } from '../components/marks';
import {
  formatLoadoutCount,
  getLoadoutGridTemplate,
  LOADOUT_PANELS,
} from '../data/loadout';
import { prefersReducedMotionNow } from '../lib/motion';

gsap.registerPlugin(ScrollTrigger);

const ENTRANCE_DURATIONS = [0.5, 0.6, 0.7, 0.8] as const;
const ENTRANCE_DELAYS = [0, 0.08, 0.16, 0.24] as const;

function canHoverDesktop(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return (
    window.innerWidth >= 1024 &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

export function Loadout() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const heading = root.querySelector<HTMLElement>('[data-loadout-heading]');
    const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-loadout-panel]'));
    const allTargets = [heading, ...panels].filter(Boolean) as HTMLElement[];

    const setFinal = () => {
      gsap.set(allTargets, {
        opacity: 1,
        x: 0,
        y: 0,
        clearProps: 'willChange',
      });
    };

    if (prefersReducedMotionNow()) {
      setFinal();
      return;
    }

    const rect = root.getBoundingClientRect();
    const alreadyInOrPast = rect.top <= window.innerHeight * 0.88;
    const isHashTarget = window.location.hash === '#loadout';
    if (alreadyInOrPast || isHashTarget) {
      setFinal();
      return;
    }

    if (heading) {
      gsap.set(heading, { opacity: 0, x: -24, willChange: 'transform, opacity' });
    }
    gsap.set(panels, { opacity: 0, y: 80, willChange: 'transform, opacity' });

    let revealed = false;
    let tl: gsap.core.Timeline | null = null;
    let fallbackTimer: number | null = null;

    const reveal = (instant: boolean) => {
      if (revealed) return;
      revealed = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (instant) {
        setFinal();
        return;
      }

      tl = gsap.timeline({
        onComplete: () => {
          gsap.set(allTargets, { clearProps: 'willChange' });
        },
      });

      if (heading) {
        tl.to(heading, { opacity: 1, x: 0, duration: 0.42, ease: 'expo.out' }, 0);
      }

      panels.forEach((panel, idx) => {
        tl!.to(
          panel,
          {
            opacity: 1,
            y: 0,
            duration: ENTRANCE_DURATIONS[idx] ?? 0.65,
            ease: 'expo.out',
          },
          ENTRANCE_DELAYS[idx] ?? idx * 0.08,
        );
      });
    };

    const trigger = ScrollTrigger.create({
      trigger: root,
      start: 'top 78%',
      once: true,
      onEnter: () => reveal(false),
      onLeave: () => reveal(true),
      onEnterBack: () => reveal(true),
    });

    fallbackTimer = window.setTimeout(() => {
      reveal(true);
    }, 1500);

    return () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      trigger.kill();
      tl?.kill();
    };
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      const nextIdx = (idx + dir + LOADOUT_PANELS.length) % LOADOUT_PANELS.length;
      buttonRefs.current[nextIdx]?.focus();
      setActiveIndex(nextIdx);
    } else if (event.key === 'Home') {
      event.preventDefault();
      buttonRefs.current[0]?.focus();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = LOADOUT_PANELS.length - 1;
      buttonRefs.current[last]?.focus();
      setActiveIndex(last);
    }
  };

  return (
    <section
      id="loadout"
      ref={sectionRef}
      aria-labelledby="loadout-heading"
      className="relative overflow-x-clip bg-ink px-4 py-16 text-paper sm:px-8 lg:px-12 lg:py-24"
    >
      <div className="mx-auto max-w-[1344px]">
        <h2
          id="loadout-heading"
          data-loadout-heading=""
          className="hud-display mb-8 text-left text-[clamp(3.6rem,12vw,9.5rem)] text-paper lg:mb-10"
        >
          LOADOUT
        </h2>

        <div
          ref={gridRef}
          data-loadout-grid=""
          style={{
            gridTemplateColumns: getLoadoutGridTemplate(activeIndex, LOADOUT_PANELS.length),
          }}
          onMouseLeave={() => {
            if (!canHoverDesktop()) return;
            const grid = gridRef.current;
            if (grid && grid.contains(document.activeElement)) return;
            setActiveIndex(null);
          }}
          onBlur={(e) => {
            const nextFocused = e.relatedTarget as Node | null;
            if (canHoverDesktop() && (!nextFocused || !e.currentTarget.contains(nextFocused))) {
              setActiveIndex(null);
            }
          }}
          className="loadout-grid flex flex-col gap-3 lg:grid lg:h-[max(520px,70vh)]"
        >
          {LOADOUT_PANELS.map((panel, index) => {
            const isExpanded = activeIndex === index;
            const countLabel = formatLoadoutCount(panel);
            const contentId = `loadout-panel-content-${panel.id}`;
            const titleSizeClass = isExpanded
              ? 'text-[clamp(2.4rem,4.4vw,4.5rem)]'
              : 'text-[clamp(1.35rem,2.05vw,2.45rem)]';
            const linkToneClass =
              panel.textClass === 'text-ink'
                ? 'border-ink bg-ink text-paper hover:bg-transparent hover:text-ink'
                : 'border-paper bg-paper text-ink hover:bg-transparent hover:text-paper';

            return (
              <article
                key={panel.id}
                data-loadout-panel={panel.id}
                onMouseEnter={() => {
                  if (canHoverDesktop()) {
                    setActiveIndex(index);
                  }
                }}
                className={`relative flex min-w-0 flex-col overflow-hidden ${panel.surfaceClass} ${panel.textClass} ${panel.borderClass ?? ''}`}
              >
                <button
                  ref={(el) => {
                    buttonRefs.current[index] = el;
                  }}
                  type="button"
                  data-loadout-trigger={panel.id}
                  aria-expanded={isExpanded}
                  aria-controls={isExpanded ? contentId : undefined}
                  onClick={() => setActiveIndex((prev) => (prev === index ? null : index))}
                  onFocus={() => {
                    if (canHoverDesktop()) {
                      setActiveIndex(index);
                    }
                  }}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className="flex min-h-[72px] w-full flex-1 flex-col justify-between px-4 py-3 text-left cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:-outline-offset-3 lg:px-4 lg:py-5"
                >
                  {/* Top row: count index + decorative mark */}
                  <div className="flex w-full items-start justify-between gap-3">
                    <span
                      data-loadout-count={panel.id}
                      className="font-mono text-[13px] font-medium uppercase tracking-[0.02em] opacity-85"
                    >
                      {countLabel}
                    </span>

                    <span
                      aria-hidden="true"
                      data-loadout-mark={panel.id}
                      className={`pointer-events-none shrink-0 ${
                        index === 3 ? 'hidden lg:inline-flex' : 'inline-flex'
                      }`}
                    >
                      {panel.mark === 'crosshair' ? <Crosshair size={20} /> : <Sparkle size={18} />}
                    </span>
                  </div>

                  {/* Bottom area: panel title (always bottom-left on desktop), plus hard-cut expanded copy & list */}
                  <div className="mt-4 w-full min-w-0 lg:mt-auto">
                    <span
                      data-loadout-title={panel.id}
                      className={`hud-display block whitespace-nowrap ${titleSizeClass}`}
                    >
                      {panel.title}
                    </span>

                    {isExpanded && (
                      <div
                        id={contentId}
                        data-loadout-content={panel.id}
                        className="mt-4 space-y-4 lg:mt-5"
                      >
                        <p className="max-w-[44ch] font-sans text-[15px] font-medium leading-[1.5]">
                          {panel.description}
                        </p>

                        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[13px] font-medium">
                          {panel.items.map((item) => (
                            <li key={item} className="whitespace-nowrap">
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </button>

                {isExpanded && panel.link && (
                  <div className="px-4 pb-4 lg:px-5 lg:pb-5">
                    <a
                      href={panel.link.href}
                      data-loadout-link={panel.id}
                      className={`inline-flex items-center border-[2px] px-3.5 py-1.5 font-sans text-[14px] font-semibold uppercase tracking-[0.02em] focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2 ${linkToneClass}`}
                    >
                      {panel.link.label}
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
