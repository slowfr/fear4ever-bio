import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterLibraryPhotos,
  formatPhotoCaption,
  formatShutterSpeed,
  getGalleryCameraStamp,
  isLibraryHash,
  listUniqueCameras,
  pickAdjacentIndex,
  pickFeaturedPhotos,
  resolveSwipeDirection,
} from './gallery.ts';

test('formatPhotoCaption formats full EXIF fields with double spaces', () => {
  const caption = formatPhotoCaption({
    focalMm: 117,
    aperture: 3.5,
    exposureTime: 1 / 250,
    iso: 100,
    date: 'Aug 2026',
  });
  assert.equal(caption, '117mm  f/3.5  1/250  ISO 100  Aug 2026');
});

test('formatPhotoCaption omits missing, zero, negative, and invalid fields', () => {
  const caption = formatPhotoCaption({
    focalMm: 0,
    aperture: null,
    exposureTime: -1,
    iso: Number.NaN,
    date: '   ',
  });
  assert.equal(caption, '');

  const partial = formatPhotoCaption({
    focalMm: 24.4,
    aperture: 2.0,
    exposureTime: null,
    iso: 400.6,
    date: null,
  });
  assert.equal(partial, '24mm  f/2  ISO 401');
});

test('formatPhotoCaption ignores GPS properties even if present on input', () => {
  const withGps = {
    focalMm: 50,
    aperture: 1.8,
    exposureTime: 1 / 500,
    iso: 200,
    date: 'Sep 2026',
    latitude: 44.17,
    longitude: 28.64,
    GPSLatitude: 44.17,
    GPSLongitude: 28.64,
    gps: '44.17N 28.64E',
  };
  const caption = formatPhotoCaption(withGps);
  assert.equal(caption, '50mm  f/1.8  1/500  ISO 200  Sep 2026');
  assert.equal(caption.includes('44.17'), false);
  assert.equal(caption.includes('28.64'), false);
  assert.equal(/gps/i.test(caption), false);
});

test('formatShutterSpeed handles sub-second, whole, and fractional durations', () => {
  assert.equal(formatShutterSpeed(1 / 250), '1/250');
  assert.equal(formatShutterSpeed(2), '2s');
  assert.equal(formatShutterSpeed(1.5), '1.5s');
  assert.equal(formatShutterSpeed(0), null);
  assert.equal(formatShutterSpeed(undefined), null);
});

test('getGalleryCameraStamp omits stamp when no camera model is known', () => {
  assert.equal(getGalleryCameraStamp([]), null);
  assert.equal(getGalleryCameraStamp([{ camera: '' }, { camera: '   ' }, { camera: null }]), null);
  assert.equal(
    getGalleryCameraStamp([{ camera: 'Pixel 7 Pro' }, { camera: 'pixel 7 pro' }, { camera: '' }]),
    'PIXEL 7 PRO',
  );
});

test('pickAdjacentIndex and resolveSwipeDirection handle wrap-around and swipe threshold', () => {
  assert.equal(pickAdjacentIndex(0, -1, 7), 6);
  assert.equal(pickAdjacentIndex(6, 1, 7), 0);
  assert.equal(pickAdjacentIndex(0, 1, 0), -1);

  assert.equal(resolveSwipeDirection(-80, 10, 48), 1);
  assert.equal(resolveSwipeDirection(80, -10, 48), -1);
  assert.equal(resolveSwipeDirection(-30, 0, 48), 0);
  assert.equal(resolveSwipeDirection(-60, 70, 48), 0);
});

test('pickFeaturedPhotos caps photos without mutating input', () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  assert.deepEqual(pickFeaturedPhotos(input, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pickFeaturedPhotos(input, 0), []);
  assert.equal(input.length, 9);
});

test('listUniqueCameras and filterLibraryPhotos filter by orientation and camera', () => {
  const sample = [
    { id: '1', width: 4000, height: 3000, camera: 'Pixel 7 Pro' },
    { id: '2', width: 3000, height: 4000, camera: 'pixel 7 pro' },
    { id: '3', width: 1600, height: 1200, camera: 'Canon AE-1' },
    { id: '4', width: 1000, height: 1500, camera: null },
  ];
  assert.deepEqual(listUniqueCameras(sample), ['Pixel 7 Pro', 'Canon AE-1']);
  assert.deepEqual(
    filterLibraryPhotos(sample, { orientation: 'portrait', camera: 'all' }).map((p) => p.id),
    ['2', '4'],
  );
  assert.deepEqual(
    filterLibraryPhotos(sample, { orientation: 'landscape', camera: 'Canon AE-1' }).map(
      (p) => p.id,
    ),
    ['3'],
  );
});

test('isLibraryHash detects #library route hashes cleanly', () => {
  assert.equal(isLibraryHash('#library'), true);
  assert.equal(isLibraryHash('#LIBRARY'), true);
  assert.equal(isLibraryHash('#gallery'), false);
  assert.equal(isLibraryHash(''), false);
});
