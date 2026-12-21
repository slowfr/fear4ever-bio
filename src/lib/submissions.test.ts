import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSubmissionPayload,
  isValidHttpsLink,
  postSubmission,
  validateSubmission,
} from './submissions.ts';

const base = {
  message: '',
  songTitle: '',
  artist: '',
  link: '',
  website: '',
};

test('validateSubmission trims note and enforces 2..280 limits', () => {
  assert.ok(validateSubmission('note', { ...base, message: '   ' }).message);
  assert.ok(validateSubmission('note', { ...base, message: ' a ' }).message);
  assert.deepEqual(validateSubmission('note', { ...base, message: ' hi ' }), {});
  assert.deepEqual(validateSubmission('note', { ...base, message: 'x'.repeat(280) }), {});
  assert.ok(validateSubmission('note', { ...base, message: 'x'.repeat(281) }).message);
});

test('validateSubmission validates song required fields, limits, and https-only link', () => {
  const emptyErrs = validateSubmission('song', base);
  assert.ok(emptyErrs.songTitle);
  assert.ok(emptyErrs.artist);
  assert.equal(emptyErrs.link, undefined);
  assert.equal(emptyErrs.message, undefined);

  const overErrs = validateSubmission('song', {
    songTitle: 'a'.repeat(121),
    artist: 'b'.repeat(101),
    link: `https://example.com/${'c'.repeat(230)}`,
    message: 'd'.repeat(201),
    website: '',
  });
  assert.ok(overErrs.songTitle);
  assert.ok(overErrs.artist);
  assert.ok(overErrs.link);
  assert.ok(overErrs.message);

  assert.equal(isValidHttpsLink('https://open.spotify.com/track/123'), true);
  assert.equal(isValidHttpsLink('http://open.spotify.com/track/123'), false);
  assert.equal(isValidHttpsLink('javascript:alert(1)'), false);
  assert.equal(isValidHttpsLink('https://'), false);

  const badLinkErrs = validateSubmission('song', {
    ...base,
    songTitle: 'Track',
    artist: 'Artist',
    link: 'http://example.com/song',
  });
  assert.equal(badLinkErrs.link, 'link must start with https://');

  assert.deepEqual(
    validateSubmission('song', {
      ...base,
      songTitle: '  Night  ',
      artist: '  fakemink  ',
      link: '  https://open.spotify.com/track/123  ',
      message: '  good one  ',
    }),
    {},
  );
});

test('buildSubmissionPayload trims strings and clears song fields for note kind', () => {
  const notePayload = buildSubmissionPayload('note', {
    message: '  hello  ',
    songTitle: 'Ignored',
    artist: 'Ignored',
    link: 'https://ignored.example',
    website: '  ',
  });
  assert.deepEqual(notePayload, {
    kind: 'note',
    message: 'hello',
    songTitle: '',
    artist: '',
    link: '',
    website: '',
  });

  const songPayload = buildSubmissionPayload('song', {
    message: '  play this  ',
    songTitle: '  Track  ',
    artist: '  Artist  ',
    link: '  https://open.spotify.com/track/123  ',
    website: '',
  });
  assert.deepEqual(songPayload, {
    kind: 'song',
    message: 'play this',
    songTitle: 'Track',
    artist: 'Artist',
    link: 'https://open.spotify.com/track/123',
    website: '',
  });
});

test('postSubmission skips fetch on honeypot and maps response states', async () => {
  let calls = 0;
  const fakeFetch: typeof fetch = async () => {
    calls++;
    return new Response(JSON.stringify({ ok: true, delivered: true }), { status: 200 });
  };

  const botOutcome = await postSubmission(
    'https://example.invalid/submissions',
    { kind: 'note', message: 'spam', songTitle: '', artist: '', link: '', website: 'bot.example' },
    fakeFetch,
  );
  assert.equal(botOutcome.status, 'sent');
  assert.equal(calls, 0);

  const okOutcome = await postSubmission(
    'https://example.invalid/submissions',
    { kind: 'note', message: 'hi', songTitle: '', artist: '', link: '', website: '' },
    fakeFetch,
  );
  assert.deepEqual(okOutcome, { status: 'sent', message: 'sent anonymously to Discord' });
  assert.equal(calls, 1);

  const unavailOutcome = await postSubmission(
    'https://example.invalid/submissions',
    { kind: 'note', message: 'hi', songTitle: '', artist: '', link: '', website: '' },
    async () => new Response(JSON.stringify({ ok: true, delivered: false }), { status: 200 }),
  );
  assert.deepEqual(unavailOutcome, {
    status: 'unavailable',
    message: 'notes are unavailable right now',
  });

  const serverErrOutcome = await postSubmission(
    'https://example.invalid/submissions',
    { kind: 'note', message: 'hi', songTitle: '', artist: '', link: '', website: '' },
    async () => new Response(JSON.stringify({ ok: false, error: 'rate limited' }), { status: 429 }),
  );
  assert.deepEqual(serverErrOutcome, { status: 'error', message: 'rate limited' });

  const netErrOutcome = await postSubmission(
    'https://example.invalid/submissions',
    { kind: 'note', message: 'hi', songTitle: '', artist: '', link: '', website: '' },
    async () => {
      throw new Error('offline');
    },
  );
  assert.deepEqual(netErrOutcome, { status: 'error', message: 'could not send, try again' });
});
