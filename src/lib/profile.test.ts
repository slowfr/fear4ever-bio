import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMoonLitPath,
  celsiusToFahrenheit,
  clampDaylightProgress,
  computeMoonPhase,
  formatTemperature,
  formatWallClockLabel,
  formatWindSpeed,
  isWeatherFresh,
  kmhToMph,
  mapWeatherCode,
  parseWeatherResponse,
  WEATHER_FRESH_MS,
} from './profile.ts';

test('computeMoonPhase matches reference new moon and a known full moon date', () => {
  const newMoon = computeMoonPhase(new Date('2000-01-06T18:14:00Z'));
  assert.equal(newMoon.illuminationPct, 0);
  assert.equal(newMoon.name, 'new moon');

  // Half a synodic month after reference new moon => full moon (~100%).
  const fullMoon = computeMoonPhase(new Date('2000-01-21T12:36:00Z'));
  assert.ok(fullMoon.illuminationPct >= 99);
  assert.equal(fullMoon.name, 'full moon');

  // Quarter moon (~50%).
  const firstQuarter = computeMoonPhase(new Date('2000-01-14T03:25:00Z'));
  assert.ok(firstQuarter.illuminationPct >= 48 && firstQuarter.illuminationPct <= 52);
  assert.equal(firstQuarter.name, 'first quarter');

  assert.equal(buildMoonLitPath(0), '');
  assert.ok(buildMoonLitPath(0.5).startsWith('M 0 -24'));
});

test('mapWeatherCode maps WMO codes to plain condition words', () => {
  assert.equal(mapWeatherCode(0), 'clear');
  assert.equal(mapWeatherCode(2), 'partly cloudy');
  assert.equal(mapWeatherCode(3), 'overcast');
  assert.equal(mapWeatherCode(45), 'fog');
  assert.equal(mapWeatherCode(61), 'rain');
  assert.equal(mapWeatherCode(73), 'snow');
  assert.equal(mapWeatherCode(95), 'thunderstorm');
  assert.equal(mapWeatherCode(999), 'unknown');
});

test('clampDaylightProgress clamps before sunrise, during day, and after sunset', () => {
  assert.equal(clampDaylightProgress(300, 420, 1020), 0);
  assert.equal(clampDaylightProgress(420, 420, 1020), 0);
  assert.equal(clampDaylightProgress(720, 420, 1020), 0.5);
  assert.equal(clampDaylightProgress(1020, 420, 1020), 1);
  assert.equal(clampDaylightProgress(1200, 420, 1020), 1);
  assert.equal(clampDaylightProgress(700, 1000, 900), 0);
});

test('unit conversions and wall-clock formatting work accurately', () => {
  assert.equal(celsiusToFahrenheit(0), 32);
  assert.equal(celsiusToFahrenheit(100), 212);
  assert.equal(formatTemperature(12.4, 'C'), '12°');
  assert.equal(formatTemperature(0, 'F'), '32°');
  assert.ok(Math.abs(kmhToMph(100) - 62.137) < 0.01);
  assert.equal(formatWindSpeed(14.2, 'C'), '14 km/h');
  assert.equal(formatWindSpeed(16.09, 'F'), '10 mph');
  assert.equal(formatWallClockLabel('2026-12-21T07:45', '24h'), '07:45');
  assert.equal(formatWallClockLabel('2026-12-21T07:45', '12h'), '7:45 AM');
  assert.equal(formatWallClockLabel('2026-12-21T16:30', '12h'), '4:30 PM');
  assert.equal(formatWallClockLabel('2026-12-21T00:05', '12h'), '12:05 AM');
});

test('parseWeatherResponse validates fields and rejects malformed payloads', () => {
  const valid = parseWeatherResponse({
    current: {
      temperature_2m: 8.4,
      apparent_temperature: 6.1,
      weather_code: 2,
      wind_speed_10m: 14.2,
      is_day: 1,
    },
    daily: {
      sunrise: ['2026-12-21T07:45'],
      sunset: ['2026-12-21T16:35'],
    },
  });
  assert.deepEqual(valid, {
    temperatureC: 8.4,
    feelsLikeC: 6.1,
    weatherCode: 2,
    windSpeedKmh: 14.2,
    isDay: true,
    sunriseIso: '2026-12-21T07:45',
    sunsetIso: '2026-12-21T16:35',
  });
  assert.equal(parseWeatherResponse({}), null);
  assert.equal(parseWeatherResponse(null), null);

  assert.equal(isWeatherFresh(null, 1000), false);
  assert.equal(isWeatherFresh(1000, 1000 + WEATHER_FRESH_MS), true);
  assert.equal(isWeatherFresh(1000, 1000 + WEATHER_FRESH_MS + 1), false);
});
