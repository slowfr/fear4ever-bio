import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Barcode, Burst, Crosshair, Sparkle } from '../components/marks';
import { SPOTIFY_PLAYLIST_URL } from '../config';
import { FAVORITE_SONGS, type FavoriteSongEntry } from '../data/favoriteSongs';
import { MOTION_CONFIG, prefersReducedMotionNow, useReducedMotion } from '../lib/motion';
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

      <div className="mt-3 max-w-[260px] space-y-0.5 text-left">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-extrabold leading-none tabular-nums text-ink">
            {String(rank).padStart(2, '0')}
          </span>
          <h3 className="font-sans text-base font-semibold leading-tight text-ink">
            {song.title}
          </h3>
        </div>
        <p className="font-sans text-sm font-medium leading-snug text-ink">{song.artist}</p>
        {song.externalUrl ? (
          <a
            href={song.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rotation-control inline-block pt-0.5 font-mono text-[11px] font-medium underline underline-offset-2 text-ink hover:text-purple"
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

  // ScrollTrigger entrance choreography (once, start 'top 75%', transform & opacity only)
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) {
      return;
    }

    const onEl = onRef.current;
    const repeatEl = repeatRef.current;
    const b1 = bubbleRefs.current[0];
    const b2 = bubbleRefs.current[1];
    const b3 = bubbleRefs.current[2];
    const rowEls = rowRefs.current.filter((el): el is HTMLDivElement => el !== null);
    const edgeEls = [edgeTopRef.current, edgeBottomRef.current].filter(
      (el): el is HTMLDivElement => el !== null,
    );
    const bubblesOrder = [b2, b3, b1].filter((el): el is HTMLDivElement => el !== null);
    const allEls = [
      ...(onEl ? [onEl] : []),
      ...(repeatEl ? [repeatEl] : []),
      ...bubblesOrder,
      ...rowEls,
      ...edgeEls,
    ];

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
        gsap.set(allEls, { opacity: 1, x: 0, y: 0, scale: 1, clearProps: 'willChange' });
        return;
      }

      tl = gsap.timeline({
        onComplete: () => {
          gsap.set(allEls, { clearProps: 'willChange' });
        },
      });

      if (onEl) {
        tl.to(
          onEl,
          { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(1.8)' },
          0,
        );
      }
      if (repeatEl) {
        tl.to(
          repeatEl,
          { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(1.8)' },
          0.12,
        );
      }
      bubblesOrder.forEach((el, idx) => {
        tl!.to(
          el,
          { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(1.4)' },
          0.26 + idx * 0.09,
        );
      });
      if (rowEls.length > 0) {
        tl.to(
          rowEls,
          { opacity: 1, x: 0, duration: 0.36, stagger: 0.07, ease: 'power3.out' },
          0.56,
        );
      }
      if (edgeEls.length > 0) {
        tl.set(edgeEls, { opacity: 1 }, 0.92);
      }
    };

    const rect = section.getBoundingClientRect();
    const alreadyPast = rect.top <= window.innerHeight * 0.85;

    if (prefersReducedMotionNow() || alreadyPast || entranceDoneRef.current) {
      finish(true);
      return;
    }

    if (onEl) gsap.set(onEl, { opacity: 0, scale: 0.85 });
    if (repeatEl) gsap.set(repeatEl, { opacity: 0, scale: 0.85 });
    gsap.set(bubblesOrder, { opacity: 0, y: 60 });
    gsap.set(rowEls, { opacity: 0, x: -24 });
    gsap.set(edgeEls, { opacity: 0 });

    trigger = ScrollTrigger.create({
      trigger: section,
      start: 'top 75%',
      once: true,
      onEnter: () => finish(false),
      onLeave: () => finish(true),
      onEnterBack: () => finish(true),
    });

    const onHashJump = () => {
      if (window.location.hash === '#rotation') {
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

  const pauseBobs = !inView || reduced;

  return (
    <section
      id="rotation"
      ref={sectionRef}
      aria-labelledby="rotation-heading"
      className={`rotation-surface relative w-full overflow-x-clip py-12 sm:py-16 lg:py-20 text-ink scroll-mt-12 ${
        pauseBobs ? 'rotation-paused' : ''
      }`}
    >
      {/* Static pink-tinted halftone dots in two corners */}
      <div
        aria-hidden="true"
        className="halftone rotation-halftone-pink pointer-events-none absolute top-0 right-0 z-0 h-[240px] w-[260px] sm:h-[320px] sm:w-[420px]"
      />
      <div
        aria-hidden="true"
        className="halftone rotation-halftone-pink pointer-events-none absolute bottom-0 left-0 z-0 h-[220px] w-[240px] sm:h-[300px] sm:w-[380px]"
      />

      {/* Four corner registration crosshairs (desktop poster edges, kept clear of text) */}
      <div aria-hidden="true" className="pointer-events-none hidden sm:block absolute top-3 left-3 z-[2] text-ink/40">
        <Crosshair size={16} />
      </div>
      <div aria-hidden="true" className="pointer-events-none hidden sm:block absolute top-3 right-3 z-[2] text-ink/40">
        <Crosshair size={16} />
      </div>
      <div aria-hidden="true" className="pointer-events-none hidden sm:block absolute bottom-3 left-3 z-[2] text-ink/40">
        <Crosshair size={16} />
      </div>
      <div aria-hidden="true" className="pointer-events-none hidden sm:block absolute bottom-3 right-3 z-[2] text-ink/40">
        <Crosshair size={16} />
      </div>

      {/* Static translucent decorative glass bubbles (3 desktop, 1 mobile, clear of text/buttons) */}
      <GlassBubbleDecor
        size={96}
        className="hidden md:block absolute top-[120px] right-[10%] z-[1]"
      />
      <GlassBubbleDecor
        size={56}
        className="absolute top-[112px] right-[14px] md:top-[245px] md:right-[22%] z-[1]"
      />
      <GlassBubbleDecor
        size={112}
        className="hidden md:block absolute bottom-[124px] right-[7%] z-[1]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-10 lg:px-14">
        {/* Top poster edge row */}
        <div
          ref={edgeTopRef}
          className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ink/20 pb-3 font-mono text-xs font-bold uppercase tracking-[0.08em] text-ink"
        >
          <span>6 tracks</span>
          <div data-rotation-mark="barcode" aria-hidden="true" className="pointer-events-none hidden md:block text-ink">
            <Barcode seed={TITLE_SEED} width={116} height={22} />
          </div>
          <span>30 s previews</span>
        </div>

        {/* Heading area + non-overlapping Sparkles and Burst */}
        <div className="relative mt-8 sm:mt-10 flex items-start justify-between gap-6">
          <div className="relative inline-block pr-[0.14em] pb-[0.12em]">
            <h2
              id="rotation-heading"
              aria-label="On repeat"
              className="rotation-heading-font m-0 text-[clamp(3.3rem,8.4vw,7.4rem)] uppercase tracking-[0.01em]"
            >
              <span ref={onRef} className="relative block">
                <span aria-hidden="true" className="block relative">
                  <span
                    className="pointer-events-none select-none absolute left-[0.06em] top-[0.06em] text-purple"
                  >
                    ON
                  </span>
                  <span
                    className="pointer-events-none select-none absolute left-[0.03em] top-[0.03em] text-purple"
                  >
                    ON
                  </span>
                  <span className="relative block text-pink">ON</span>
                </span>
              </span>
              <span ref={repeatRef} className="relative block mt-1">
                <span aria-hidden="true" className="block relative">
                  <span
                    className="pointer-events-none select-none absolute left-[0.06em] top-[0.06em] text-purple"
                  >
                    REPEAT
                  </span>
                  <span
                    className="pointer-events-none select-none absolute left-[0.03em] top-[0.03em] text-purple"
                  >
                    REPEAT
                  </span>
                  <span className="relative block text-pink">REPEAT</span>
                </span>
              </span>
            </h2>

            {/* Two white sparkle glints positioned cleanly beside the heading letters */}
            <div
              data-rotation-mark="sparkle-1"
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 -right-8 sm:-right-10 text-white"
            >
              <Sparkle size={22} />
            </div>
            <div
              data-rotation-mark="sparkle-2"
              aria-hidden="true"
              className="pointer-events-none hidden md:block absolute top-[44%] -right-12 text-white"
            >
              <Sparkle size={18} />
            </div>
          </div>

          <div
            data-rotation-mark="burst"
            aria-hidden="true"
            className="pointer-events-none shrink-0 mt-16 md:mt-6 md:mr-[18%] text-ink"
          >
            <Burst size={30} />
          </div>
        </div>

        {/* Asymmetrical podium (#1, #2, #3), left aligned with heading grid */}
        <div className="mt-10 sm:mt-12 grid grid-cols-1 gap-8 md:grid-cols-12 md:items-end md:gap-6">
          {podium[0] ? (
            <div className="md:col-span-5">
              <PodiumBubble
                song={podium[0]}
                rank={1}
                isPlaying={state.playingId === podium[0].id}
                progress={state.progressById[podium[0].id] ?? 0}
                unavailable={state.unavailableIds.includes(podium[0].id)}
                onToggle={(song) => toggle(song)}
                sizeClass="h-[min(72vw,280px)] w-[min(72vw,280px)] md:h-[clamp(220px,20vw,320px)] md:w-[clamp(220px,20vw,320px)]"
                bobClass="rotation-bob-1"
                wrapperRef={(el) => {
                  bubbleRefs.current[0] = el;
                }}
              />
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-4 items-start md:contents">
            {podium[1] ? (
              <div className="md:col-span-3 md:pb-16">
                <PodiumBubble
                  song={podium[1]}
                  rank={2}
                  isPlaying={state.playingId === podium[1].id}
                  progress={state.progressById[podium[1].id] ?? 0}
                  unavailable={state.unavailableIds.includes(podium[1].id)}
                  onToggle={(song) => toggle(song)}
                  sizeClass="h-[38vw] w-[38vw] max-w-[162px] max-h-[162px] md:max-w-none md:max-h-none md:h-[clamp(160px,13vw,210px)] md:w-[clamp(160px,13vw,210px)]"
                  bobClass="rotation-bob-2"
                  wrapperRef={(el) => {
                    bubbleRefs.current[1] = el;
                  }}
                />
              </div>
            ) : null}

            {podium[2] ? (
              <div className="md:col-span-4 md:pt-8">
                <PodiumBubble
                  song={podium[2]}
                  rank={3}
                  isPlaying={state.playingId === podium[2].id}
                  progress={state.progressById[podium[2].id] ?? 0}
                  unavailable={state.unavailableIds.includes(podium[2].id)}
                  onToggle={(song) => toggle(song)}
                  sizeClass="h-[38vw] w-[38vw] max-w-[162px] max-h-[162px] md:max-w-none md:max-h-none md:h-[clamp(160px,13vw,210px)] md:w-[clamp(160px,13vw,210px)]"
                  bobClass="rotation-bob-3"
                  wrapperRef={(el) => {
                    bubbleRefs.current[2] = el;
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>

        {/* Tracks 4-6 slim lilac-tint pill rows */}
        <div className="mt-12 sm:mt-14 space-y-3.5 max-w-[820px]">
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
                className="rotation-pill rounded-full px-3 py-2.5 sm:px-4 sm:py-3 flex items-center gap-3 sm:gap-4"
              >
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-white bg-ink">
                  <CoverImage src={song.coverUrl} alt={`${song.title} cover`} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-display text-lg font-extrabold leading-none tabular-nums text-ink">
                      {String(idx + 4).padStart(2, '0')}
                    </span>
                    <span className="font-sans text-base font-semibold leading-tight text-ink truncate">
                      {song.title}
                    </span>
                    <span className="font-sans text-sm font-medium text-ink truncate">
                      {song.artist}
                    </span>
                  </div>

                  {/* Thin progress line */}
                  <div className="mt-2 h-[3px] w-full overflow-hidden bg-ink/20">
                    <div
                      data-progress-line={song.id}
                      className="h-full w-full origin-left bg-ink"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress))})` }}
                    />
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    {song.externalUrl ? (
                      <a
                        href={song.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rotation-control font-mono text-[11px] font-medium underline underline-offset-2 text-ink hover:text-purple"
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
          className="mt-12 sm:mt-14 flex flex-wrap items-center justify-between gap-4 border-t-2 border-ink/20 pt-4"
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
            className="rotation-control font-mono text-xs font-bold uppercase tracking-[0.06em] text-ink underline underline-offset-4 hover:text-purple"
          >
            open the full playlist
          </a>
        </div>
      </div>
    </section>
  );
}
