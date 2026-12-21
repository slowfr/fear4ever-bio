import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Barcode, Sparkle, Stamp, Tag } from '../components/marks';
import { Window } from '../components/Window';
import { QUOTES } from '../data/quotes';
import { MOTION_CONFIG, prefersReducedMotionNow, useReducedMotion } from '../lib/motion';
import { formatLocalTimeHHMM, generateTornPaperPolygon } from '../lib/tornPaper';

gsap.registerPlugin(Draggable, ScrollTrigger);

const ATTRIBUTION_SEED = QUOTES.map((q) => q.attribution).join('|');

const SLOT_LAYOUT: Record<number, string> = {
  1: 'md:col-start-1 md:col-end-8 md:row-start-1 ml-[12px] md:ml-0',
  2: 'md:col-start-6 md:col-end-13 md:row-start-2 md:-mt-10 mr-[12px] md:mr-0',
  3: 'md:col-start-2 md:col-end-9 md:row-start-3 md:mt-5 ml-[12px] md:ml-0',
  4: 'md:col-start-7 md:col-end-13 md:row-start-4 md:mt-5 mr-[12px] md:mr-0',
};

interface ScrapConfig {
  seed: string;
  offsetX: number;
  offsetY: number;
  extraW: number;
  extraH: number;
  tapeRotation: string;
  tapeOffset: CSSProperties;
}

const TORN_SCRAP_CONFIG: Record<number, ScrapConfig> = {
  1: {
    seed: 'mantras-torn-paper-1',
    offsetX: -12,
    offsetY: -14,
    extraW: 24,
    extraH: 30,
    tapeRotation: '-rotate-5',
    tapeOffset: { top: '-10px', left: '24px' },
  },
  4: {
    seed: 'mantras-torn-paper-4',
    offsetX: -12,
    offsetY: -14,
    extraW: 24,
    extraH: 30,
    tapeRotation: 'rotate-5',
    tapeOffset: { top: '-10px', right: '24px' },
  },
};

const INITIAL_Z: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 4 };

function supportsFineDesktopDrag(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return (
    window.innerWidth >= 768 &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

export function Mantras() {
  const sectionRef = useRef<HTMLElement>(null);
  const stampRef = useRef<HTMLDivElement>(null);
  const windowElsRef = useRef<Record<number, HTMLElement | null>>({});
  const draggablesRef = useRef<Record<number, Draggable>>({});
  const topZRef = useRef(5);
  const entranceDoneRef = useRef(false);

  const [closedIds, setClosedIds] = useState<number[]>([]);
  const [zOrder, setZOrder] = useState<Record<number, number>>(INITIAL_Z);
  const [clockTime, setClockTime] = useState<string>(() => formatLocalTimeHHMM(new Date()));
  const [dragEnabled, setDragEnabled] = useState<boolean>(() => supportsFineDesktopDrag());

  const reduced = useReducedMotion();

  const scrapPolygons = useMemo(
    () => ({
      1: generateTornPaperPolygon(TORN_SCRAP_CONFIG[1].seed, 10),
      4: generateTornPaperPolygon(TORN_SCRAP_CONFIG[4].seed, 10),
    }),
    [],
  );

  // One setInterval per minute for the taskbar local clock
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockTime(formatLocalTimeHHMM(new Date()));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Re-evaluate desktop fine-pointer drag capability on horizontal viewport change
  useEffect(() => {
    const updateDragMode = () => setDragEnabled(supportsFineDesktopDrag());
    updateDragMode();
    window.addEventListener('resize', updateDragMode, { passive: true });
    return () => window.removeEventListener('resize', updateDragMode);
  }, []);

  const bringToFront = useCallback((id: number) => {
    topZRef.current += 1;
    const nextZ = topZRef.current;
    setZOrder((prev) => ({ ...prev, [id]: nextZ }));
  }, []);

  const handleCloseWindow = useCallback((id: number) => {
    setClosedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const handleRestoreWindow = useCallback(
    (id: number) => {
      topZRef.current += 1;
      const nextZ = topZRef.current;
      setClosedIds((prev) => prev.filter((item) => item !== id));
      setZOrder((prev) => ({ ...prev, [id]: nextZ }));
    },
    [],
  );

  // Entrance choreography (once, ScrollTrigger 'top 75%', 3-step hard cut 0.94 -> 1, Stamp last)
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) {
      return;
    }

    const targets = QUOTES.map((q) => windowElsRef.current[q.id]).filter(
      (el): el is HTMLElement => el !== null,
    );
    const stampEl = stampRef.current;
    const allEls = [...targets, ...(stampEl ? [stampEl] : [])];

    if (allEls.length === 0) {
      return;
    }

    let revealed = false;
    let fallbackTimer: number | null = null;
    let tl: gsap.core.Timeline | null = null;
    let trigger: ScrollTrigger | null = null;

    const finish = (instant: boolean) => {
      if (revealed) {
        return;
      }
      revealed = true;
      entranceDoneRef.current = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (instant || prefersReducedMotionNow()) {
        gsap.set(allEls, { opacity: 1, scale: 1, clearProps: 'willChange' });
        return;
      }

      tl = gsap.timeline({
        onComplete: () => {
          gsap.set(allEls, { clearProps: 'willChange' });
        },
      });

      targets.forEach((el, idx) => {
        const at = idx * 0.14;
        tl!.set(el, { opacity: 1, scale: 0.94, willChange: 'transform, opacity' }, at)
          .set(el, { scale: 0.97 }, at + 0.055)
          .set(el, { scale: 1, clearProps: 'willChange' }, at + 0.11);
      });

      if (stampEl) {
        const stampAt = targets.length * 0.14;
        tl.set(stampEl, { opacity: 1, scale: 1.35, willChange: 'transform, opacity' }, stampAt).to(
          stampEl,
          {
            scale: 1,
            duration: 0.22,
            ease: 'back.out(2)',
            clearProps: 'willChange',
          },
          stampAt,
        );
      }
    };

    const rect = section.getBoundingClientRect();
    const alreadyVisibleOrPast = rect.top <= window.innerHeight * 0.85;

    if (prefersReducedMotionNow() || alreadyVisibleOrPast || entranceDoneRef.current) {
      finish(true);
      return;
    }

    gsap.set(targets, { opacity: 0, scale: 0.94 });
    if (stampEl) {
      gsap.set(stampEl, { opacity: 0, scale: 1.35 });
    }

    trigger = ScrollTrigger.create({
      trigger: section,
      start: 'top 75%',
      once: true,
      onEnter: () => finish(false),
      onLeave: () => finish(true),
      onEnterBack: () => finish(true),
    });

    const onHashJump = () => {
      if (window.location.hash === '#mantras') {
        finish(true);
      }
    };
    window.addEventListener('hashchange', onHashJump);

    fallbackTimer = window.setTimeout(() => {
      finish(true);
    }, MOTION_CONFIG.reveal.fallbackMs);

    return () => {
      window.removeEventListener('hashchange', onHashJump);
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      trigger?.kill();
      tl?.kill();
    };
  }, [reduced]);

  // Desktop fine-pointer GSAP Draggable bounded to #mantras section, zero will-change at idle
  const closedKey = closedIds.join(',');
  useEffect(() => {
    const section = sectionRef.current;
    Object.values(draggablesRef.current).forEach((instance) => instance.kill());
    draggablesRef.current = {};

    if (!section || !dragEnabled) {
      QUOTES.forEach((q) => {
        const el = windowElsRef.current[q.id];
        if (el) {
          gsap.set(el, { clearProps: 'transform,willChange' });
        }
      });
      return;
    }

    QUOTES.forEach((q) => {
      if (closedIds.includes(q.id)) {
        return;
      }
      const el = windowElsRef.current[q.id];
      if (!el) {
        return;
      }

      const handleEl = el.querySelector<HTMLElement>('[data-window-handle="true"]');
      const [instance] = Draggable.create(el, {
        type: 'x,y',
        trigger: handleEl ?? el,
        bounds: section,
        edgeResistance: 0.85,
        zIndexBoost: false,
        dragClickables: false,
        onPress() {
          el.style.willChange = 'transform';
          bringToFront(q.id);
        },
        onDragStart() {
          el.style.willChange = 'transform';
        },
        onDragEnd() {
          el.style.willChange = '';
        },
        onRelease() {
          el.style.willChange = '';
        },
      });
      el.style.willChange = '';
      draggablesRef.current[q.id] = instance;
    });

    return () => {
      Object.values(draggablesRef.current).forEach((instance) => instance.kill());
      draggablesRef.current = {};
    };
  }, [dragEnabled, closedKey, bringToFront, closedIds]);

  const openQuotes = QUOTES.filter((q) => !closedIds.includes(q.id));
  const closedQuotes = QUOTES.filter((q) => closedIds.includes(q.id));

  return (
    <section
      id="mantras"
      ref={sectionRef}
      aria-labelledby="mantras-heading"
      className="relative w-full overflow-x-clip bg-deep py-14 sm:py-20 lg:py-24 scroll-mt-12"
    >
      {/* Static halftone dot patch in top-left corner */}
      <div
        aria-hidden="true"
        className="halftone pointer-events-none absolute top-0 left-0 z-0 h-[240px] w-[280px] sm:h-[280px] sm:w-[420px] opacity-50"
        style={
          {
            '--halftone-color': '#7B2CFF',
            '--halftone-size': '14px',
          } as CSSProperties
        }
      />

      {/* Diagonal hazard tape along top edge (-2deg static gradient) */}
      <div
        aria-hidden="true"
        className="hazard-tape pointer-events-none absolute top-2 -left-8 -right-8 z-[1] h-5 -rotate-2 border-y-2 border-ink"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 pt-4 sm:px-8 lg:px-10">
        {/* Retro OS taskbar row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-[3px] border-ink bg-ink px-4 py-2 text-paper">
          <h2
            id="mantras-heading"
            className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.12em] text-paper whitespace-nowrap"
          >
            mantras
          </h2>

          <div
            aria-label="Closed mantra windows"
            className="flex flex-wrap items-center justify-center gap-2 min-h-[28px]"
          >
            {closedQuotes.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => handleRestoreWindow(q.id)}
                aria-label={`Reopen ${q.filename}`}
                className="cursor-pointer border-2 border-paper bg-ink-2 px-2.5 py-1 font-mono text-[12px] font-bold text-paper transition-colors hover:border-cyan hover:bg-cyan hover:text-ink whitespace-nowrap"
              >
                {q.filename}
              </button>
            ))}
          </div>

          <time
            dateTime={clockTime}
            aria-label="Local time"
            className="font-mono text-xs sm:text-sm font-bold tabular-nums tracking-[0.08em] text-cyan whitespace-nowrap"
          >
            {clockTime}
          </time>
        </div>

        {/* Mobile tag mark strip cleanly outside windows (keeps mobile <= 3 marks, zero overlap) */}
        <div className="mt-4 flex justify-end md:hidden">
          <div data-mantras-mark="tag-mobile" aria-hidden="true" className="pointer-events-none text-cyan">
            <Tag label="4 items" />
          </div>
        </div>

        {openQuotes.length === 0 ? (
          <div className="mt-10 flex min-h-[260px] items-center justify-center border-[3px] border-paper/30 bg-ink/40 px-6 py-12 text-center">
            <p className="font-mono text-sm sm:text-base font-medium text-paper">
              all mantras are closed. reopen one from the taskbar.
            </p>
          </div>
        ) : (
          <div className="relative mt-6 md:mt-10 grid grid-cols-1 gap-y-6 md:grid-cols-12 md:gap-y-0">
            {/* Desktop marks placed strictly inside empty board columns (<= 6 at 1440px, 0 text/button overlap) */}
            <div
              data-mantras-mark="tag"
              aria-hidden="true"
              className="pointer-events-none hidden md:inline-flex md:col-start-9 md:col-end-11 md:row-start-1 self-start justify-self-center pt-1 mb-14 text-cyan"
            >
              <Tag label="4 items" />
            </div>

            <div
              ref={stampRef}
              data-mantras-mark="stamp"
              aria-hidden="true"
              className="pointer-events-none hidden md:inline-flex md:col-start-11 md:col-end-13 md:row-start-1 self-start justify-self-end pr-2 mb-14 text-pink"
            >
              <div className="-rotate-7">
                <Stamp text="MANTRAS * 4 FILES *" size={96} />
              </div>
            </div>

            <div
              data-mantras-mark="sparkle-cyan"
              aria-hidden="true"
              className="pointer-events-none hidden md:inline-flex md:col-start-2 md:col-end-4 md:row-start-2 self-center justify-self-center text-cyan"
            >
              <Sparkle size={22} />
            </div>

            <div
              data-mantras-mark="sparkle-pink"
              aria-hidden="true"
              className="pointer-events-none hidden md:inline-flex md:col-start-10 md:col-end-12 md:row-start-3 self-center justify-self-center text-pink"
            >
              <Sparkle size={22} />
            </div>

            <div
              data-mantras-mark="barcode"
              aria-hidden="true"
              className="pointer-events-none hidden md:inline-flex md:col-start-1 md:col-end-6 md:row-start-4 self-center justify-self-start pl-2 text-paper-dim"
            >
              <Barcode seed={ATTRIBUTION_SEED} width={128} height={28} />
            </div>

            {openQuotes.map((quote) => {
              const scrap = TORN_SCRAP_CONFIG[quote.id];
              const polygon = scrap ? scrapPolygons[quote.id as 1 | 4] : undefined;

              return (
                <div
                  key={quote.id}
                  ref={(el) => {
                    windowElsRef.current[quote.id] = el;
                  }}
                  data-window-wrapper={quote.id}
                  className={`relative ${SLOT_LAYOUT[quote.id] ?? ''}`}
                  style={{ zIndex: zOrder[quote.id] ?? quote.id }}
                >
                  {scrap && polygon ? (
                    <div
                      aria-hidden="true"
                      data-window-scrap={quote.id}
                      className="pointer-events-none absolute z-0 bg-[#DED7C8]"
                      style={{
                        left: `${scrap.offsetX}px`,
                        top: `${scrap.offsetY}px`,
                        width: `calc(100% + ${scrap.extraW}px)`,
                        height: `calc(100% + ${scrap.extraH}px)`,
                        clipPath: polygon,
                      }}
                    />
                  ) : null}

                  {scrap ? (
                    <div
                      aria-hidden="true"
                      data-window-tape={quote.id}
                      className={`pointer-events-none absolute z-20 h-5 w-24 ${scrap.tapeRotation} border border-ink/25 bg-paper/85`}
                      style={scrap.tapeOffset}
                    />
                  ) : null}

                  <Window
                    quote={quote}
                    draggableEnabled={dragEnabled}
                    onBringToFront={bringToFront}
                    onClose={handleCloseWindow}
                    bodyClassName={quote.id === 1 ? 'md:pb-14' : ''}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Mobile bottom mark accent row (total mobile marks <= 3, zero overlap) */}
        <div className="mt-6 flex items-center justify-between px-1 md:hidden">
          <div data-mantras-mark="sparkle-cyan-mobile" aria-hidden="true" className="pointer-events-none text-cyan">
            <Sparkle size={20} />
          </div>
          <div data-mantras-mark="sparkle-pink-mobile" aria-hidden="true" className="pointer-events-none text-pink">
            <Sparkle size={20} />
          </div>
        </div>
      </div>
    </section>
  );
}
