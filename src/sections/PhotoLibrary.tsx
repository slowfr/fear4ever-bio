import { type CSSProperties, useCallback, useMemo, useRef, useState } from 'react';
import { pixelPhotos, type PixelPhotoRecord } from 'virtual:pixel-gallery';
import { Lightbox } from '../components/GalleryLightbox';
import { Burst, Crosshair } from '../components/marks';
import {
  filterLibraryPhotos,
  formatPhotoCaption,
  formatPhotoSpecs,
  LIBRARY_PAGE_SIZE,
  type LibraryOrientation,
  listUniqueCameras,
} from '../lib/gallery';

interface PhotoLibraryProps {
  onBack: () => void;
}

const ORIENTATIONS: readonly LibraryOrientation[] = ['all', 'landscape', 'portrait'] as const;

export function PhotoLibrary({ onBack }: PhotoLibraryProps) {
  const [orientation, setOrientation] = useState<LibraryOrientation>('all');
  const [camera, setCamera] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'duo' | 'color'>('duo');
  const [visibleCount, setVisibleCount] = useState<number>(LIBRARY_PAGE_SIZE);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const cameras = useMemo(() => listUniqueCameras(pixelPhotos), []);
  const filteredPhotos = useMemo(
    () => filterLibraryPhotos(pixelPhotos, { orientation, camera }),
    [camera, orientation],
  );
  const visiblePhotos = useMemo(
    () => filteredPhotos.slice(0, visibleCount),
    [filteredPhotos, visibleCount],
  );

  const handleOpen = useCallback((index: number, opener: HTMLButtonElement) => {
    openerRef.current = opener;
    setActiveIndex(index);
  }, []);

  const handleClose = useCallback(() => {
    setActiveIndex(null);
    const opener = openerRef.current;
    openerRef.current = null;
    if (opener && document.body.contains(opener)) {
      window.requestAnimationFrame(() => opener.focus());
    }
  }, []);

  const updateOrientation = (next: LibraryOrientation) => {
    setOrientation(next);
    setVisibleCount(LIBRARY_PAGE_SIZE);
  };

  const updateCamera = (next: string) => {
    setCamera(next);
    setVisibleCount(LIBRARY_PAGE_SIZE);
  };

  const hasMore = visiblePhotos.length < filteredPhotos.length;

  return (
    <div
      data-photo-library=""
      className="relative min-h-screen overflow-x-clip bg-ink text-paper"
    >
      <header className="sticky top-0 z-50 w-full border-b-2 border-ink-2 bg-ink">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <a
            href="#gallery"
            onClick={(e) => {
              e.preventDefault();
              onBack();
            }}
            data-library-back=""
            className="inline-flex min-h-[44px] items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.06em] text-paper hover:text-cyan transition-colors sm:text-sm whitespace-nowrap shrink-0"
          >
            &larr; back to photos
          </a>

          <p className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-paper-dim whitespace-nowrap shrink-0">
            {filteredPhotos.length} {filteredPhotos.length === 1 ? 'photo' : 'photos'}
          </p>
        </div>
      </header>

      <main className="relative px-4 pb-20 pt-10 sm:px-8 lg:px-12 lg:pb-24 lg:pt-14">
        <div
          aria-hidden="true"
          className="halftone pointer-events-none absolute top-0 right-0 z-0 h-[180px] w-[240px] opacity-15 sm:h-[220px] sm:w-[320px]"
          style={{ '--halftone-color': '#FF2E88', '--halftone-size': '14px' } as CSSProperties}
        />

        <div className="relative z-10 mx-auto max-w-[1344px]">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div className="inline-block bg-pink px-4 py-2 text-ink sm:px-5 sm:py-3">
              <h1 className="hud-display text-left text-[clamp(3rem,10vw,7rem)] leading-[0.88] text-ink">
                LIBRARY
              </h1>
            </div>

            <div className="flex items-center gap-4 text-paper">
              <span aria-hidden="true" className="text-pink">
                <Crosshair size={22} />
              </span>
              <span aria-hidden="true" className="text-paper">
                <Burst size={26} />
              </span>
            </div>
          </div>

          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-y-[2px] border-paper/25 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Filter by orientation"
                className="inline-flex border-2 border-paper"
              >
                {ORIENTATIONS.map((opt) => {
                  const active = orientation === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      data-library-orientation={opt}
                      aria-pressed={active}
                      onClick={() => updateOrientation(opt)}
                      className={`min-h-[44px] px-3 font-mono text-[12px] font-bold uppercase cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                        active
                          ? 'bg-pink text-ink'
                          : 'bg-ink text-paper hover:bg-paper/15'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {cameras.length > 1 && (
                <div
                  role="group"
                  aria-label="Filter by camera"
                  className="inline-flex flex-wrap border-2 border-paper"
                >
                  <button
                    type="button"
                    data-library-camera="all"
                    aria-pressed={camera === 'all'}
                    onClick={() => updateCamera('all')}
                    className={`min-h-[44px] px-3 font-mono text-[12px] font-bold uppercase cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                      camera === 'all'
                        ? 'bg-cyan text-ink'
                        : 'bg-ink text-paper hover:bg-paper/15'
                    }`}
                  >
                    all gear
                  </button>
                  {cameras.map((model) => {
                    const active = camera === model;
                    return (
                      <button
                        key={model}
                        type="button"
                        data-library-camera={model}
                        aria-pressed={active}
                        onClick={() => updateCamera(model)}
                        className={`min-h-[44px] px-3 font-mono text-[12px] font-bold uppercase cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                          active
                            ? 'bg-cyan text-ink'
                            : 'bg-ink text-paper hover:bg-paper/15'
                        }`}
                      >
                        {model}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              role="group"
              aria-label="Photo tone"
              className="inline-flex border-2 border-paper"
            >
              {(['duo', 'color'] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    data-library-tone={mode}
                    aria-pressed={active}
                    onClick={() => setViewMode(mode)}
                    className={`min-h-[44px] px-3 font-mono text-[12px] font-bold uppercase cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan focus-visible:-outline-offset-2 ${
                      active
                        ? 'bg-paper text-ink'
                        : 'bg-ink text-paper hover:bg-paper/15'
                    }`}
                  >
                    {mode === 'duo' ? 'duotone' : 'color'}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredPhotos.length === 0 ? (
            <div className="border-[3px] border-paper/30 bg-ink-2 p-10 text-center">
              <p className="font-display text-2xl font-extrabold uppercase text-paper">
                No matching photos
              </p>
              <button
                type="button"
                onClick={() => {
                  updateOrientation('all');
                  updateCamera('all');
                }}
                className="mt-4 inline-flex min-h-[44px] items-center border-2 border-pink bg-pink px-4 py-2 font-mono text-xs font-bold uppercase text-ink hover:bg-ink hover:text-paper cursor-pointer"
              >
                reset filters
              </button>
            </div>
          ) : (
            <div
              data-library-grid=""
              className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4"
            >
              {visiblePhotos.map((photo: PixelPhotoRecord, index: number) => {
                const specs = formatPhotoSpecs(photo);
                const fullCaption = formatPhotoCaption(photo);
                const backingClass = index % 3 === 0 ? 'bg-pink' : index % 3 === 1 ? 'bg-purple' : 'bg-cyan';

                return (
                  <figure key={photo.id} data-library-item={photo.id} className="flex flex-col">
                    <button
                      type="button"
                      onClick={(e) => handleOpen(index, e.currentTarget)}
                      aria-label={fullCaption ? `Open photo ${index + 1}: ${fullCaption}` : `Open photo ${index + 1}`}
                      className="group relative flex h-full w-full flex-col pb-[8px] pr-[8px] text-left cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-3"
                    >
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-[8px] left-[8px] right-0 bottom-0 z-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${backingClass}`}
                      />
                      <div className="relative z-10 flex h-full w-full flex-col">
                        <div className="relative aspect-[4/3] w-full overflow-hidden border-[3px] border-paper bg-ink">
                          {viewMode === 'duo' ? (
                            <picture className="block h-full w-full">
                              <source type="image/webp" srcSet={photo.duo.webp} />
                              <img
                                src={photo.duo.jpeg}
                                width={photo.duo.width}
                                height={photo.duo.height}
                                loading="lazy"
                                decoding="async"
                                alt={fullCaption ? `Photograph ${index + 1}, ${fullCaption}` : `Photograph ${index + 1}`}
                                className="block h-full w-full object-cover"
                              />
                            </picture>
                          ) : (
                            <picture className="block h-full w-full">
                              <source type="image/avif" srcSet={photo.grid.avif} />
                              <source type="image/webp" srcSet={photo.grid.webp} />
                              <img
                                src={photo.grid.jpeg}
                                width={photo.grid.width}
                                height={photo.grid.height}
                                loading="lazy"
                                decoding="async"
                                alt={fullCaption ? `Photograph ${index + 1}, ${fullCaption}` : `Photograph ${index + 1}`}
                                className="block h-full w-full object-cover"
                              />
                            </picture>
                          )}
                        </div>
                        <figcaption className="flex flex-1 flex-col justify-between border-x-[3px] border-b-[3px] border-paper bg-ink px-2.5 py-2 leading-snug text-paper group-hover:bg-pink group-hover:text-ink">
                          {specs && (
                            <span className="block font-sans text-[12px] font-medium sm:text-[13px]">
                              {specs}
                            </span>
                          )}
                          {photo.date && (
                            <span className="mt-0.5 block font-mono text-[11px] font-medium text-paper-dim group-hover:text-ink">
                              {photo.date}
                            </span>
                          )}
                        </figcaption>
                      </div>
                    </button>
                  </figure>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                data-library-load-more=""
                onClick={() => setVisibleCount((prev) => prev + LIBRARY_PAGE_SIZE)}
                className="inline-flex min-h-[44px] items-center border-[3px] border-paper bg-ink px-6 py-2.5 font-display text-xl font-extrabold uppercase tracking-[0.02em] text-paper hover:border-pink hover:bg-pink hover:text-ink cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-3"
              >
                load more ({filteredPhotos.length - visiblePhotos.length} left)
              </button>
            </div>
          )}
        </div>
      </main>

      {activeIndex !== null && (
        <Lightbox
          photos={visiblePhotos}
          activeIndex={activeIndex}
          onChangeIndex={setActiveIndex}
          onClose={handleClose}
        />
      )}
    </div>
  );
}
