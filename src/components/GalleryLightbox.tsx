import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { PixelPhotoRecord } from 'virtual:pixel-gallery';
import {
  formatPhotoCaption,
  pickAdjacentIndex,
  resolveSwipeDirection,
} from '../lib/gallery';
import { startSmoothScroll, stopSmoothScroll } from '../lib/motion';

export interface LightboxProps {
  photos: PixelPhotoRecord[];
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export function Lightbox({ photos, activeIndex, onChangeIndex, onClose }: LightboxProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const didSwipeRef = useRef(false);

  const photo = photos[activeIndex];
  const caption = useMemo(() => (photo ? formatPhotoCaption(photo) : ''), [photo]);

  const goPrev = useCallback(() => {
    onChangeIndex(pickAdjacentIndex(activeIndex, -1, photos.length));
  }, [activeIndex, onChangeIndex, photos.length]);

  const goNext = useCallback(() => {
    onChangeIndex(pickAdjacentIndex(activeIndex, 1, photos.length));
  }, [activeIndex, onChangeIndex, photos.length]);

  useEffect(() => {
    stopSmoothScroll();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      startSmoothScroll();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
        return;
      }
      if (event.key === 'Tab') {
        const root = dialogRef.current;
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || !root.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !root.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onClose]);

  useEffect(() => {
    if (photos.length <= 1) return;
    const nextIdx = pickAdjacentIndex(activeIndex, 1, photos.length);
    const nextPhoto = photos[nextIdx];
    if (!nextPhoto) return;

    let preloadLink: HTMLLinkElement | null = null;
    const runPreload = () => {
      preloadLink = document.createElement('link');
      preloadLink.rel = 'preload';
      preloadLink.as = 'image';
      preloadLink.type = 'image/avif';
      preloadLink.href = nextPhoto.full.avif;
      document.head.appendChild(preloadLink);
    };

    const idleWin = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof idleWin.requestIdleCallback === 'function') {
      const id = idleWin.requestIdleCallback(runPreload, { timeout: 600 });
      return () => {
        idleWin.cancelIdleCallback?.(id);
        preloadLink?.remove();
      };
    }

    const timer = window.setTimeout(runPreload, 200);
    return () => {
      window.clearTimeout(timer);
      preloadLink?.remove();
    };
  }, [activeIndex, photos]);

  if (!photo) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${activeIndex + 1} of ${photos.length}`}
      data-gallery-lightbox=""
      className="fixed inset-0 z-[120] flex flex-col justify-between bg-ink p-4 sm:p-6 lg:p-8"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex items-center justify-between gap-4 border-b-[2px] border-pink pb-3">
        <p className="font-mono text-[13px] font-medium text-paper">
          {activeIndex + 1} / {photos.length}
        </p>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous photo"
            className="min-h-[44px] border-2 border-paper bg-ink px-3 py-1.5 font-sans text-[14px] font-semibold uppercase text-paper hover:border-pink hover:bg-pink hover:text-ink cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next photo"
            className="min-h-[44px] border-2 border-paper bg-ink px-3 py-1.5 font-sans text-[14px] font-semibold uppercase text-paper hover:border-pink hover:bg-pink hover:text-ink cursor-pointer"
          >
            Next
          </button>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="min-h-[44px] border-2 border-pink bg-pink px-3 py-1.5 font-sans text-[14px] font-semibold uppercase text-ink hover:border-paper hover:bg-ink hover:text-paper cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      <div
        data-gallery-lightbox-stage=""
        className="flex min-h-0 flex-1 items-center justify-center py-4 sm:py-6 touch-pan-y select-none"
        onClick={(e) => {
          if (didSwipeRef.current) {
            didSwipeRef.current = false;
            return;
          }
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
        onPointerDown={(e) => {
          didSwipeRef.current = false;
          swipeStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
        }}
        onPointerUp={(e) => {
          const start = swipeStartRef.current;
          swipeStartRef.current = null;
          if (!start || start.pointerId !== e.pointerId) return;
          const dir = resolveSwipeDirection(e.clientX - start.x, e.clientY - start.y, 48);
          if (dir !== 0) {
            didSwipeRef.current = true;
            if (dir === 1) goNext();
            else goPrev();
          }
        }}
        onPointerCancel={() => {
          swipeStartRef.current = null;
          didSwipeRef.current = false;
        }}
      >
        <div
          key={photo.id}
          className="gallery-lightbox-frame flex max-h-full max-w-full overflow-hidden border-[3px] border-pink bg-ink"
        >
          <picture className="flex max-h-full max-w-full items-center justify-center">
            <source type="image/avif" srcSet={photo.full.avif} />
            <source type="image/webp" srcSet={photo.full.webp} />
            <img
              src={photo.full.jpeg}
              width={photo.full.width}
              height={photo.full.height}
              loading="eager"
              decoding="async"
              alt={caption ? `Photograph ${activeIndex + 1}, ${caption}` : `Photograph ${activeIndex + 1}`}
              data-gallery-lightbox-img=""
              className="block max-h-[calc(100svh-14.5rem)] w-auto max-w-full object-contain"
              draggable={false}
            />
          </picture>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t-[2px] border-pink pt-3 font-sans text-[14px] font-medium text-paper">
        <p data-gallery-lightbox-caption="">{caption}</p>
        {photo.camera && <p className="text-paper-dim">{photo.camera}</p>}
      </div>
    </div>
  );
}
