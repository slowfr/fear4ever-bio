import { useEffect, useState } from 'react';
import { LANYARD_USER_ID } from '../config';
import {
  formatLanyardPresence,
  type FormattedPresence,
  type LanyardApiData,
} from '../lib/lanyard';
import { useReducedMotion } from '../lib/motion';

interface PresenceCardProps {
  heroVisible: boolean;
  className?: string;
}

type FetchState = 'loading' | 'ready' | 'failed';

const EQUALIZER_BARS = [
  { duration: '0.48s', delay: '-0.12s' },
  { duration: '0.64s', delay: '-0.28s' },
  { duration: '0.41s', delay: '-0.05s' },
  { duration: '0.56s', delay: '-0.19s' },
  { duration: '0.45s', delay: '-0.34s' },
  { duration: '0.61s', delay: '-0.09s' },
  { duration: '0.52s', delay: '-0.23s' },
  { duration: '0.43s', delay: '-0.38s' },
  { duration: '0.59s', delay: '-0.16s' },
  { duration: '0.47s', delay: '-0.31s' },
  { duration: '0.66s', delay: '-0.04s' },
  { duration: '0.51s', delay: '-0.21s' },
] as const;

const PROGRESS_SEGMENTS = 24;

export function PresenceCard({ heroVisible, className = '' }: PresenceCardProps) {
  const [state, setState] = useState<FetchState>('loading');
  const [presence, setPresence] = useState<FormattedPresence | null>(null);
  const [brokenAvatarUrl, setBrokenAvatarUrl] = useState<string | null>(null);
  const [brokenArtUrl, setBrokenArtUrl] = useState<string | null>(null);
  const [fetchedAtMs, setFetchedAtMs] = useState<number>(() => Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const reduced = useReducedMotion();

  useEffect(() => {
    let active = true;
    let timerId: number | null = null;
    let controller: AbortController | null = null;

    const fetchPresence = async () => {
      if (controller) {
        controller.abort();
      }
      controller = new AbortController();
      try {
        const response = await fetch(
          `https://api.lanyard.rest/v1/users/${LANYARD_USER_ID}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json = (await response.json()) as {
          success?: boolean;
          data?: LanyardApiData;
        };
        if (!json.success || !json.data) {
          throw new Error('Invalid payload');
        }
        if (!active) {
          return;
        }
        const ts = Date.now();
        setPresence(formatLanyardPresence(json.data, ts));
        setFetchedAtMs(ts);
        setNowMs(ts);
        setState('ready');
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
        if (!active) {
          return;
        }
        setState('failed');
      }
    };

    const schedulePoll = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
      if (heroVisible && document.visibilityState === 'visible') {
        timerId = window.setInterval(() => {
          void fetchPresence();
        }, 30_000);
      }
    };

    void fetchPresence();
    schedulePoll();

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && heroVisible) {
        void fetchPresence();
      }
      schedulePoll();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      if (timerId !== null) {
        window.clearInterval(timerId);
      }
      if (controller) {
        controller.abort();
      }
    };
  }, [heroVisible]);

  // Advance Spotify segment progress once per second while hero is visible
  const isSpotifyActive = presence?.activityBlock.kind === 'spotify' && Boolean(presence.activityBlock.progress);
  useEffect(() => {
    if (!heroVisible || !isSpotifyActive || reduced) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [heroVisible, isSpotifyActive, reduced]);

  if (state === 'failed') {
    return null;
  }

  const pauseAnimations = !heroVisible || reduced;
  const avatarAvailable =
    Boolean(presence?.avatarUrl) && brokenAvatarUrl !== presence?.avatarUrl;

  const renderActivity = () => {
    if (!presence || presence.activityBlock.kind === 'none') {
      return null;
    }

    const block = presence.activityBlock;

    if (block.kind === 'spotify') {
      const artAvailable = Boolean(block.albumArtUrl) && brokenArtUrl !== block.albumArtUrl;

      const progressRatio = block.progress
        ? Math.max(
            0,
            Math.min(
              1,
              (block.progress.elapsedMs + (reduced ? 0 : Math.max(0, nowMs - fetchedAtMs))) /
                Math.max(1, block.progress.durationMs),
            ),
          )
        : 0;
      const filledSegments = block.progress
        ? Math.min(PROGRESS_SEGMENTS, Math.max(1, Math.round(progressRatio * PROGRESS_SEGMENTS)))
        : 0;

      const inner = (
        <div className="relative overflow-hidden p-4">
          <div
            aria-hidden="true"
            data-presence-halftone=""
            className="halftone presence-halftone-drift pointer-events-none absolute -inset-4 z-0 opacity-20"
            style={{ '--halftone-color': '#FF2D87', '--halftone-size': '12px' } as React.CSSProperties}
          />
          <div className="relative z-10 flex items-center gap-3.5 min-w-0">
            <div className="h-[72px] w-[72px] shrink-0 bg-ink border-[3px] border-ink overflow-hidden">
              {artAvailable && block.albumArtUrl ? (
                <img
                  src={block.albumArtUrl}
                  alt={`${block.song} album art`}
                  referrerPolicy="no-referrer"
                  width={72}
                  height={72}
                  onError={() => setBrokenArtUrl(block.albumArtUrl)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-deep font-display font-extrabold text-xl uppercase text-paper">
                  SP
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs font-medium text-paper-dim">
                  Listening
                </span>
                <span
                  aria-hidden="true"
                  data-presence-eq=""
                  className="inline-flex h-3 items-end gap-[2px]"
                >
                  {EQUALIZER_BARS.map((bar, idx) => (
                    <span
                      key={idx}
                      style={{
                        animationDuration: bar.duration,
                        animationDelay: bar.delay,
                      }}
                      className="presence-eq-bar block h-3 w-[2px] bg-cyan"
                    />
                  ))}
                </span>
              </div>

              <p className="mt-1 truncate font-display font-extrabold uppercase text-[22px] leading-[1.05] text-paper">
                {block.song}
              </p>
              <p className="mt-0.5 truncate font-sans text-[14px] leading-snug text-paper-dim">
                {block.artist}
              </p>
            </div>
          </div>

          {block.progress && (
            <div
              aria-hidden="true"
              data-presence-segments={PROGRESS_SEGMENTS}
              className="relative z-10 mt-3 grid h-2 w-full gap-[2px]"
              style={{ gridTemplateColumns: `repeat(${PROGRESS_SEGMENTS}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: PROGRESS_SEGMENTS }, (_, segIdx) => (
                <span
                  key={segIdx}
                  data-segment-active={segIdx < filledSegments ? 'true' : 'false'}
                  className={`block h-full w-full ${
                    segIdx < filledSegments ? 'bg-pink' : 'bg-paper/15'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      );

      return (
        <div
          key={block.key}
          className="presence-cut-in border-t-[3px] border-ink"
        >
          {block.trackUrl ? (
            <a
              href={block.trackUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Listening to ${block.song} by ${block.artist} on Spotify`}
              className="block transition-colors hover:bg-ink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-[-3px]"
            >
              {inner}
            </a>
          ) : (
            inner
          )}
        </div>
      );
    }

    return (
      <div
        key={block.key}
        className="presence-cut-in border-t-[3px] border-ink p-4"
      >
        <p className="font-sans text-xs font-medium text-paper-dim">Playing</p>
        <p className="mt-1 truncate font-display font-extrabold uppercase text-[22px] leading-[1.05] text-paper">
          {block.name}
        </p>
        {block.elapsedText && (
          <p className="mt-0.5 font-sans text-[14px] leading-snug text-paper-dim tabular-nums">
            {block.elapsedText}
          </p>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="Discord presence"
      className={`w-full sm:w-[340px] bg-ink-2 border-[3px] border-ink ${
        pauseAnimations ? 'presence-paused' : ''
      } ${className}`}
    >
      {state === 'loading' || !presence ? (
        <div className="flex items-center gap-3.5 p-4">
          <div className="h-14 w-14 shrink-0 bg-ink" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-28 bg-ink" />
            <div className="h-3.5 w-20 bg-ink" />
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3.5 p-4 min-w-0">
            <div className="relative h-14 w-14 shrink-0">
              {avatarAvailable && presence.avatarUrl ? (
                <img
                  src={presence.avatarUrl}
                  alt={`${presence.username} avatar`}
                  referrerPolicy="no-referrer"
                  width={56}
                  height={56}
                  onError={() => setBrokenAvatarUrl(presence.avatarUrl)}
                  className="h-14 w-14 object-cover bg-ink"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center bg-deep font-sans text-base font-semibold uppercase text-paper">
                  {presence.username.slice(0, 2)}
                </div>
              )}

              <span
                aria-hidden="true"
                className="absolute -right-1 -bottom-1 h-3.5 w-3.5 border-2 border-ink-2"
                style={{ backgroundColor: presence.statusColor }}
              >
                {presence.status === 'online' && (
                  <span className="presence-ping-ring pointer-events-none absolute inset-0 bg-cyan" />
                )}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate font-sans text-base font-semibold leading-tight text-paper">
                {presence.username}
              </p>
              <p className="mt-1 font-sans text-[14px] leading-tight text-paper-dim">
                {presence.statusLabel}
              </p>
            </div>
          </div>

          {renderActivity()}
        </>
      )}
    </aside>
  );
}
