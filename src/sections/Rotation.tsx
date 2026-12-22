import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Barcode, Burst, Sparkle } from '../components/marks';
import { SPOTIFY_PLAYLIST_URL } from '../config';
import { FAVORITE_SONGS, type FavoriteSongEntry } from '../data/favoriteSongs';
import { HeadingHit } from '../components/HeadingHit';
import { useReducedMotion, useSectionReveal } from '../lib/motion';
import {
  createSectionParallax,
  pop,
  prepareHeadingHit,
  prepareRevealLines,
  type RevealLinesHandle,
} from '../lib/scroll';
import { usePreviewPlayer } from '../lib/preview';

gsap.registerPlugin(ScrollTrigger);

const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const TITLE_SEED = FAVORITE_SONGS.map((s) => s.title).join('|');

function PlayIcon({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
    </svg>
  );
}

function PauseIcon({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <rect x="6" y="5" width="4.5" height="14" />
      <rect x="13.5" y="5" width="4.5" height="14" />
    </svg>
  );
}

function GlassBubbleDecor({ size, className = '' }: { size: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`pointer-events-none select-none ${className}`}
    >
      <circle cx="50" cy="50" r="48" fill="rgba(255,255,255,0.35)" stroke="#FFFFFF" strokeWidth="2" />
      <path
        d="M 24 44 A 30 30 0 0 1 56 18 A 34 34 0 0 0 24 44 Z"
        fill="rgba(255,255,255,0.65)"
      />
    </svg>
  );
}

function CoverImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className="flex h-full w-full items-center justify-center bg-ink text-paper font-display text-2xl font-extrabold"
      >
        {alt.slice(0, 1).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

interface PodiumBubbleProps {
  song: FavoriteSongEntry;
  rank: number;
  isPlaying: boolean;
  progress: number;
  unavailable: boolean;
  onToggle: (song: FavoriteSongEntry) => void;
  sizeClass: string;
  bobClass: string;
  wrapperRef: (el: HTMLDivElement | null) => void;
  className?: string;
}

function PodiumBubble({
  song,
  rank,
  isPlaying,
  progress,
  unavailable,
  onToggle,
  sizeClass,
  bobClass,
  wrapperRef,
  className = '',
}: PodiumBubbleProps) {
  const dashOffset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, progress)));
  const ariaLabel = isPlaying
    ? `Pause preview of ${song.title} by ${song.artist}`
    : `Play preview of ${song.title} by ${song.artist}`;

  return (
    <div ref={wrapperRef} className={`flex flex-col items-start ${className}`}>
      <div className={bobClass}>
        <button
          type="button"
          onClick={() => onToggle(song)}
          aria-label={ariaLabel}
          aria-pressed={isPlaying}
          data-track-id={song.id}
          className={`rotation-bubble-btn group relative block cursor-pointer rounded-full bg-transparent p-1 ${sizeClass}`}
        >
          {/* Progress ring SVG (ink stroke 3px, updated from timeupdate events only) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(10,10,15,0.16)"
              strokeWidth="3"
            />
            <circle
              data-progress-ring={song.id}
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth="3"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>

          {/* Inner circular glass bubble */}
          <span className="relative block h-full w-full overflow-hidden rounded-full border-[3px] border-white bg-ink">
            <CoverImage src={song.coverUrl} alt={`${song.title} cover`} />

            {/* Flat white crescent highlight overlay at 18% opacity */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <path
                d="M 14 50 A 38 38 0 0 1 64 13 A 42 42 0 0 0 14 50 Z"
                fill="#FFFFFF"
                fillOpacity="0.18"
              />
            </svg>

            {/* Centre play/pause glyph */}
            <span
              aria-hidden="true"
              className={`absolute inset-0 flex items-center justify-center transition-opacity duration-150 ${
                isPlaying
                  ? 'opacity-100'
                  : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100'
              }`}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white bg-ink/80 text-paper">
                {isPlaying ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5 ml-0.5" />}
              </span>
            </span>
          </span>
        </button>
      </div>

      <div className="mt-3 max-w-[260px] space-y-0.5 text-left sm:mt-0">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-extrabold leading-none tabular-nums text-ink">
            {String(rank).padStart(2, '0')}
          </span>
          <h3 data-rotation-podium-title="" className="font-sans text-base font-semibold leading-tight text-ink">
            {song.title}
          </h3>
        </div>
        <p data-rotation-podium-artist="" className="font-sans text-sm font-medium leading-snug text-ink">{song.artist}</p>
        {song.externalUrl ? (
          <a
            href={song.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rotation-control inline-flex min-h-[44px] items-center font-mono text-[12px] font-medium underline underline-offset-2 text-ink hover:text-purple"
          >
            open in Spotify
          </a>
        ) : null}
        {unavailable ? (
          <p role="status" className="pt-0.5 font-mono text-[11px] font-bold text-ink">
            preview unavailable
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function Rotation() {
  const sectionRef = useRef<HTMLElement>(null);
  const headingDriftRef = useRef<HTMLDivElement>(null);
  const headingHitRef = useRef<HTMLDivElement>(null);
  const halftoneTopRef = useRef<HTMLDivElement>(null);
  const halftoneBottomRef = useRef<HTMLDivElement>(null);
  const glassRefs = useRef<(HTMLDivElement | null)[]>([]);
  const podiumDriftRefs = useRef<(HTMLDivElement | null)[]>([]);
  const onRef = useRef<HTMLSpanElement>(null);
  const repeatRef = useRef<HTMLSpanElement>(null);
  const bubbleRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const edgeTopRef = useRef<HTMLDivElement>(null);
  const edgeBottomRef = useRef<HTMLDivElement>(null);
  const entranceDoneRef = useRef(false);

  const [inView, setInView] = useState(false);
  const reduced = useReducedMotion();
  const { state, toggle, setVolume } = usePreviewPlayer();

  const podium = FAVORITE_SONGS.slice(0, 3);
  const rows = FAVORITE_SONGS.slice(3, 6);

  // Pause idle CSS bubble bobs whenever the section is off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Single scrubbed ScrollTrigger for halftones, 3 glass bubbles (0.7 to 1.5), and podium counter-drifts (±20 px)
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) {
      return;
    }
    return createSectionParallax(
      section,
      [
        { el: halftoneTopRef.current, speed: -0.35, name: 'rotation-halftone-top' },
        { el: halftoneBottomRef.current, speed: -0.45, name: 'rotation-halftone-bottom' },
        { el: glassRefs.current[0] ?? null, speed: 0.45, name: 'rotation-glass-0' },
        { el: glassRefs.current[1] ?? null, speed: 0.85, name: 'rotation-glass-1' },
        { el: podiumDriftRefs.current[0] ?? null, speed: -0.18, name: 'rotation-podium-1' },
        { el: podiumDriftRefs.current[1] ?? null, speed: 0.16, name: 'rotation-podium-2' },
        { el: podiumDriftRefs.current[2] ?? null, speed: -0.16, name: 'rotation-podium-3' },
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
    const onEl = onRef.current;
    const repeatEl = repeatRef.current;
    const headingLines = [onEl, repeatEl].filter((el): el is HTMLSpanElement => el !== null);
    const b1 = bubbleRefs.current[0];
    const b2 = bubbleRefs.current[1];
    const b3 = bubbleRefs.current[2];
    const rowEls = rowRefs.current.filter((el): el is HTMLDivElement => el !== null);
    const edgeTopEl = edgeTopRef.current;
    const edgeBottomEl = edgeBottomRef.current;
    const bubblesOrder = [b2, b3, b1].filter((el): el is HTMLDivElement => el !== null);
    const allEls = [
      ...headingLines,
      ...bubblesOrder,
      ...rowEls,
      ...(edgeTopEl ? [edgeTopEl] : []),
      ...(edgeBottomEl ? [edgeBottomEl] : []),
    ];
    const podiumTextEls = Array.from(
      section.querySelectorAll<HTMLElement>('[data-rotation-podium-title], [data-rotation-podium-artist]'),
    );
    const hitHandle = prepareHeadingHit(headingHitRef.current, 1);
    let revealHandles: RevealLinesHandle[] = [];

    const setFinal = () => {
      entranceDoneRef.current = true;
      hitHandle?.finish();
      revealHandles.forEach((h) => h.finish());
      gsap.set(allEls, {
        opacity: 1,
        x: 0,
        y: 0,
        yPercent: 0,
        scale: 1,
        scaleX: 1,
        clearProps: 'willChange',
      });
    };

    return {
      prepare: () => {
        if (entranceDoneRef.current) return;
        revealHandles = podiumTextEls
          .map((el) => prepareRevealLines(el))
          .filter((h): h is RevealLinesHandle => h !== null);
        if (edgeTopEl) gsap.set(edgeTopEl, { opacity: 1, scaleX: 0, transformOrigin: 'left' });
        if (headingLines.length > 0) gsap.set(headingLines, { yPercent: 105, opacity: 1 });
        gsap.set(bubblesOrder, { opacity: 0, x: 0, y: 0 });
        rowEls.forEach((el, idx) => {
          const x = idx === 0 ? -44 : idx === 1 ? 44 : 0;
          const y = idx === 2 ? 60 : 0;
          gsap.set(el, { opacity: 0, x, y });
        });
        if (edgeBottomEl) gsap.set(edgeBottomEl, { opacity: 1, scaleX: 0, transformOrigin: 'left' });
      },
      play: (tl) => {
        if (entranceDoneRef.current) {
          setFinal();
          return;
        }
        entranceDoneRef.current = true;
        if (edgeTopEl) pop(edgeTopEl, 'wipe', { timeline: tl, position: 0, duration: 0.4 });
        hitHandle?.play(tl, 0);
        if (headingLines.length > 0) {
          tl.to(headingLines, { yPercent: 0, duration: 0.5, stagger: 0.05, ease: 'expo.out' }, 0.04);
        }
        const bubbleVariants = ['slideLeft', 'rise', 'slideRight'] as const;
        bubblesOrder.forEach((el, idx) => {
          pop(el, bubbleVariants[idx % bubbleVariants.length], {
            timeline: tl,
            position: 0.16 + idx * 0.08,
            duration: 0.52,
          });
        });
        revealHandles.forEach((h, idx) => {
          h.play(tl, 0.28 + idx * 0.04);
        });
        const rowVariants = ['slideLeft', 'slideRight', 'rise'] as const;
        rowEls.forEach((el, idx) => {
          pop(el, rowVariants[idx % rowVariants.length], {
            timeline: tl,
            position: 0.46 + idx * 0.08,
            duration: 0.42,
          });
        });
        if (edgeBottomEl) pop(edgeBottomEl, 'wipe', { timeline: tl, position: 0.74, duration: 0.4 });
        tl.eventCallback('onComplete', () => {
          gsap.set(allEls, { clearProps: 'willChange' });
        });
      },
      finishInstant: setFinal,
      revert: () => {
        revealHandles.forEach((h) => h.revert());
      },
      isHidden: () =>
        bubblesOrder.some((el) => parseFloat(getComputedStyle(el).opacity || '1') < 0.99),
    };
  }, [reduced]);

  const pauseBobs = !inView || reduced;

  return (
    <section
      id="rotation"
      ref={sectionRef}
      aria-labelledby="rotation-heading"
      className={`rotation-surface relative w-full overflow-clip pb-12 pt-0 sm:pb-14 lg:pb-14 text-ink scroll-mt-12 ${
        pauseBobs ? 'rotation-paused' : ''
      }`}
    >
      {/* Static 6px flat checkerboard accent strip */}
      <div
        aria-hidden="true"
        data-rotation-checkerboard=""
        className="checkerboard h-[6px] w-full"
        style={{ '--checker-size': '3px', '--checker-a': '#0A0A0F', '--checker-b': '#FF2D87' } as React.CSSProperties}
      />

      {/* Static pink-tinted halftone dots in two corners */}
      <div
        ref={halftoneTopRef}
        aria-hidden="true"
        className="halftone rotation-halftone-pink pointer-events-none absolute top-0 right-0 z-0 h-[220px] w-[260px] sm:h-[280px] sm:w-[400px]"
      />
      <div
        ref={halftoneBottomRef}
        aria-hidden="true"
        className="halftone rotation-halftone-pink pointer-events-none absolute bottom-0 left-0 z-0 h-[200px] w-[240px] sm:h-[260px] sm:w-[360px]"
      />

      {/* Exactly 2 decorative glass circles (1 mobile, 2 desktop) */}
      <div
        ref={(el) => {
          glassRefs.current[0] = el;
        }}
        aria-hidden="true"
        className="pointer-events-none hidden md:block absolute top-[120px] right-[3%] z-[1]"
      >
        <GlassBubbleDecor size={84} />
      </div>
      <div
        ref={(el) => {
          glassRefs.current[1] = el;
        }}
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute md:top-[420px] md:right-[3%] sm:top-[220px] sm:right-[14px] z-[1]"
      >
        <GlassBubbleDecor size={56} />
      </div>

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 pt-8 sm:px-10 sm:pt-10 lg:px-14 lg:pt-8">
        {/* Top poster edge row */}
        <div
          ref={edgeTopRef}
          className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ink/20 pb-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-ink"
        >
          <span>6 tracks</span>
          <div data-rotation-mark="barcode" aria-hidden="true" className="pointer-events-none hidden md:block text-ink">
            <Barcode seed={TITLE_SEED} width={116} height={22} />
          </div>
          <span>30 s previews</span>
        </div>

        {/* Row 1 (12 cols): Heading cols 1-5, #1 bubble large cols 6-12 beside it */}
        <div className="mt-6 grid grid-cols-1 items-center gap-8 md:mt-7 md:grid-cols-12 md:gap-6">
          <div className="relative md:col-span-5 flex items-start justify-between gap-4">
            <div className="relative inline-block">
              <HeadingHit
                driftRef={headingDriftRef}
                hitRef={headingHitRef}
                blockClassName="bg-ink"
                lineClassName="bg-cyan"
                innerClassName="px-4 py-2 sm:px-5 sm:py-3"
              >
                <h2
                  id="rotation-heading"
                  aria-label="On repeat"
                  className="rotation-heading-font m-0 pr-[0.08em] pb-[0.06em] text-[clamp(3.1rem,7vw,6.2rem)] uppercase tracking-[0.01em]"
                >
                  <span className="block overflow-hidden pb-[0.14em] -mb-[0.14em] pr-[0.1em]">
                    <span ref={onRef} className="relative block">
                      <span aria-hidden="true" className="block relative">
                        <span className="pointer-events-none select-none absolute left-[0.06em] top-[0.06em] text-purple">
                          ON
                        </span>
                        <span className="pointer-events-none select-none absolute left-[0.03em] top-[0.03em] text-purple">
                          ON
                        </span>
                        <span className="relative block text-pink">ON</span>
                      </span>
                    </span>
                  </span>
                  <span className="block overflow-hidden pb-[0.14em] -mb-[0.14em] pr-[0.1em] mt-1">
                    <span ref={repeatRef} className="relative block">
                      <span aria-hidden="true" className="block relative">
                        <span className="pointer-events-none select-none absolute left-[0.06em] top-[0.06em] text-purple">
                          REPEAT
                        </span>
                        <span className="pointer-events-none select-none absolute left-[0.03em] top-[0.03em] text-purple">
                          REPEAT
                        </span>
                        <span className="relative block text-pink">REPEAT</span>
                      </span>
                    </span>
                  </span>
                </h2>
              </HeadingHit>

              <div
                data-rotation-mark="sparkle-1"
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 -right-7 text-ink"
              >
                <Sparkle size={20} />
              </div>
            </div>

            <div
              data-rotation-mark="burst"
              aria-hidden="true"
              className="pointer-events-none shrink-0 mt-2 md:hidden text-ink"
            >
              <Burst size={28} />
            </div>
          </div>

          {podium[0] ? (
            <div
              ref={(el) => {
                podiumDriftRefs.current[0] = el;
              }}
              className="relative md:col-span-7"
            >
              {/* Flat pink backing card wrapping #1 bubble cleanly */}
              <div
                data-rotation-backing="pink"
                className="relative z-10 w-full border-[3px] border-ink bg-pink p-5 sm:p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
                  <div className="min-w-0 flex-1">
                    <PodiumBubble
                      song={podium[0]}
                      rank={1}
                      isPlaying={state.playingId === podium[0].id}
                      progress={state.progressById[podium[0].id] ?? 0}
                      unavailable={state.unavailableIds.includes(podium[0].id)}
                      onToggle={(song) => toggle(song)}
                      sizeClass="h-[min(64vw,240px)] w-[min(64vw,240px)] md:h-[clamp(200px,17vw,248px)] md:w-[clamp(200px,17vw,248px)]"
                      bobClass="rotation-bob-1"
                      wrapperRef={(el) => {
                        bubbleRefs.current[0] = el;
                      }}
                      className="sm:flex-row sm:items-center sm:gap-6"
                    />
                  </div>
                  <div
                    data-rotation-mark="burst"
                    aria-hidden="true"
                    className="pointer-events-none hidden md:block self-start shrink-0 text-ink"
                  >
                    <Burst size={32} />
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Row 2 (12 cols): #2 and #3 side-by-side */}
        <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 md:mt-8 md:grid-cols-12 md:gap-6">
          {podium[1] ? (
            <div
              ref={(el) => {
                podiumDriftRefs.current[1] = el;
              }}
              className="relative md:col-span-6"
            >
              {/* Flat purple backing block behind #2 bubble */}
              <div
                aria-hidden="true"
                data-rotation-backing="purple"
                className="pointer-events-none absolute left-3 top-3 right-0 bottom-0 z-0 bg-purple border-[3px] border-ink"
              />
              <div className="relative z-10 border-[3px] border-ink bg-paper p-4 sm:p-5 mr-3 mb-3">
                <PodiumBubble
                  song={podium[1]}
                  rank={2}
                  isPlaying={state.playingId === podium[1].id}
                  progress={state.progressById[podium[1].id] ?? 0}
                  unavailable={state.unavailableIds.includes(podium[1].id)}
                  onToggle={(song) => toggle(song)}
                  sizeClass="h-[132px] w-[132px] sm:h-[144px] sm:w-[144px] md:h-[156px] md:w-[156px]"
                  bobClass="rotation-bob-2"
                  wrapperRef={(el) => {
                    bubbleRefs.current[1] = el;
                  }}
                  className="sm:flex-row sm:items-center sm:gap-5"
                />
              </div>
            </div>
          ) : null}

          {podium[2] ? (
            <div
              ref={(el) => {
                podiumDriftRefs.current[2] = el;
              }}
              className="relative md:col-span-6"
            >
              <div className="relative z-10 border-[3px] border-ink bg-paper p-4 sm:p-5">
                <PodiumBubble
                  song={podium[2]}
                  rank={3}
                  isPlaying={state.playingId === podium[2].id}
                  progress={state.progressById[podium[2].id] ?? 0}
                  unavailable={state.unavailableIds.includes(podium[2].id)}
                  onToggle={(song) => toggle(song)}
                  sizeClass="h-[132px] w-[132px] sm:h-[144px] sm:w-[144px] md:h-[156px] md:w-[156px]"
                  bobClass="rotation-bob-3"
                  wrapperRef={(el) => {
                    bubbleRefs.current[2] = el;
                  }}
                  className="sm:flex-row sm:items-center sm:gap-5"
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Tracks 4-6 full width across all 12 columns */}
        <div className="mt-7 grid grid-cols-1 gap-3 md:mt-8 lg:grid-cols-3 lg:gap-4">
          {rows.map((song, idx) => {
            const isPlaying = state.playingId === song.id;
            const progress = state.progressById[song.id] ?? 0;
            const unavailable = state.unavailableIds.includes(song.id);
            const label = isPlaying
              ? `Pause preview of ${song.title} by ${song.artist}`
              : `Play preview of ${song.title} by ${song.artist}`;

            return (
              <div
                key={song.id}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                className="rotation-pill border-[2px] border-ink rounded-full px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-center gap-3"
              >
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-white bg-ink">
                  <CoverImage src={song.coverUrl} alt={`${song.title} cover`} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-display text-lg font-extrabold leading-none tabular-nums text-ink shrink-0">
                      {String(idx + 4).padStart(2, '0')}
                    </span>
                    <span className="font-sans text-[15px] font-semibold leading-tight text-ink truncate">
                      {song.title}
                    </span>
                  </div>
                  <p className="font-sans text-[13px] font-medium text-ink/85 truncate">
                    {song.artist}
                  </p>

                  {/* Thin progress line */}
                  <div className="mt-1.5 h-[3px] w-full overflow-hidden bg-ink/20">
                    <div
                      data-progress-line={song.id}
                      className="h-full w-full origin-left bg-ink"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress))})` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3">
                    {song.externalUrl ? (
                      <a
                        href={song.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rotation-control inline-flex min-h-[44px] items-center font-mono text-[11px] font-medium underline underline-offset-2 text-ink hover:text-purple"
                      >
                        open in Spotify
                      </a>
                    ) : null}
                    {unavailable ? (
                      <span role="status" className="font-mono text-[11px] font-bold text-ink">
                        preview unavailable
                      </span>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggle(song)}
                  aria-label={label}
                  aria-pressed={isPlaying}
                  data-track-id={song.id}
                  className="rotation-control flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-ink bg-paper text-ink transition-colors hover:bg-pink"
                >
                  {isPlaying ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4 ml-0.5" />}
                </button>
              </div>
            );
          })}
        </div>

        {/* Bottom poster edge row */}
        <div
          ref={edgeBottomRef}
          className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t-2 border-ink/20 pt-3 md:mt-8"
        >
          <div className="flex items-center gap-3">
            <label
              htmlFor="rotation-volume"
              className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-ink"
            >
              volume
            </label>
            <input
              id="rotation-volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={state.volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="rotation-control rotation-range w-28 sm:w-36"
            />
            <span className="font-mono text-xs font-bold tabular-nums text-ink w-9">
              {`${Math.round(state.volume * 100)}%`}
            </span>
          </div>

          <a
            href={SPOTIFY_PLAYLIST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rotation-control inline-flex min-h-[44px] items-center font-mono text-xs font-bold uppercase tracking-[0.06em] text-ink underline underline-offset-4 hover:text-purple"
          >
            open the full playlist
          </a>
        </div>
      </div>
    </section>
  );
}
