import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDiscordAvatarUrl,
  computeSpotifyProgress,
  formatElapsedTime,
  formatLanyardPresence,
  type LanyardApiData,
} from './lanyard';
import { computeBarcodeBars } from '../components/marks/Barcode';
import { computeLetterHoverOffset } from './motion';
import { formatLocalTimeHHMM, generateTornPaperPolygon } from './tornPaper';
import { buildAbsoluteUrl } from './url';

test('buildAbsoluteUrl normalizes trailing and leading slashes', () => {
  assert.equal(
    buildAbsoluteUrl('https://example.github.io/', 'og-image.png'),
    'https://example.github.io/og-image.png',
  );
  assert.equal(
    buildAbsoluteUrl('https://example.github.io/bio', '/og-image.png'),
    'https://example.github.io/bio/og-image.png',
  );
});

test('buildDiscordAvatarUrl builds size=64 CDN URL or null', () => {
  assert.equal(
    buildDiscordAvatarUrl('805446922901913641', 'abc123'),
    'https://cdn.discordapp.com/avatars/805446922901913641/abc123.png?size=64',
  );
  assert.equal(
    buildDiscordAvatarUrl('805446922901913641', 'abc123', 128),
    'https://cdn.discordapp.com/avatars/805446922901913641/abc123.png?size=128',
  );
  assert.equal(buildDiscordAvatarUrl('805446922901913641', null), null);
});

test('formatLanyardPresence prefers Spotify track and artist and builds structured block', () => {
  const sample: LanyardApiData = {
    discord_user: {
      id: '805446922901913641',
      username: 'numaiambere',
      global_name: 'vix2',
      avatar: 'hash1',
    },
    discord_status: 'online',
    listening_to_spotify: true,
    spotify: {
      track_id: '3n3Ppam7vgaVa1iaRUc9Lp',
      song: 'Night Drive',
      artist: 'Slowframes',
      album_art_url: 'https://i.scdn.co/image/art123',
      timestamps: { start: 100_000, end: 300_000 },
    },
    activities: [{ type: 0, name: 'Valorant' }],
  };
  const result = formatLanyardPresence(sample, 150_000);
  assert.equal(result.username, 'vix2');
  assert.equal(result.statusColor, '#00E5FF');
  assert.equal(result.activity, 'listening to Night Drive - Slowframes');
  assert.equal(result.activityBlock.kind, 'spotify');
  if (result.activityBlock.kind === 'spotify') {
    assert.equal(
      result.activityBlock.trackUrl,
      'https://open.spotify.com/track/3n3Ppam7vgaVa1iaRUc9Lp',
    );
    assert.equal(result.activityBlock.albumArtUrl, 'https://i.scdn.co/image/art123');
    assert.equal(result.activityBlock.progressKey, '3n3Ppam7vgaVa1iaRUc9Lp-100000');
    assert.deepEqual(result.activityBlock.progress, {
      durationMs: 200_000,
      elapsedMs: 50_000,
      progress: 0.25,
    });
  }
});

test('formatLanyardPresence falls back to game activity then status label', () => {
  const gameSample: LanyardApiData = {
    discord_user: { id: '1', username: 'numaiambere' },
    discord_status: 'dnd',
    listening_to_spotify: false,
    activities: [
      { type: 4, name: 'Custom Status' },
      {
        type: 0,
        name: 'Counter-Strike 2',
        timestamps: { start: 1_000_000 },
      },
    ],
  };
  const gameResult = formatLanyardPresence(gameSample, 1_000_000 + 72 * 60_000);
  assert.equal(gameResult.statusColor, '#FF2E88');
  assert.equal(gameResult.activity, 'Counter-Strike 2');
  assert.equal(gameResult.activityBlock.kind, 'game');
  if (gameResult.activityBlock.kind === 'game') {
    assert.equal(gameResult.activityBlock.elapsedText, '1h 12m');
  }

  const idleSample: LanyardApiData = {
    discord_user: { id: '1', username: 'numaiambere' },
    discord_status: 'idle',
    activities: [],
  };
  const idleResult = formatLanyardPresence(idleSample);
  assert.equal(idleResult.activity, 'idle');
  assert.equal(idleResult.statusColor, '#F4F1EA');
  assert.equal(idleResult.activityBlock.kind, 'none');
});

test('formatElapsedTime formats seconds, minutes, and hours cleanly', () => {
  const base = 10_000_000;
  assert.equal(formatElapsedTime(base, base + 25_000), 'just started');
  assert.equal(formatElapsedTime(base, base + 59_000), 'just started');
  assert.equal(formatElapsedTime(base, base + 12 * 60_000), '12m');
  assert.equal(formatElapsedTime(base, base + 72 * 60_000), '1h 12m');
  assert.equal(formatElapsedTime(base, base + 120 * 60_000), '2h');
  assert.equal(formatElapsedTime(base + 5_000, base), 'just started');
  assert.equal(formatElapsedTime(null, base), null);
  assert.equal(formatElapsedTime(0, base), null);
});

test('computeSpotifyProgress calculates and clamps track progress', () => {
  assert.deepEqual(computeSpotifyProgress({ start: 1000, end: 5000 }, 3000), {
    durationMs: 4000,
    elapsedMs: 2000,
    progress: 0.5,
  });
  assert.deepEqual(computeSpotifyProgress({ start: 1000, end: 5000 }, 500), {
    durationMs: 4000,
    elapsedMs: 0,
    progress: 0,
  });
  assert.deepEqual(computeSpotifyProgress({ start: 1000, end: 5000 }, 9000), {
    durationMs: 4000,
    elapsedMs: 4000,
    progress: 1,
  });
  assert.equal(computeSpotifyProgress({ start: 5000, end: 5000 }, 5000), null);
  assert.equal(computeSpotifyProgress({ start: 5000 }, 6000), null);
  assert.equal(computeSpotifyProgress(null, 6000), null);
});

test('computeBarcodeBars is deterministic for a given seed and stays within width', () => {
  const a = computeBarcodeBars('vix2powered', 88);
  const b = computeBarcodeBars('vix2powered', 88);
  const c = computeBarcodeBars('slowframes', 88);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(a.length > 5);
  for (const bar of a) {
    assert.ok(bar.x >= 0 && bar.w >= 1 && bar.x + bar.w <= 88);
  }
});

test('computeLetterHoverOffset applies smooth cosine falloff within radius', () => {
  const center = computeLetterHoverOffset(0, 100, 200);
  assert.equal(center.scaleY, 1.16);
  assert.equal(center.scaleX, 1.03);
  assert.equal(center.y, -8);

  const mid = computeLetterHoverOffset(50, 100, 200);
  assert.ok(mid.scaleY > 1.07 && mid.scaleY < 1.09);
  assert.ok(mid.y < -3.9 && mid.y > -4.1);

  const outside = computeLetterHoverOffset(120, 100, 200);
  assert.deepEqual(outside, { scaleX: 1, scaleY: 1, y: 0 });
});

test('generateTornPaperPolygon produces deterministic polygon strings per seed', () => {
  const polyA1 = generateTornPaperPolygon('mantras-torn-paper-1', 10);
  const polyA2 = generateTornPaperPolygon('mantras-torn-paper-1', 10);
  const polyB = generateTornPaperPolygon('mantras-torn-paper-4', 10);
  assert.equal(polyA1, polyA2);
  assert.notEqual(polyA1, polyB);
  assert.ok(polyA1.startsWith('polygon(') && polyA1.endsWith(')'));
  assert.ok(polyA1.split(',').length >= 30);
});

test('formatLocalTimeHHMM pads single-digit hours and minutes', () => {
  assert.equal(formatLocalTimeHHMM(new Date(2026, 0, 1, 5, 7)), '05:07');
  assert.equal(formatLocalTimeHHMM(new Date(2026, 0, 1, 14, 51)), '14:51');
});


