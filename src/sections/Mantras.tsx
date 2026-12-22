import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Barcode, Sparkle, Stamp, Tag } from '../components/marks';
import { HeadingHit } from '../components/HeadingHit';
import { Window } from '../components/Window';
import { QUOTES } from '../data/quotes';
import { useReducedMotion, useSectionReveal } from '../lib/motion';
import {
  createSectionParallax,
  pop,
  prepareHeadingHit,
  prepareRevealLines,
  type RevealLinesHandle,
} from '../lib/scroll';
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
  const headingDriftRef = useRef<HTMLDivElement>(null);
  const headingHitRef = useRef<HTMLDivElement>(null);
  const halftoneRef = useRef<HTMLDivElement>(null);
  const tapeRef = useRef<HTMLDivElement>(null);
  const taskbarRef = useRef<HTMLDivElement>(null);
  const stampRef = useRef<HTMLDivElement>(null);
  const sparkleCyanRef = useRef<HTMLDivElement>(null);
  const sparklePinkRef = useRef<HTMLDivElement>(null);
  const barcodeRef = useRef<HTMLDivElement>(null);
  const scrapRefs = useRef<Record<number, HTMLDivElement | null>>({});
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

  // Single scrubbed ScrollTrigger for halftone, tape, paper scraps, stamp, and marks
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) {
      return;
    }
    return createSectionParallax(
      section,
      [
        { el: halftoneRef.current, speed: -0.35, name: 'mantras-halftone' },
        { el: tapeRef.current, speed: -0.32, name: 'mantras-tape' },
        { el: scrapRefs.current[1] ?? null, speed: 0.2, name: 'mantras-scrap-1' },
        { el: scrapRefs.current[4] ?? null, speed: -0.2, name: 'mantras-scrap-4' },
        { el: stampRef.current, speed: 0.55, name: 'mantras-stamp' },
        { el: sparkleCyanRef.current, speed: 0.7, name: 'mantras-sparkle-cyan' },
        { el: sparklePinkRef.current, speed: -0.6, name: 'mantras-sparkle-pink' },
        { el: barcodeRef.current, speed: 0.35, name: 'mantras-barcode' },
      ],
      {
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.4,
        headingDrift: { el: headingDriftRef.current, dir: 1, px: 40 },
      },
    );
  }, [reduced]);

  useSectionReveal(sectionRef, (section) => {
    const targets = QUOTES.map((q) => windowElsRef.current[q.id]).filter(
      (el): el is HTMLElement => el !== null,
    );
    const taskbarEl = taskbarRef.current;
    const stampEl = stampRef.current;
    const allEls = [
      ...(taskbarEl ? [taskbarEl] : []),
      ...targets,
      ...(stampEl ? [stampEl] : []),
    ];
    const quoteEls = Array.from(section.querySelectorAll<HTMLElement>('blockquote'));
    const hitHandle = prepareHeadingHit(headingHitRef.current, 1);
    let revealHandles: RevealLinesHandle[] = [];

    const setFinal = () => {
      entranceDoneRef.current = true;
      hitHandle?.finish();
      revealHandles.forEach((h) => h.finish());
      gsap.set(allEls, { opacity: 1, y: 0, scale: 1, clearProps: 'willChange' });
    };

    return {
      prepare: () => {
        if (entranceDoneRef.current) return;
        revealHandles = quoteEls
          .map((el) => prepareRevealLines(el))
          .filter((h): h is RevealLinesHandle => h !== null);
        if (taskbarEl) gsap.set(taskbarEl, { opacity: 0, y: -40 });
        gsap.set(targets, { opacity: 0, scale: 0.94 });
        if (stampEl) gsap.set(stampEl, { opacity: 0, scale: 1.5 });
      },
      play: (tl) => {
        if (entranceDoneRef.current) {
          setFinal();
          return;
        }
        entranceDoneRef.current = true;
        if (taskbarEl) pop(taskbarEl, 'drop', { timeline: tl, position: 0 });
        hitHandle?.play(tl, 0);
        targets.forEach((el, idx) => {
          const at = 0.16 + idx * 0.12;
          tl.set(el, { opacity: 1, scale: 0.94 }, at)
            .set(el, { scale: 0.97 }, at + 0.055)
            .set(el, { scale: 1 }, at + 0.11);
          const bq = el.querySelector<HTMLElement>('blockquote');
          const bqHandle = revealHandles.find((h) => h.el === bq);
          bqHandle?.play(tl, at + 0.08);
        });
        if (stampEl) {
          pop(stampEl, 'stamp', { timeline: tl, position: 0.16 + targets.length * 0.12, duration: 0.14 });
        }
        tl.eventCallback('onComplete', () => {
          gsap.set(allEls, { clearProps: 'willChange' });
        });
      },
      finishInstant: setFinal,
      revert: () => {
        revealHandles.forEach((h) => h.revert());
      },
      isHidden: () =>
        targets.some((el) => parseFloat(getComputedStyle(el).opacity || '1') < 0.99),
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
      className="relative w-full overflow-clip bg-deep py-14 sm:py-20 lg:py-24 scroll-mt-12"
    >
      {/* Static halftone dot patch in top-left corner */}
      <div
        ref={halftoneRef}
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
        ref={tapeRef}
        aria-hidden="true"
        className="hazard-tape pointer-events-none absolute top-2 -left-8 -right-8 z-[1] h-5 -rotate-2 border-y-2 border-ink"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 pt-4 sm:px-8 lg:px-10">
        {/* Retro OS taskbar row */}
        <div
          ref={taskbarRef}
          className="flex flex-wrap items-center justify-between gap-3 border-[3px] border-ink bg-ink px-4 py-2 text-paper"
        >
          <HeadingHit
            driftRef={headingDriftRef}
            hitRef={headingHitRef}
            blockClassName="bg-pink"
            lineClassName="bg-cyan"
            innerClassName="px-2 py-0.5"
          >
            <h2
              id="mantras-heading"
              className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.12em] text-ink whitespace-nowrap"
            >
              mantras
            </h2>
          </HeadingHit>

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
              ref={sparkleCyanRef}
              data-mantras-mark="sparkle-cyan"
              aria-hidden="true"
              className="pointer-events-none hidden md:inline-flex md:col-start-2 md:col-end-4 md:row-start-2 self-center justify-self-center text-cyan"
            >
              <Sparkle size={22} />
            </div>

            <div
              ref={sparklePinkRef}
              data-mantras-mark="sparkle-pink"
              aria-hidden="true"
              className="pointer-events-none hidden md:inline-flex md:col-start-10 md:col-end-12 md:row-start-3 self-center justify-self-center text-pink"
            >
              <Sparkle size={22} />
            </div>

            <div
              ref={barcodeRef}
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
                      ref={(el) => {
                        scrapRefs.current[quote.id] = el;
                      }}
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
