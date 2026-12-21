import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  HOUR_FORMAT_STORAGE_KEY,
  type HourFormat,
  isWeatherFresh,
  mapWeatherCode,
  OPEN_METEO_URL,
  parseWeatherResponse,
  readStoredChoice,
  TEMP_UNIT_STORAGE_KEY,
  type TempUnit,
  WEATHER_REFRESH_MS,
  type WeatherData,
  writeStoredChoice,
} from '../lib/profile';
import { prefersReducedMotionNow } from '../lib/motion';

gsap.registerPlugin(ScrollTrigger);

function MoonDisc({ phase }: { phase: number }) {
  const litPath = buildMoonLitPath(phase, 24);
  return (
    <svg
      aria-hidden="true"
      width="56"
      height="56"
      viewBox="-28 -28 56 56"
      fill="none"
      className="shrink-0"
    >
      <circle cx="0" cy="0" r="24" fill="#0A0A0F" />
      {litPath && <path d={litPath} fill="#F4F1EA" />}
      <circle cx="0" cy="0" r="24" fill="none" stroke="#0A0A0F" strokeWidth="2.5" />
    </svg>
  );
}

export function Profile() {
  const sectionRef = useRef<HTMLElement | null>(null);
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

  // Hard-cut cell entrance once + 1.5s fallback; reduced motion skips animation.
  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const cells = Array.from(root.querySelectorAll<HTMLElement>('[data-profile-cell]'));
    const setFinal = () => {
      gsap.set(cells, { opacity: 1, clearProps: 'willChange' });
    };

    if (prefersReducedMotionNow()) {
      setFinal();
      return;
    }

    const rect = root.getBoundingClientRect();
    const alreadyInOrPast = rect.top <= window.innerHeight * 0.88;
    if (alreadyInOrPast || window.location.hash === '#profile') {
      setFinal();
      return;
    }

    gsap.set(cells, { opacity: 0, willChange: 'opacity' });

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
          gsap.set(cells, { clearProps: 'willChange' });
        },
      });
      cells.forEach((cell, idx) => {
        tl!.set(cell, { opacity: 1 }, idx * 0.09);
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
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      trigger.kill();
      tl?.kill();
    };
  }, []);

  const clock = useMemo(() => formatBucharestClock(now, hourFormat), [now, hourFormat]);
  const moon = useMemo(() => computeMoonPhase(now), [now]);
  const daylightProgress = useMemo(() => {
    if (!weather) return 0;
    return computeDaylightProgressFromIso(now, weather.sunriseIso, weather.sunsetIso);
  }, [now, weather]);

  // Fill the daylight bar in once with expo.out when ready.
  useEffect(() => {
    const bar = daylightBarRef.current;
    if (!bar || weatherState !== 'ready') return;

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
  }, [daylightProgress, weatherState]);

  const isLiveFresh = weatherState === 'ready' && isWeatherFresh(lastLoadedAt, now.getTime());

  return (
    <section
      id="profile"
      ref={sectionRef}
      aria-labelledby="profile-heading"
      className="relative overflow-x-clip bg-paper px-4 py-16 text-ink sm:px-8 lg:px-12 lg:py-24"
    >
      <div className="mx-auto max-w-[1344px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6 lg:mb-10">
          <h2
            id="profile-heading"
            className="hud-display text-left text-[clamp(3.6rem,12vw,9.5rem)] text-ink"
          >
            PROFILE
          </h2>

          <div className="flex items-center gap-5 pb-1">
            <span
              data-profile-mark="annotation"
              className="pointer-events-none inline-flex text-ink"
            >
              <Annotation
                text="updates every 10 min"
                arrow={isLiveFresh}
                arrowSide="right"
                arrowLength={28}
                rotation={-2}
              />
            </span>

            {isLiveFresh && (
              <div
                aria-hidden="true"
                data-profile-mark="live-stamp"
                className="pointer-events-none rotate-[-7deg] text-pink"
              >
                <Stamp text="LIVE • LIVE • LIVE • LIVE • " size={84} />
              </div>
            )}
          </div>
        </div>

        {/* 3x2 dossier grid with collapsed 3px ink borders */}
        <div className="grid grid-cols-1 gap-[3px] border-[3px] border-ink bg-ink sm:grid-cols-2 lg:grid-cols-3">
          {/* Cell 1: Handle & alias */}
          <div data-profile-cell="handle" className="flex min-h-[196px] flex-col justify-between bg-paper p-5 sm:p-6">
            <p className="font-sans text-[14px] font-semibold text-ink">Handle</p>
            <div>
              <p className="font-display text-[48px] font-extrabold leading-[0.9] tracking-[-0.005em] text-ink">
                vix2powered
              </p>
              <p className="mt-2 font-sans text-[15px] font-medium text-ink">
                also known as slowframes
              </p>
            </div>
          </div>

          {/* Cell 2: Base */}
          <div data-profile-cell="base" className="flex min-h-[196px] flex-col justify-between bg-paper p-5 sm:p-6">
            <p className="font-sans text-[14px] font-semibold text-ink">Base</p>
            <div>
              <p className="font-display text-[44px] font-extrabold leading-[0.92] tracking-[-0.005em] text-ink">
                Constanța, Romania
              </p>
              <p className="mt-2 font-mono text-[13px] font-medium text-ink">
                44.1807N 28.6343E
              </p>
            </div>
          </div>

          {/* Cell 3: Local time */}
          <div data-profile-cell="time" className="flex min-h-[196px] flex-col justify-between bg-paper p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="font-sans text-[14px] font-semibold text-ink">Local time</p>
              <div role="group" aria-label="Time format" className="inline-flex border-2 border-ink">
                {(['12h', '24h'] as const).map((fmt) => {
                  const active = hourFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      data-profile-hour={fmt}
                      aria-pressed={active}
                      onClick={() => setHourPref(fmt)}
                      className={`px-2 py-0.5 font-mono text-[12px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                        active ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-ink/10'
                      }`}
                    >
                      {fmt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-baseline gap-2">
                <p
                  data-profile-time-value=""
                  className="font-display text-[64px] font-extrabold leading-[0.9] tabular-nums text-ink"
                >
                  {clock.time}
                </p>
                {clock.period && (
                  <span className="font-mono text-[14px] font-bold text-ink">
                    {clock.period}
                  </span>
                )}
              </div>
              <p className="mt-2 font-sans text-[14px] font-medium text-ink">
                {clock.dateLabel} · Europe/Bucharest
              </p>
            </div>
          </div>

          {/* Cell 4: Weather */}
          <div data-profile-cell="weather" className="flex min-h-[196px] flex-col justify-between bg-paper p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="font-sans text-[14px] font-semibold text-ink">Weather</p>
              <div role="group" aria-label="Temperature unit" className="inline-flex border-2 border-ink">
                {(['C', 'F'] as const).map((unit) => {
                  const active = tempUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      data-profile-temp={unit}
                      aria-pressed={active}
                      onClick={() => setTempPref(unit)}
                      className={`px-2 py-0.5 font-mono text-[12px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                        active ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-ink/10'
                      }`}
                    >
                      °{unit}
                    </button>
                  );
                })}
              </div>
            </div>

            {weatherState === 'loading' && (
              <div data-profile-weather-skeleton="" aria-label="Loading weather" className="space-y-3">
                <div className="h-[76px] w-32 bg-ink/15" />
                <div className="h-4 w-48 bg-ink/15" />
              </div>
            )}

            {weatherState === 'error' && (
              <p
                data-profile-weather-error=""
                className="font-display text-[44px] font-extrabold leading-[0.95] text-ink"
              >
                unavailable
              </p>
            )}

            {weatherState === 'ready' && weather && (
              <div data-profile-weather-ready="">
                <p
                  data-profile-temp-value=""
                  className="font-display text-[96px] font-extrabold leading-[0.84] tabular-nums text-ink"
                >
                  {formatTemperature(weather.temperatureC, tempUnit)}
                </p>
                <p className="mt-2 font-sans text-[15px] font-medium text-ink">
                  feels like {formatTemperature(weather.feelsLikeC, tempUnit)} ·{' '}
                  {mapWeatherCode(weather.weatherCode)} · {Math.round(weather.windSpeedKmh)} km/h
                </p>
              </div>
            )}
          </div>

          {/* Cell 5: Daylight */}
          <div data-profile-cell="daylight" className="flex min-h-[196px] flex-col justify-between bg-paper p-5 sm:p-6">
            <p className="font-sans text-[14px] font-semibold text-ink">Daylight</p>

            {weatherState === 'loading' && (
              <div data-profile-daylight-skeleton="" aria-label="Loading daylight" className="space-y-3">
                <div className="h-4 w-full bg-ink/15" />
                <div className="flex justify-between">
                  <div className="h-4 w-16 bg-ink/15" />
                  <div className="h-4 w-16 bg-ink/15" />
                </div>
              </div>
            )}

            {weatherState === 'error' && (
              <p
                data-profile-daylight-error=""
                className="font-display text-[44px] font-extrabold leading-[0.95] text-ink"
              >
                unavailable
              </p>
            )}

            {weatherState === 'ready' && weather && (
              <div data-profile-daylight-ready="" className="space-y-3">
                <div
                  role="progressbar"
                  aria-label="Daylight progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(daylightProgress * 100)}
                  className="h-5 w-full border-[2px] border-ink bg-paper"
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

                <div className="flex items-baseline justify-between gap-3 font-sans text-[15px] font-medium text-ink">
                  <div>
                    <span className="block font-sans text-[13px] font-semibold">Sunrise</span>
                    <span className="font-mono text-[15px] font-bold tabular-nums">
                      {formatWallClockLabel(weather.sunriseIso, hourFormat)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block font-sans text-[13px] font-semibold">Sunset</span>
                    <span className="font-mono text-[15px] font-bold tabular-nums">
                      {formatWallClockLabel(weather.sunsetIso, hourFormat)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Cell 6: Moon */}
          <div data-profile-cell="moon" className="flex min-h-[196px] flex-col justify-between bg-paper p-5 sm:p-6">
            <p className="font-sans text-[14px] font-semibold text-ink">Moon</p>

            <div className="flex items-center gap-4">
              <MoonDisc phase={moon.phase} />
              <div>
                <p className="font-display text-[56px] font-extrabold leading-[0.88] tabular-nums text-ink">
                  {moon.illuminationPct}%
                </p>
                <p className="mt-1 font-sans text-[15px] font-medium text-ink">
                  {moon.name}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
