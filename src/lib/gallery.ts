export interface CaptionInput {
  focalMm?: number | null;
  aperture?: number | null;
  exposureTime?: number | null;
  iso?: number | null;
  date?: string | null;
}

export function formatShutterSpeed(exposure?: number | null): string | null {
  if (typeof exposure !== 'number' || !Number.isFinite(exposure) || exposure <= 0) {
    return null;
  }
  if (exposure >= 1) {
    return `${exposure.toFixed(1).replace(/\.0$/, '')}s`;
  }
  return `1/${Math.round(1 / exposure)}`;
}

export function formatPhotoCaption(input: CaptionInput): string {
  const parts: string[] = [];

  if (typeof input.focalMm === 'number' && Number.isFinite(input.focalMm) && input.focalMm > 0) {
    parts.push(`${Math.round(input.focalMm)}mm`);
  }

  if (typeof input.aperture === 'number' && Number.isFinite(input.aperture) && input.aperture > 0) {
    parts.push(`f/${input.aperture.toFixed(1).replace(/\.0$/, '')}`);
  }

  const shutter = formatShutterSpeed(input.exposureTime);
  if (shutter) {
    parts.push(shutter);
  }

  if (typeof input.iso === 'number' && Number.isFinite(input.iso) && input.iso > 0) {
    parts.push(`ISO ${Math.round(input.iso)}`);
  }

  if (typeof input.date === 'string' && input.date.trim().length > 0) {
    parts.push(input.date.trim());
  }

  return parts.join('  ');
}

export function formatPhotoSpecs(input: Omit<CaptionInput, 'date'>): string {
  return formatPhotoCaption({
    focalMm: input.focalMm,
    aperture: input.aperture,
    exposureTime: input.exposureTime,
    iso: input.iso,
  });
}

export function getGalleryCameraStamp(
  photos: ReadonlyArray<{ camera?: string | null }>,
): string | null {
  const seen = new Set<string>();
  const models: string[] = [];

  for (const photo of photos) {
    const model = typeof photo.camera === 'string' ? photo.camera.trim() : '';
    if (!model) continue;
    const key = model.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      models.push(model.toUpperCase());
    }
  }

  if (models.length === 0) {
    return null;
  }

  return models.join(' • ');
}

export function pickAdjacentIndex(current: number, delta: number, total: number): number {
  if (total <= 0) return -1;
  return (((current + delta) % total) + total) % total;
}

export function resolveSwipeDirection(
  deltaX: number,
  deltaY: number,
  threshold = 48,
): -1 | 0 | 1 {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < threshold || absX <= absY * 1.2) {
    return 0;
  }
  return deltaX < 0 ? 1 : -1;
}

export const GALLERY_FEATURED_LIMIT = 7;
export const LIBRARY_PAGE_SIZE = 24;

export type LibraryOrientation = 'all' | 'landscape' | 'portrait';

export interface LibraryPhotoMeta {
  width?: number;
  height?: number;
  camera?: string | null;
}

export function getPhotoOrientation(photo: LibraryPhotoMeta): 'landscape' | 'portrait' {
  const w = photo.width || 1;
  const h = photo.height || 1;
  return h > w ? 'portrait' : 'landscape';
}

export function pickFeaturedPhotos<T>(
  photos: readonly T[],
  limit = GALLERY_FEATURED_LIMIT,
): T[] {
  if (limit <= 0) return [];
  return photos.slice(0, limit);
}

export function listUniqueCameras(
  photos: ReadonlyArray<{ camera?: string | null }>,
): string[] {
  const seen = new Set<string>();
  const cameras: string[] = [];
  for (const photo of photos) {
    const model = typeof photo.camera === 'string' ? photo.camera.trim() : '';
    if (!model) continue;
    const key = model.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cameras.push(model);
    }
  }
  return cameras;
}

export function filterLibraryPhotos<T extends LibraryPhotoMeta>(
  photos: readonly T[],
  filters: { orientation: LibraryOrientation; camera: string },
): T[] {
  const cameraFilter = filters.camera.trim().toLowerCase();
  return photos.filter((photo) => {
    if (filters.orientation !== 'all' && getPhotoOrientation(photo) !== filters.orientation) {
      return false;
    }
    if (cameraFilter && cameraFilter !== 'all') {
      const model = typeof photo.camera === 'string' ? photo.camera.trim().toLowerCase() : '';
      if (model !== cameraFilter) return false;
    }
    return true;
  });
}

export function isLibraryHash(hash: string): boolean {
  const normalized = hash.trim().toLowerCase();
  return normalized === '#library' || normalized.startsWith('#library?');
}

