import assert from 'node:assert/strict';
import test from 'node:test';
import { formatLoadoutCount, getLoadoutGridTemplate, LOADOUT_PANELS } from '../data/loadout.ts';

test('LOADOUT_PANELS exposes four panels with accurate item counts and links', () => {
  assert.equal(LOADOUT_PANELS.length, 4);

  const counts = LOADOUT_PANELS.map((panel) => [panel.id, formatLoadoutCount(panel)]);
  assert.deepEqual(counts, [
    ['coding', '3 items'],
    ['gaming', '7 games'],
    ['music', '5 items'],
    ['photography', '5 items'],
  ]);

  assert.equal(LOADOUT_PANELS[0].link, undefined);
  assert.equal(LOADOUT_PANELS[1].link, undefined);
  assert.deepEqual(LOADOUT_PANELS[2].link, { label: 'hear it', href: '#rotation' });
  assert.deepEqual(LOADOUT_PANELS[3].link, { label: 'see the photos', href: '#gallery' });
});

test('formatLoadoutCount handles singular and plural counts', () => {
  assert.equal(
    formatLoadoutCount({ items: ['only'], countUnit: { singular: 'game', plural: 'games' } }),
    '1 game',
  );
  assert.equal(
    formatLoadoutCount({ items: ['a', 'b'], countUnit: { singular: 'item', plural: 'items' } }),
    '2 items',
  );
});

test('getLoadoutGridTemplate allocates equal 25fr columns when idle and 46/18 when expanded', () => {
  assert.equal(getLoadoutGridTemplate(null, 4), '25fr 25fr 25fr 25fr');
  assert.equal(getLoadoutGridTemplate(0, 4), '46fr 18fr 18fr 18fr');
  assert.equal(getLoadoutGridTemplate(2, 4), '18fr 18fr 46fr 18fr');
});

test('every game in gaming panel has a valid https URL', () => {
  const gaming = LOADOUT_PANELS.find((p) => p.id === 'gaming');
  assert.ok(gaming?.itemLinks);
  for (const game of gaming.items) {
    const url = gaming.itemLinks[game];
    assert.ok(typeof url === 'string' && url.startsWith('https://'), `Missing URL for ${game}`);
    assert.doesNotThrow(() => new URL(url));
  }
});
