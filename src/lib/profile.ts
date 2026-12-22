export type TempUnit = 'C' | 'F';
export type HourFormat = '12h' | '24h';

export const WEATHER_TIMEZONE = 'Europe/Bucharest';
export const OPEN_METEO_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=44.1807&longitude=28.6343&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=sunrise,sunset&timezone=Europe%2FBucharest';
export const WEATHER_REFRESH_MS = 10 * 60 * 1000;
export const WEATHER_FRESH_MS = 15 * 60 * 1000;

export const SYNODIC_MONTH_DAYS = 29.530588853;
export const REFERENCE_NEW_MOON_UTC_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export const TEMP_UNIT_STORAGE_KEY = 'profile_temp_unit';
export const HOUR_FORMAT_STORAGE_KEY = 'profile_hour_format';

export interface WeatherData {
  temperatureC: number;
  feelsLikeC: number;
  weatherCode: number;
  windSpeedKmh: number;
  isDay: boolean;
  sunriseIso: string;
  sunsetIso: string;
}

export interface MoonPhaseInfo {
  phase: number;
  ageDays: number;
  illuminationPct: number;
  name: string;
}

export function celsiusToFahrenheit(c: number): number {
  return (c * 9) / 5 + 32;
}

export function formatTemperature(c: number, unit: TempUnit): string {
  const val = unit === 'F' ? celsiusToFahrenheit(c) : c;
  return `${Math.round(val)}°`;
}

export function kmhToMph(kmh: number): number {
  return kmh * 0.6213711922;
}

export function formatWindSpeed(kmh: number, unit: TempUnit): string {
  if (unit === 'F') {
    return `${Math.round(kmhToMph(kmh))} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function mapWeatherCode(code: number): string {
  if (!Number.isFinite(code)) return 'unknown';
  switch (code) {
    case 0:
      return 'clear';
    case 1:
      return 'mostly clear';
    case 2:
      return 'partly cloudy';
    case 3:
      return 'overcast';
    case 45:
    case 48:
      return 'fog';
    case 51:
    case 53:
    case 55:
      return 'drizzle';
    case 56:
    case 57:
      return 'freezing drizzle';
    case 61:
    case 63:
    case 65:
      return 'rain';
    case 66:
    case 67:
      return 'freezing rain';
    case 71:
    case 73:
    case 75:
    case 77:
      return 'snow';
    case 80:
    case 81:
    case 82:
      return 'rain showers';
    case 85:
    case 86:
      return 'snow showers';
    case 95:
      return 'thunderstorm';
    case 96:
    case 99:
      return 'thunderstorm with hail';
    default:
      return 'unknown';
  }
}

export function computeMoonPhase(date: Date): MoonPhaseInfo {
  const elapsedDays = (date.getTime() - REFERENCE_NEW_MOON_UTC_MS) / 86_400_000;
  const ageDays =
    ((elapsedDays % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;
  const phase = ageDays / SYNODIC_MONTH_DAYS;
  const illuminationPct = Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * 100);

  let name: string;
  if (phase < 0.03 || phase >= 0.97) name = 'new moon';
  else if (phase < 0.22) name = 'waxing crescent';
  else if (phase < 0.28) name = 'first quarter';
  else if (phase < 0.47) name = 'waxing gibbous';
  else if (phase < 0.53) name = 'full moon';
  else if (phase < 0.72) name = 'waning gibbous';
  else if (phase < 0.78) name = 'last quarter';
  else name = 'waning crescent';

  return { phase, ageDays, illuminationPct, name };
}

// Builds an SVG path for the lit half/crescent/gibbous portion inside a centered circle.
export function buildMoonLitPath(phase: number, radius = 24): string {
  const r = radius;
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.01 || p > 0.99) {
    return '';
  }
  if (Math.abs(p - 0.5) < 0.01) {
    return `M 0 ${-r} A ${r} ${r} 0 1 1 0 ${r} A ${r} ${r} 0 1 1 0 ${-r} Z`;
  }

  const rx = Math.abs(Math.cos(p * Math.PI * 2)) * r;
  const waxing = p < 0.5;
  const outerSweep = waxing ? 1 : 0;
  const innerSweep = waxing ? (p < 0.25 ? 0 : 1) : p < 0.75 ? 0 : 1;

  return `M 0 ${-r} A ${r} ${r} 0 0 ${outerSweep} 0 ${r} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} 0 ${-r} Z`;
}

export function clampDaylightProgress(
  nowMinutes: number,
  sunriseMinutes: number,
  sunsetMinutes: number,
): number {
  if (
    !Number.isFinite(nowMinutes) ||
    !Number.isFinite(sunriseMinutes) ||
    !Number.isFinite(sunsetMinutes) ||
    sunsetMinutes <= sunriseMinutes
  ) {
    return 0;
  }
  const raw = (nowMinutes - sunriseMinutes) / (sunsetMinutes - sunriseMinutes);
  if (raw <= 0) return 0;
  if (raw >= 1) return 1;
  return raw;
}

export function parseWallClockMinutes(isoLocal: string): number | null {
  const match = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

export function getBucharestMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: WEATHER_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hh = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const mm = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hh * 60 + mm;
}

export function computeDaylightProgressFromIso(
  now: Date,
  sunriseIso: string,
  sunsetIso: string,
): number {
  const sr = parseWallClockMinutes(sunriseIso);
  const ss = parseWallClockMinutes(sunsetIso);
  if (sr === null || ss === null) return 0;
  return clampDaylightProgress(getBucharestMinutes(now), sr, ss);
}

export function formatWallClockLabel(isoLocal: string, hourFormat: HourFormat): string {
  const match = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (!match) return '--:--';
  const hh = Number(match[1]);
  const mm = match[2];
  if (hourFormat === '24h') {
    return `${String(hh).padStart(2, '0')}:${mm}`;
  }
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm} ${period}`;
}

export function formatBucharestClock(
  date: Date,
  hourFormat: HourFormat,
): { time: string; period: string; dateLabel: string } {
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: WEATHER_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);

  if (hourFormat === '24h') {
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: WEATHER_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).format(date);
    return { time, period: '', dateLabel };
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: WEATHER_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '';
  const second = parts.find((p) => p.type === 'second')?.value ?? '';
  const period = parts.find((p) => p.type === 'dayPeriod')?.value?.toUpperCase() ?? '';
  return { time: `${hour}:${minute}:${second}`, period, dateLabel };
}

export function parseWeatherResponse(raw: unknown): WeatherData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    current?: Record<string, unknown>;
    daily?: Record<string, unknown>;
  };
  const current = obj.current;
  const daily = obj.daily;
  if (!current || !daily) return null;

  const temperatureC = current.temperature_2m;
  const feelsLikeC = current.apparent_temperature;
  const weatherCode = current.weather_code;
  const windSpeedKmh = current.wind_speed_10m;
  const isDayRaw = current.is_day;
  const sunrises = daily.sunrise;
  const sunsets = daily.sunset;

  if (
    typeof temperatureC !== 'number' ||
    !Number.isFinite(temperatureC) ||
    typeof feelsLikeC !== 'number' ||
    !Number.isFinite(feelsLikeC) ||
    typeof weatherCode !== 'number' ||
    !Number.isFinite(weatherCode) ||
    typeof windSpeedKmh !== 'number' ||
    !Number.isFinite(windSpeedKmh) ||
    !Array.isArray(sunrises) ||
    typeof sunrises[0] !== 'string' ||
    !Array.isArray(sunsets) ||
    typeof sunsets[0] !== 'string'
  ) {
    return null;
  }

  return {
    temperatureC,
    feelsLikeC,
    weatherCode,
    windSpeedKmh,
    isDay: isDayRaw === 1 || isDayRaw === true,
    sunriseIso: sunrises[0],
    sunsetIso: sunsets[0],
  };
}

export function readStoredChoice<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw && (allowed as readonly string[]).includes(raw)) {
      return raw as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredChoice(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be blocked in private iframes.
  }
}

export function isWeatherFresh(lastLoadedAt: number | null, nowMs: number): boolean {
  if (lastLoadedAt === null) return false;
  return nowMs - lastLoadedAt >= 0 && nowMs - lastLoadedAt <= WEATHER_FRESH_MS;
}
