import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreviewController, type AudioAdapter, type PreviewTrackInput } from './preview';

function createFakeAdapter() {
  let src = '';
  let currentTime = 0;
  let duration = 30;
  let volume = 1;
  let playing = false;
  let playBehavior: () => Promise<void> = async () => {
    playing = true;
  };
  let pauseCalls = 0;
  let playCalls = 0;

  const adapter: AudioAdapter = {
    setSrc: (url) => {
      src = url;
    },
    getSrc: () => src,
    play: async () => {
      playCalls += 1;
      await playBehavior();
    },
    pause: () => {
      pauseCalls += 1;
      playing = false;
    },
    resetTime: () => {
      currentTime = 0;
    },
    setVolume: (v) => {
      volume = v;
    },
    getCurrentTime: () => currentTime,
    getDuration: () => duration,
  };

  return {
    adapter,
    setTime: (t: number, d = 30) => {
      currentTime = t;
      duration = d;
    },
    setPlayBehavior: (fn: () => Promise<void>) => {
      playBehavior = fn;
    },
    inspect: () => ({ src, currentTime, duration, volume, playing, pauseCalls, playCalls }),
  };
}

const TRACK_1: PreviewTrackInput = {
  id: 'fav-01',
  previewUrl: 'https://example.test/one.wav',
  spotifyTrackId: 'sp1',
};

const TRACK_2: PreviewTrackInput = {
  id: 'fav-02',
  previewUrl: 'https://example.test/two.wav',
  spotifyTrackId: 'sp2',
};

test('only one track plays at a time and switching resets the previous progress ring', async () => {
  const fake = createFakeAdapter();
  const controller = createPreviewController(fake.adapter, async () => ({
    ok: false,
    json: async () => ({}),
  }));

  await controller.toggle(TRACK_1);
  assert.equal(controller.getState().playingId, 'fav-01');
  assert.equal(fake.inspect().src, TRACK_1.previewUrl);

  fake.setTime(15, 30);
  controller.handleTimeUpdate();
  assert.equal(controller.getState().progressById['fav-01'], 0.5);

  await controller.toggle(TRACK_2);
  assert.equal(controller.getState().playingId, 'fav-02');
  assert.equal(controller.getState().progressById['fav-01'], 0);
  assert.equal(fake.inspect().src, TRACK_2.previewUrl);
  assert.ok(fake.inspect().pauseCalls >= 1);
});

test('ended resets playing state and progress ring to 0', async () => {
  const fake = createFakeAdapter();
  const controller = createPreviewController(fake.adapter, async () => ({
    ok: false,
    json: async () => ({}),
  }));

  await controller.toggle(TRACK_1);
  fake.setTime(24, 30);
  controller.handleTimeUpdate();
  assert.equal(controller.getState().progressById['fav-01'], 0.8);

  controller.handleEnded();
  assert.equal(controller.getState().playingId, null);
  assert.equal(controller.getState().progressById['fav-01'], 0);
  assert.equal(fake.inspect().currentTime, 0);
});

test('failing URL retries once via Worker API and marks unavailable if retry also fails', async () => {
  const fake = createFakeAdapter();
  let fetchCalls = 0;
  const requestedUrls: string[] = [];

  fake.setPlayBehavior(async () => {
    throw new Error('media load failed');
  });

  const controller = createPreviewController(
    fake.adapter,
    async (url) => {
      fetchCalls += 1;
      requestedUrls.push(url);
      return {
        ok: true,
        json: async () => ({ previewUrl: 'https://example.test/retry.wav' }),
      };
    },
    'https://worker.example.test',
  );

  await controller.toggle(TRACK_1);
  assert.equal(fetchCalls, 1);
  assert.equal(requestedUrls[0], 'https://worker.example.test/?trackId=sp1');
  assert.equal(controller.getState().playingId, null);
  assert.deepEqual(controller.getState().unavailableIds, ['fav-01']);

  await controller.toggle(TRACK_1);
  assert.equal(fetchCalls, 1);
});

test('volume changes clamp to [0, 1] and forward to audio element', () => {
  const fake = createFakeAdapter();
  const controller = createPreviewController(fake.adapter, async () => ({
    ok: false,
    json: async () => ({}),
  }));

  controller.setVolume(0.35);
  assert.equal(controller.getState().volume, 0.35);
  assert.equal(fake.inspect().volume, 0.35);

  controller.setVolume(1.8);
  assert.equal(controller.getState().volume, 1);
  assert.equal(fake.inspect().volume, 1);

  controller.setVolume(-0.4);
  assert.equal(controller.getState().volume, 0);
  assert.equal(fake.inspect().volume, 0);
});

test('visibility hidden pauses active playback', async () => {
  const fake = createFakeAdapter();
  const controller = createPreviewController(fake.adapter, async () => ({
    ok: false,
    json: async () => ({}),
  }));

  await controller.toggle(TRACK_1);
  assert.equal(controller.getState().playingId, 'fav-01');
  controller.handleVisibilityHidden();
  assert.equal(controller.getState().playingId, null);
});
