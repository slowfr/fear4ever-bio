declare module 'virtual:pixel-gallery' {
  import type { PixelPhotoRecord } from '../vite-plugin-pixel-gallery';
  export type {
    DuoFormatSources,
    PhotoFormatSources,
    PixelPhotoRecord,
  } from '../vite-plugin-pixel-gallery';
  export const pixelPhotos: PixelPhotoRecord[];
}
