import { type CSSProperties, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { pixelPhotos } from 'virtual:pixel-gallery';
import { HERO_PHOTO_ID } from '../config';
import { Crosshair, Sparkle } from '../components/marks';
import { HeadingHit } from '../components/HeadingHit';
import { FAVORITE_SONGS } from '../data/favoriteSongs';
import {
  formatLoadoutCount,
  getLoadoutGridTemplate,
  LOADOUT_PANELS,
  type LoadoutId,
} from '../data/loadout';
import { useSectionReveal } from '../lib/motion';
import { createSectionParallax, pop, prepareHeadingHit } from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

const PANEL_POP_VARIANTS = ['rise', 'drop', 'slideLeft', 'slideRight'] as const;
const PANEL_MARK_SPEEDS = [-0.34, 0.36, -0.38, 0.35] as const;

function canHoverDesktop(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return (
    window.innerWidth >= 1024 &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

function MusicCoverMosaic() {
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const covers = FAVORITE_SONGS.slice(0, 6);

  return (
    <div
      data-loadout-visual="music-mosaic"
      className="grid h-full min-h-[190px] w-full grid-cols-2 grid-rows-3 gap-[3px] bg-pink p-[3px] lg:min-h-0"
    >
      {covers.map((song) => {
        const failed = !song.coverUrl || failedIds[song.id];
        return (
          <div key={song.id} className="relative overflow-hidden bg-ink-2">
            {failed ? (
              <div className="flex h-full w-full items-center justify-center font-display text-2xl font-extrabold text-paper">
                {song.title.slice(0, 1).toUpperCase()}
              </div>
            ) : (
              <img
                src={song.coverUrl!}
                alt={`${song.title} cover`}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setFailedIds((prev) => ({ ...prev, [song.id]: true }))}
                className="h-full w-full object-cover"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function PanelVisual({ id }: { id: LoadoutId }) {
  const photo = useMemo(
    () =>
      pixelPhotos.find(
        (p) => p.id !== HERO_PHOTO_ID && !p.filename.startsWith(HERO_PHOTO_ID),
      ) ?? pixelPhotos[1] ?? pixelPhotos[0],
    [],
  );

  if (id === 'coding') {
    return (
      <div
        data-loadout-visual="coding"
        className="flex h-full w-full flex-col justify-between gap-4"
      >
        <ul className="space-y-1.5 font-display text-[clamp(1.7rem,2.7vw,2.6rem)] font-black uppercase leading-[0.9] tracking-[-0.01em] text-ink">
          <li>custom PCs</li>
          <li>hardware</li>
          <li>AI builds</li>
        </ul>
        <div
          aria-hidden="true"
          className="checkerboard h-24 w-full shrink-0 border-[3px] border-ink lg:h-32"
        />
      </div>
    );
  }

  if (id === 'gaming') {
    const gamingPanel = LOADOUT_PANELS.find((p) => p.id === 'gaming');
    const games = gamingPanel?.items ?? [];
    const itemLinks = gamingPanel?.itemLinks ?? {};
    return (
      <ul
        data-loadout-visual="gaming"
        className="flex h-full w-full flex-col justify-between gap-0.5 font-display text-[clamp(1.2rem,1.8vw,1.85rem)] font-extrabold uppercase leading-[0.95] tracking-[-0.005em] text-paper"
      >
        {games.map((game) => {
          const href = itemLinks[game];
          return (
            <li
              key={game}
              className="border-b border-paper/20 last:border-b-0"
            >
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-loadout-game-link={game}
                  aria-label={`${game} official website (opens in a new tab)`}
                  className="group/game flex min-h-[44px] w-full items-center justify-between gap-2 py-1 text-paper transition-colors hover:text-cyan focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 lg:min-h-[34px] lg:py-1"
                >
                  <span className="truncate group-hover/game:underline group-hover/game:underline-offset-4">
                    {game}
                  </span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 font-mono text-[13px] font-bold opacity-70 transition-opacity group-hover/game:opacity-100"
                  >
                    &#8599;
                  </span>
                </a>
              ) : (
                <span className="block py-1">{game}</span>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  if (id === 'music') {
    return <MusicCoverMosaic />;
  }

  return (
    <div
      data-loadout-visual="photography"
      className="relative h-full min-h-[190px] w-full overflow-hidden border-[3px] border-ink bg-ink lg:min-h-0"
    >
      {photo ? (
        <picture className="block h-full w-full">
          <source type="image/webp" srcSet={photo.duo.webp} />
          <img
            src={photo.duo.jpeg}
            width={photo.duo.width}
            height={photo.duo.height}
            loading="lazy"
            decoding="async"
            alt="Featured duotone photograph"
            className="h-full w-full object-cover"
          />
        </picture>
      ) : null}
    </div>
  );
}

export function Loadout() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const headingDriftRef = useRef<HTMLDivElement | null>(null);
  const headingHitRef = useRef<HTMLDivElement | null>(null);
  const halftoneRef = useRef<HTMLDivElement | null>(null);
  const headerCrosshairRef = useRef<HTMLSpanElement | null>(null);
  const markRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null);

  // Single scrubbed ScrollTrigger for decorative backdrop, panel marks, and heading drift
  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    return createSectionParallax(
      root,
      [
        { el: halftoneRef.current, speed: -0.35, name: 'loadout-halftone' },
        { el: headerCrosshairRef.current, speed: 0.55, name: 'loadout-header-crosshair' },
        ...LOADOUT_PANELS.map((panel, idx) => ({
          el: markRefs.current[idx] ?? null,
          speed: PANEL_MARK_SPEEDS[idx] ?? 0.35,
          name: `loadout-mark-${panel.id}`,
        })),
      ],
      {
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.4,
        headingDrift: { el: headingDriftRef.current, dir: -1, px: 40 },
      },
    );
  }, []);

  useSectionReveal(sectionRef, (root) => {
    const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-loadout-panel]'));
    const hitHandle = prepareHeadingHit(headingHitRef.current, -1);

    return {
      prepare: () => {
        gsap.set(panels, { opacity: 0, x: 0, y: 0, willChange: 'transform, opacity' });
      },
      play: (tl) => {
        hitHandle?.play(tl, 0);
        panels.forEach((panel, idx) => {
          pop(panel, PANEL_POP_VARIANTS[idx % PANEL_POP_VARIANTS.length], {
            timeline: tl,
            position: 0.16 + idx * 0.08,
          });
        });
        tl.eventCallback('onComplete', () => {
          gsap.set(panels, { clearProps: 'willChange' });
        });
      },
      finishInstant: () => {
        hitHandle?.finish();
        gsap.set(panels, { opacity: 1, x: 0, y: 0, clearProps: 'willChange' });
      },
      revert: () => {},
      isHidden: () =>
        panels.some((p) => parseFloat(getComputedStyle(p).opacity || '1') < 0.99),
    };
  });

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
      className="relative overflow-clip bg-ink px-4 py-12 text-paper sm:px-8 lg:flex lg:min-h-[100svh] lg:flex-col lg:justify-center lg:px-12 lg:py-8"
    >
      <div
        ref={halftoneRef}
        aria-hidden="true"
        className="halftone pointer-events-none absolute top-0 right-0 z-0 h-[190px] w-[240px] opacity-20 sm:h-[220px] sm:w-[320px]"
        style={{ '--halftone-color': '#7B2CFF', '--halftone-size': '14px' } as CSSProperties}
      />

      <div className="relative z-10 mx-auto w-full max-w-[1344px]">
        <div className="mb-5 flex items-end justify-between gap-6 lg:mb-6">
          <HeadingHit
            driftRef={headingDriftRef}
            hitRef={headingHitRef}
            blockClassName="bg-pink"
            lineClassName="bg-cyan"
          >
            <h2
              id="loadout-heading"
              data-loadout-heading=""
              className="hud-display text-left text-[clamp(3.2rem,8.4vw,6.8rem)] text-ink"
            >
              LOADOUT
            </h2>
          </HeadingHit>

          <span
            ref={headerCrosshairRef}
            aria-hidden="true"
            data-loadout-mark="header-crosshair"
            className="pointer-events-none hidden pb-2 text-cyan sm:inline-flex"
          >
            <Crosshair size={24} />
          </span>
        </div>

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
            setActiveIndex(pinnedIndex);
          }}
          onBlur={(e) => {
            const nextFocused = e.relatedTarget as Node | null;
            if (canHoverDesktop() && (!nextFocused || !e.currentTarget.contains(nextFocused))) {
              setPinnedIndex(null);
              setActiveIndex(null);
            }
          }}
          className="loadout-grid flex flex-col gap-3 lg:grid lg:h-[min(560px,calc(100svh-12.5rem))]"
        >
          {LOADOUT_PANELS.map((panel, index) => {
            const isExpanded = activeIndex === index;
            const countLabel = formatLoadoutCount(panel);
            const contentId = `loadout-panel-content-${panel.id}`;
            const titleSizeClass = isExpanded
              ? 'text-[clamp(2rem,3.4vw,3.4rem)]'
              : 'text-[clamp(1.35rem,2vw,2.2rem)]';
            const linkToneClass =
              panel.textClass === 'text-ink'
                ? 'border-ink bg-ink text-paper hover:bg-transparent hover:text-ink'
                : 'border-paper bg-paper text-ink hover:bg-transparent hover:text-paper';

            const togglePanel = () => {
              if (canHoverDesktop()) {
                if (pinnedIndex === index) {
                  setPinnedIndex(null);
                  setActiveIndex(null);
                } else {
                  setPinnedIndex(index);
                  setActiveIndex(index);
                }
              } else {
                setPinnedIndex((prev) => (prev === index ? null : index));
                setActiveIndex((prev) => (prev === index ? null : index));
              }
            };

            return (
              <article
                key={panel.id}
                data-loadout-panel={panel.id}
                onMouseEnter={() => {
                  if (canHoverDesktop()) {
                    setActiveIndex(index);
                  }
                }}
                onClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest('a, button')) return;
                  togglePanel();
                }}
                className={`relative flex min-w-0 cursor-pointer flex-col overflow-hidden ${panel.surfaceClass} ${panel.textClass} ${panel.borderClass ?? ''}`}
              >
                <button
                  ref={(el) => {
                    buttonRefs.current[index] = el;
                  }}
                  type="button"
                  data-loadout-trigger={panel.id}
                  aria-expanded={isExpanded}
                  aria-controls={isExpanded ? contentId : undefined}
                  onClick={togglePanel}
                  onFocus={() => {
                    if (canHoverDesktop()) {
                      setActiveIndex(index);
                    }
                  }}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className="flex min-h-[72px] w-full shrink-0 flex-col justify-start px-4 pb-2 pt-4 text-left cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:-outline-offset-3 lg:px-4 lg:pb-3 lg:pt-4"
                >
                  {/* Top row: panel word at top + count + decorative mark */}
                  <div className="w-full shrink-0">
                    <div className="flex w-full items-start justify-between gap-2">
                      <span
                        data-loadout-title={panel.id}
                        className={`hud-display block whitespace-nowrap ${titleSizeClass}`}
                      >
                        {panel.title}
                      </span>

                      <span
                        ref={(el) => {
                          markRefs.current[index] = el;
                        }}
                        aria-hidden="true"
                        data-loadout-mark={panel.id}
                        className={`pointer-events-none shrink-0 pt-1 ${
                          index === 3 ? 'hidden lg:inline-flex' : 'inline-flex'
                        }`}
                      >
                        {panel.mark === 'crosshair' ? <Crosshair size={18} /> : <Sparkle size={16} />}
                      </span>
                    </div>

                    <span
                      data-loadout-count={panel.id}
                      className="mt-1 block font-mono text-[12px] font-medium uppercase tracking-[0.02em] opacity-85"
                    >
                      {countLabel}
                    </span>
                  </div>
                </button>

                {/* Desktop: rich visual always fills collapsed panels. Mobile: shown inside accordion when open. */}
                <div
                  className={`min-h-0 w-full flex-1 flex-col px-4 pb-4 ${
                    isExpanded ? 'flex' : 'hidden lg:flex'
                  }`}
                >
                  <PanelVisual id={panel.id} />
                </div>

                {/* Expanding adds the copy description */}
                {isExpanded && (
                  <div
                    id={contentId}
                    data-loadout-content={panel.id}
                    className="w-full shrink-0 px-4 pb-4"
                  >
                    <div className="border-t-2 border-current/25 pt-3">
                      <p className="max-w-[44ch] font-sans text-[14px] font-medium leading-[1.45] sm:text-[15px]">
                        {panel.description}
                      </p>
                    </div>
                  </div>
                )}

                {isExpanded && panel.link && (
                  <div className="px-4 pb-4">
                    <a
                      href={panel.link.href}
                      data-loadout-link={panel.id}
                      className={`inline-flex min-h-[44px] items-center border-[2px] px-4 py-2 font-sans text-[14px] font-semibold uppercase tracking-[0.02em] focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2 ${linkToneClass}`}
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
