import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Annotation, Stamp } from '../components/marks';
import {
  buildMoonLitPath,
  computeDaylightProgressFromIso,
  computeMoonPhase,
  formatBucharestClock,
  formatTemperature,
  formatWallClockLabel,
  formatWindSpeed,
  getBucharestMinutes,
  HOUR_FORMAT_STORAGE_KEY,
  type HourFormat,
  isWeatherFresh,
  mapWeatherCode,
  OPEN_METEO_URL,
  parseWallClockMinutes,
  parseWeatherResponse,
  readStoredChoice,
  TEMP_UNIT_STORAGE_KEY,
  type TempUnit,
  WEATHER_REFRESH_MS,
  type WeatherData,
  writeStoredChoice,
} from '../lib/profile';
import { HeadingHit } from '../components/HeadingHit';
import { prefersReducedMotionNow, useSectionReveal } from '../lib/motion';
import {
  createSectionParallax,
  pop,
  prepareHeadingHit,
  prepareRevealLines,
  type RevealLinesHandle,
} from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

const CELL_POP_VARIANTS = [
  'slideLeft',
  'slideRight',
  'rise',
  'drop',
  'rise',
  'slideRight',
] as const;

function MoonDisc({ phase }: { phase: number }) {
  const litPath = buildMoonLitPath(phase, 22);
  return (
    <svg
      aria-hidden="true"
      width="48"
      height="48"
      viewBox="-26 -26 52 52"
      fill="none"
      className="shrink-0"
    >
      <circle cx="0" cy="0" r="22" fill="#0A0A0F" />
      {litPath && <path d={litPath} fill="#FF2D87" />}
      <circle cx="0" cy="0" r="22" fill="none" stroke="#0A0A0F" strokeWidth="2.5" />
    </svg>
  );
}

export function Profile() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const headingDriftRef = useRef<HTMLDivElement | null>(null);
  const headingHitRef = useRef<HTMLDivElement | null>(null);
  const halftoneRef = useRef<HTMLDivElement | null>(null);
  const annotationMarkRef = useRef<HTMLSpanElement | null>(null);
  const liveStampParallaxRef = useRef<HTMLDivElement | null>(null);
  const daylightBarRef = useRef<HTMLDivElement | null>(null);
  const hasAnimatedBarRef = useRef(false);

  const [tempUnit, setTempUnit] = useState<TempUnit>(() =>
    readStoredChoice<TempUnit>(TEMP_UNIT_STORAGE_KEY, ['C', 'F'], 'C'),
  );
  const [hourFormat, setHourFormat] = useState<HourFormat>(() =>
    readStoredChoice<HourFormat>(HOUR_FORMAT_STORAGE_KEY, ['12h', '24h'], '24h'),
  );

  const [isSectionVisible, setIsSectionVisible] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [weatherState, setWeatherState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<number | null>(null);

  const setTempPref = (unit: TempUnit) => {
    setTempUnit(unit);
    writeStoredChoice(TEMP_UNIT_STORAGE_KEY, unit);
  };

  const setHourPref = (fmt: HourFormat) => {
    setHourFormat(fmt);
    writeStoredChoice(HOUR_FORMAT_STORAGE_KEY, fmt);
  };

  const fetchWeather = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(OPEN_METEO_URL, { signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const raw = (await response.json()) as unknown;
      const parsed = parseWeatherResponse(raw);
      if (!parsed) {
        throw new Error('Malformed weather response');
      }
      const loadedAt = new Date();
      setNow(loadedAt);
      setWeather(parsed);
      setLastLoadedAt(loadedAt.getTime());
      setWeatherState('ready');
    } catch {
      if (signal?.aborted) return;
      setWeather(null);
      setLastLoadedAt(null);
      setWeatherState('error');
    }
  }, []);

  // Track section visibility so timers only tick while visible.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsSectionVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsSectionVisible(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Initial fetch on mount so data is ready right away when scrolling or jumping to #profile.
  useEffect(() => {
    const controller = new AbortController();
    fetchWeather(controller.signal);
    return () => controller.abort();
  }, [fetchWeather]);

  // Update clock once per second and refresh weather every 10 min only while visible.
  useEffect(() => {
    if (!isSectionVisible) return;

    const tick = () => {
      if (document.visibilityState === 'visible') {
        setNow(new Date());
      }
    };
    tick();
    const clockTimer = window.setInterval(tick, 1000);

    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchWeather();
      }
    }, WEATHER_REFRESH_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNow(new Date());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchWeather, isSectionVisible]);

  // Single scrubbed ScrollTrigger for decorative backdrop, annotation, live stamp, and heading drift
  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    return createSectionParallax(
      root,
      [
        { el: halftoneRef.current, speed: -0.35, name: 'profile-halftone' },
        { el: annotationMarkRef.current, speed: 0.38, name: 'profile-annotation' },
        { el: liveStampParallaxRef.current, speed: 0.65, name: 'profile-live-stamp' },
      ],
      {
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.4,
        headingDrift: { el: headingDriftRef.current, dir: 1, px: 40 },
      },
    );
  }, []);

  useSectionReveal(sectionRef, (root) => {
    const staticTextEls = Array.from(
      root.querySelectorAll<HTMLElement>('[data-profile-static-text]'),
    );
    const cells = Array.from(root.querySelectorAll<HTMLElement>('[data-profile-cell]'));
    const stampWrap = liveStampParallaxRef.current;
    const hitHandle = prepareHeadingHit(headingHitRef.current, 1);
    let revealHandles: RevealLinesHandle[] = [];

    const setFinal = () => {
      hitHandle?.finish();
      revealHandles.forEach((h) => h.finish());
      gsap.set([...cells, ...(stampWrap ? [stampWrap] : [])], {
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        clearProps: 'willChange',
      });
    };

    return {
      prepare: () => {
        revealHandles = staticTextEls
          .map((el) => prepareRevealLines(el))
          .filter((h): h is RevealLinesHandle => h !== null);
        gsap.set(cells, { opacity: 0, x: 0, y: 0, willChange: 'transform, opacity' });
        if (stampWrap) gsap.set(stampWrap, { opacity: 0, scale: 1.5 });
      },
      play: (tl) => {
        hitHandle?.play(tl, 0);
        cells.forEach((cell, idx) => {
          pop(cell, CELL_POP_VARIANTS[idx % CELL_POP_VARIANTS.length], {
            timeline: tl,
            position: 0.14 + idx * 0.055,
            duration: 0.4,
          });
        });
        revealHandles.forEach((h, idx) => {
          h.play(tl, 0.2 + idx * 0.035);
        });
        if (stampWrap) {
          pop(stampWrap, 'stamp', { timeline: tl, position: 0.38, duration: 0.14 });
        }
        tl.eventCallback('onComplete', () => {
          gsap.set([...cells, ...(stampWrap ? [stampWrap] : [])], {
            clearProps: 'willChange',
          });
        });
      },
      finishInstant: setFinal,
      revert: () => {
        revealHandles.forEach((h) => h.revert());
      },
      isHidden: () =>
        cells.some((c) => parseFloat(getComputedStyle(c).opacity || '1') < 0.99),
    };
  });

  const clock = useMemo(() => formatBucharestClock(now, hourFormat), [now, hourFormat]);
  const moon = useMemo(() => computeMoonPhase(now), [now]);
  const daylightProgress = useMemo(() => {
    if (!weather) return 0;
    return computeDaylightProgressFromIso(now, weather.sunriseIso, weather.sunsetIso);
  }, [now, weather]);

  const isNight = useMemo(() => {
    if (!weather) return false;
    if (!weather.isDay) return true;
    const nowMin = getBucharestMinutes(now);
    const sr = parseWallClockMinutes(weather.sunriseIso);
    const ss = parseWallClockMinutes(weather.sunsetIso);
    if (sr !== null && ss !== null && ss > sr) {
      return nowMin < sr || nowMin >= ss;
    }
    return false;
  }, [now, weather]);

  // Fill the daylight bar in once with expo.out when ready during daytime.
  useEffect(() => {
    const bar = daylightBarRef.current;
    if (!bar || weatherState !== 'ready' || isNight) return;

    if (prefersReducedMotionNow() || hasAnimatedBarRef.current) {
      gsap.set(bar, { scaleX: daylightProgress, clearProps: 'willChange' });
      return;
    }

    hasAnimatedBarRef.current = true;
    gsap.fromTo(
      bar,
      { scaleX: 0, willChange: 'transform' },
      {
        scaleX: daylightProgress,
        duration: 0.65,
        ease: 'expo.out',
        onComplete: () => {
          gsap.set(bar, { clearProps: 'willChange' });
        },
      },
    );
  }, [daylightProgress, isNight, weatherState]);

  const isLiveFresh = weatherState === 'ready' && isWeatherFresh(lastLoadedAt, now.getTime());

  return (
    <section
      id="profile"
      ref={sectionRef}
      aria-labelledby="profile-heading"
      className="relative overflow-clip scroll-mt-12 bg-paper px-4 pb-10 pt-14 text-ink sm:px-8 lg:flex lg:max-h-[90svh] lg:flex-col lg:justify-center lg:px-12 lg:pb-8 lg:pt-12"
    >
      <div
        ref={halftoneRef}
        aria-hidden="true"
        className="halftone pointer-events-none absolute top-0 right-0 z-0 h-[180px] w-[220px] opacity-20 sm:h-[220px] sm:w-[320px]"
        style={{ '--halftone-color': '#FF2E88', '--halftone-size': '14px' } as CSSProperties}
      />

      <div className="relative z-10 mx-auto w-full max-w-[1344px]">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4 lg:mb-5">
          <HeadingHit
            driftRef={headingDriftRef}
            hitRef={headingHitRef}
            blockClassName="bg-ink"
            lineClassName="bg-pink"
          >
            <h2
              id="profile-heading"
              className="hud-display text-left text-[clamp(2.8rem,7vw,5.4rem)] text-paper"
            >
              PROFILE
            </h2>
          </HeadingHit>

          <div className="flex items-center gap-4 pb-0.5">
            <span
              ref={annotationMarkRef}
              data-profile-mark="annotation"
              className="pointer-events-none inline-flex text-ink"
            >
              <Annotation
                text="updates every 10 min"
                arrow={isLiveFresh}
                arrowSide="right"
                arrowLength={26}
                rotation={-2}
              />
            </span>

            <div
              ref={liveStampParallaxRef}
              aria-hidden="true"
              data-profile-mark="live-stamp"
              className="pointer-events-none text-pink"
            >
              {isLiveFresh && (
                <div className="rotate-[-7deg]">
                  <Stamp text="LIVE • LIVE • LIVE • LIVE • " size={72} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Asymmetric poster grid directly on paper so hidden cells never leave a black slab */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-12 lg:gap-4">
          {/* Focal cell: Local time */}
          <div
            data-profile-cell="time"
            className="col-span-2 flex flex-col justify-between gap-4 border-[3px] border-ink bg-ink p-4 text-paper sm:p-5 lg:col-span-7 lg:min-h-[248px] lg:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <p
                data-profile-static-text=""
                className="font-sans text-[14px] font-semibold uppercase tracking-[0.04em] text-paper/85"
              >
                Local time
              </p>
              <div
                role="group"
                aria-label="Time format"
                className="inline-flex border-2 border-paper"
              >
                {(['12h', '24h'] as const).map((fmt) => {
                  const active = hourFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      data-profile-hour={fmt}
                      aria-pressed={active}
                      onClick={() => setHourPref(fmt)}
                      className={`min-h-[44px] min-w-[44px] px-3 font-mono text-[13px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                        active ? 'bg-pink text-ink' : 'bg-ink text-paper hover:bg-paper/15'
                      }`}
                    >
                      {fmt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p
                  data-profile-time-value=""
                  className="font-display text-[clamp(3.6rem,9.2vw,7.4rem)] font-black leading-[0.86] tabular-nums text-paper"
                >
                  {clock.time}
                </p>
                {clock.period && (
                  <span className="font-display text-[clamp(1.6rem,3vw,2.6rem)] font-black uppercase leading-none text-pink">
                    {clock.period}
                  </span>
                )}
              </div>
              <p className="mt-2 font-mono text-[13px] font-medium text-paper/80 sm:text-[14px]">
                {clock.dateLabel} · Europe/Bucharest
              </p>
            </div>
          </div>

          {/* Secondary cell: Weather */}
          <div
            data-profile-cell="weather"
            className="col-span-2 flex flex-col justify-between gap-4 border-[3px] border-ink bg-pink p-4 text-ink sm:p-5 lg:col-span-5 lg:min-h-[248px] lg:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="font-sans text-[14px] font-semibold uppercase tracking-[0.04em] text-ink">
                Weather
              </p>
              <div
                role="group"
                aria-label="Weather units"
                className="inline-flex border-2 border-ink"
              >
                {(['C', 'F'] as const).map((unit) => {
                  const active = tempUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      data-profile-temp={unit}
                      aria-pressed={active}
                      onClick={() => setTempPref(unit)}
                      className={`min-h-[44px] min-w-[44px] px-3 font-mono text-[13px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                        active ? 'bg-ink text-paper' : 'bg-pink text-ink hover:bg-ink/10'
                      }`}
                    >
                      °{unit}
                    </button>
                  );
                })}
              </div>
            </div>

            {weatherState === 'loading' && (
              <div
                data-profile-weather-skeleton=""
                aria-label="Loading weather"
                className="space-y-2.5"
              >
                <div className="h-[68px] w-32 bg-ink/20" />
                <div className="h-4 w-44 bg-ink/20" />
              </div>
            )}

            {weatherState === 'error' && (
              <p
                data-profile-weather-error=""
                className="font-display text-[40px] font-extrabold leading-[0.92] text-ink"
              >
                unavailable
              </p>
            )}

            {weatherState === 'ready' && weather && (
              <div data-profile-weather-ready="">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <p
                    data-profile-temp-value=""
                    className="font-display text-[clamp(3.6rem,6.6vw,5.8rem)] font-black leading-[0.84] tabular-nums text-ink"
                  >
                    {formatTemperature(weather.temperatureC, tempUnit)}
                  </p>
                  <p className="font-display text-[clamp(1.3rem,2.3vw,2rem)] font-extrabold uppercase leading-[0.95] text-ink">
                    {mapWeatherCode(weather.weatherCode)}
                  </p>
                </div>
                <p
                  data-profile-weather-meta=""
                  className="mt-2 font-mono text-[13px] font-medium text-ink"
                >
                  feels like {formatTemperature(weather.feelsLikeC, tempUnit)} ·{' '}
                  {formatWindSpeed(weather.windSpeedKmh, tempUnit)}
                </p>
              </div>
            )}
          </div>

          {/* Small cell: Daylight / Night */}
          <div
            data-profile-cell="daylight"
            className={`col-span-2 flex flex-col justify-between gap-3 border-[3px] border-ink p-4 sm:col-span-1 lg:col-span-4 ${
              isNight ? 'bg-ink text-paper' : 'bg-paper text-ink'
            }`}
          >
            <p className="font-sans text-[13px] font-semibold uppercase tracking-[0.04em] opacity-85">
              Daylight
            </p>

            {weatherState === 'loading' && (
              <div
                data-profile-daylight-skeleton=""
                aria-label="Loading daylight"
                className="space-y-2.5"
              >
                <div className="h-4 w-full bg-ink/15" />
                <div className="flex justify-between">
                  <div className="h-3.5 w-14 bg-ink/15" />
                  <div className="h-3.5 w-14 bg-ink/15" />
                </div>
              </div>
            )}

            {weatherState === 'error' && (
              <p
                data-profile-daylight-error=""
                className="font-display text-[28px] font-extrabold leading-[0.95]"
              >
                unavailable
              </p>
            )}

            {weatherState === 'ready' && weather && isNight && (
              <div data-profile-daylight-ready="" data-profile-daylight-night="" className="space-y-2">
                <p className="font-display text-[32px] font-black uppercase leading-none text-pink">
                  night
                </p>
                <p className="font-mono text-[13px] font-medium tabular-nums text-paper/85">
                  next sunrise {formatWallClockLabel(weather.sunriseIso, hourFormat)}
                </p>
              </div>
            )}

            {weatherState === 'ready' && weather && !isNight && (
              <div data-profile-daylight-ready="" className="space-y-2.5">
                <div
                  role="progressbar"
                  aria-label="Daylight progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(daylightProgress * 100)}
                  className="h-4 w-full border-[2px] border-ink bg-paper"
                >
                  <div
                    ref={daylightBarRef}
                    data-profile-daylight-fill=""
                    style={{
                      transform: `scaleX(${daylightProgress})`,
                      transformOrigin: 'left',
                    }}
                    className="h-full w-full bg-pink"
                  />
                </div>

                <div className="flex items-baseline justify-between gap-2 font-mono text-[13px] font-bold tabular-nums">
                  <span>{formatWallClockLabel(weather.sunriseIso, hourFormat)}</span>
                  <span>{formatWallClockLabel(weather.sunsetIso, hourFormat)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Small cell: Moon */}
          <div
            data-profile-cell="moon"
            className="col-span-1 flex flex-col justify-between gap-2.5 border-[3px] border-ink bg-paper p-3.5 text-ink sm:p-4 lg:col-span-3"
          >
            <p className="font-sans text-[13px] font-semibold uppercase tracking-[0.04em] opacity-85">
              Moon
            </p>
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="scale-90 sm:scale-100 origin-left shrink-0">
                <MoonDisc phase={moon.phase} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-[30px] font-extrabold leading-[0.88] tabular-nums text-ink sm:text-[38px]">
                  {moon.illuminationPct}%
                </p>
                <p className="mt-1 font-sans text-[12px] font-medium leading-tight text-ink sm:text-[13px]">
                  {moon.name}
                </p>
              </div>
            </div>
          </div>

          {/* Small cell: Base */}
          <div
            data-profile-cell="base"
            className="col-span-1 flex flex-col justify-between gap-2 border-[3px] border-ink bg-paper p-3.5 text-ink sm:p-4 lg:col-span-3"
          >
            <p
              data-profile-static-text=""
              className="font-sans text-[13px] font-semibold uppercase tracking-[0.04em] opacity-85"
            >
              Base
            </p>
            <div>
              <p
                data-profile-static-text=""
                className="font-display text-[22px] font-extrabold leading-[0.95] text-ink sm:text-[26px]"
              >
                Constanța, Romania
              </p>
              <p
                data-profile-static-text=""
                className="mt-1 font-mono text-[12px] font-medium text-ink/80"
              >
                44.1807N 28.6343E
              </p>
            </div>
          </div>

          {/* Small cell: Handle */}
          <div
            data-profile-cell="handle"
            className="col-span-2 flex flex-col justify-between gap-2 border-[3px] border-ink bg-ink p-3.5 text-paper sm:p-4 lg:col-span-2"
          >
            <p
              data-profile-static-text=""
              className="font-sans text-[13px] font-semibold uppercase tracking-[0.04em] text-paper/80"
            >
              Handle
            </p>
            <div>
              <p
                data-profile-static-text=""
                className="font-display text-[24px] font-extrabold leading-[0.95] text-paper sm:text-[26px]"
              >
                vix2powered
              </p>
              <p
                data-profile-static-text=""
                className="mt-1 font-sans text-[13px] font-medium text-pink"
              >
                also known as slowframes
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
