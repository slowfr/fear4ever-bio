import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { pixelPhotos, type PixelPhotoRecord } from 'virtual:pixel-gallery';
import { Burst, Crosshair, Stamp } from '../components/marks';
import {
  formatPhotoCaption,
  getGalleryCameraStamp,
  pickAdjacentIndex,
  resolveSwipeDirection,
} from '../lib/gallery';
import {
  prefersReducedMotionNow,
  startSmoothScroll,
  stopSmoothScroll,
} from '../lib/motion';

gsap.registerPlugin(ScrollTrigger);

interface LayoutSlot {
  photo: PixelPhotoRecord;
  className: string;
  frameClassName: string;
  stretchDesktop?: boolean;
}

function WireframeFloor({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      data-gallery-mark="wireframe-floor"
      width="220"
      height="78"
      viewBox="0 0 220 78"
      fill="none"
      className={className}
    >
      <path
        d="M10 10H210M0 24H220M0 40H220M0 58H220M0 77H220"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.72"
      />
      <path
        d="M35 10L0 77M60 10L28 77M85 10L66 77M110 10V77M135 10L154 77M160 10L192 77M185 10L220 77"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.72"
      />
    </svg>
  );
}

function arrangePosterSlots(photos: PixelPhotoRecord[]): LayoutSlot[] {
  const landscapes = photos.filter((p) => {
    const w = p.duo.width || p.width || 1;
    const h = p.duo.height || p.height || 1;
    return w >= h;
  });
  const portraits = photos
    .filter((p) => {
      const w = p.duo.width || p.width || 1;
      const h = p.duo.height || p.height || 1;
      return h > w;
    })
    .sort((a, b) => {
      const ra = (a.duo.width || 1) / (a.duo.height || 1);
      const rb = (b.duo.width || 1) / (b.duo.height || 1);
      return ra - rb;
    });

  const used = new Set<string>();
  const take = (list: PixelPhotoRecord[], idx: number): PixelPhotoRecord | undefined => {
    const candidate = list[idx];
    if (candidate && !used.has(candidate.id)) {
      used.add(candidate.id);
      return candidate;
    }
    return undefined;
  };

  const slots: LayoutSlot[] = [];
  const pushIf = (
    photo: PixelPhotoRecord | undefined,
    className: string,
    frameClassName: string,
    stretchDesktop = false,
  ) => {
    if (!photo) return;
    slots.push({ photo, className, frameClassName, stretchDesktop });
  };

  // Row 1 (desktop 8 + 4, mobile 2 + 1/1 pair)
  pushIf(
    take(landscapes, 0),
    'col-span-2 lg:col-span-8',
    'aspect-[4/3]',
  );
  pushIf(
    take(portraits, 0),
    'col-span-1 lg:col-span-4',
    'aspect-[3/4] lg:aspect-auto lg:flex-1 lg:min-h-0',
    true,
  );

  // Row 2 (desktop 3 + 3 + 6, mobile portrait pair completion + full-width portrait + landscape)
  pushIf(
    take(portraits, 1),
    'col-span-1 lg:col-span-3',
    'aspect-[3/4] lg:aspect-auto lg:flex-1 lg:min-h-0',
    true,
  );
  pushIf(
    take(portraits, 2),
    'col-span-2 lg:col-span-3',
    'aspect-[3/4] lg:aspect-auto lg:flex-1 lg:min-h-0',
    true,
  );
  pushIf(
    take(landscapes, 1),
    'col-span-2 lg:col-span-6',
    'aspect-[4/3]',
  );

  // Row 3 (desktop 6 + 6, mobile full-width landscapes)
  pushIf(
    take(landscapes, 2),
    'col-span-2 lg:col-span-6',
    'aspect-[4/3]',
  );
  pushIf(
    take(landscapes, 3),
    'col-span-2 lg:col-span-6',
    'aspect-[4/3]',
  );

  // Append any extra photos gracefully by orientation
  for (const photo of photos) {
    if (used.has(photo.id)) continue;
    const isPortrait = (photo.duo.height || 1) > (photo.duo.width || 1);
    slots.push({
      photo,
      className: isPortrait ? 'col-span-1 lg:col-span-4' : 'col-span-2 lg:col-span-6',
      frameClassName: isPortrait ? 'aspect-[3/4]' : 'aspect-[4/3]',
    });
  }

  return slots;
}

interface GalleryCardProps {
  photo: PixelPhotoRecord;
  index: number;
  className: string;
  frameClassName: string;
  stretchDesktop?: boolean;
  onOpen: (index: number, opener: HTMLButtonElement) => void;
}

function GalleryCard({
  photo,
  index,
  className,
  frameClassName,
  stretchDesktop = false,
  onOpen,
}: GalleryCardProps) {
  const [mountColor, setMountColor] = useState(false);
  const [showColor, setShowColor] = useState(false);
  const caption = useMemo(() => formatPhotoCaption(photo), [photo]);

  const canHoverFine = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const activateColor = () => {
    setMountColor(true);
    setShowColor(true);
  };

  const deactivateColor = () => {
    setShowColor(false);
  };

  return (
    <figure
      data-gallery-frame=""
      className={`${className} flex flex-col`}
    >
      <button
        type="button"
        data-gallery-open={photo.id}
        data-gallery-index={index}
        onClick={(e) => onOpen(index, e.currentTarget)}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse' && canHoverFine()) {
            activateColor();
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            deactivateColor();
          }
        }}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) {
            activateColor();
          }
        }}
        onBlur={deactivateColor}
        aria-label={caption ? `Open photo ${index + 1}: ${caption}` : `Open photo ${index + 1}`}
        className="group flex h-full w-full flex-col text-left focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-3 cursor-pointer"
      >
        <div
          className={`relative w-full overflow-hidden border-[3px] border-pink bg-ink ${frameClassName}`}
        >
          <picture
            className={`block h-full w-full ${stretchDesktop ? 'lg:absolute lg:inset-0' : ''}`}
          >
            <source type="image/webp" srcSet={photo.duo.webp} />
            <img
              src={photo.duo.jpeg}
              width={photo.duo.width}
              height={photo.duo.height}
              loading="lazy"
              decoding="async"
              alt={caption ? `Photograph ${index + 1}, ${caption}` : `Photograph ${index + 1}`}
              data-gallery-duo=""
              className="block h-full w-full object-cover"
            />
          </picture>

          {mountColor && (
            <picture
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 block h-full w-full ${
                showColor ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <source type="image/avif" srcSet={photo.grid.avif} />
              <source type="image/webp" srcSet={photo.grid.webp} />
              <img
                src={photo.grid.jpeg}
                width={photo.grid.width}
                height={photo.grid.height}
                loading="eager"
                decoding="async"
                alt=""
                className="block h-full w-full object-cover"
              />
            </picture>
          )}

          <div
            aria-hidden="true"
            className="gallery-halftone pointer-events-none absolute inset-0"
          />
        </div>

        <figcaption
          data-gallery-caption={photo.id}
          className={`w-full border-x-[3px] border-b-[3px] border-pink px-2.5 py-2 font-sans text-[14px] font-medium leading-snug tracking-[0.01em] sm:px-3 ${
            showColor ? 'bg-pink text-ink' : 'bg-ink text-paper'
          }`}
        >
          {caption}
        </figcaption>
      </button>
    </figure>
  );
}

interface LightboxProps {
  photos: PixelPhotoRecord[];
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

function Lightbox({ photos, activeIndex, onChangeIndex, onClose }: LightboxProps) {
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
            className="border-2 border-paper bg-ink px-3 py-1.5 font-sans text-[14px] font-semibold uppercase text-paper hover:border-pink hover:bg-pink hover:text-ink cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next photo"
            className="border-2 border-paper bg-ink px-3 py-1.5 font-sans text-[14px] font-semibold uppercase text-paper hover:border-pink hover:bg-pink hover:text-ink cursor-pointer"
          >
            Next
          </button>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="border-2 border-pink bg-pink px-3 py-1.5 font-sans text-[14px] font-semibold uppercase text-ink hover:border-paper hover:bg-ink hover:text-paper cursor-pointer"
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

export function Gallery() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const slots = useMemo(() => arrangePosterSlots(pixelPhotos), []);
  const orderedPhotos = useMemo(() => slots.map((s) => s.photo), [slots]);
  const cameraStampText = useMemo(
    () => getGalleryCameraStamp(orderedPhotos),
    [orderedPhotos],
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

  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const headingLines = Array.from(
      root.querySelectorAll<HTMLElement>('[data-gallery-heading-line]'),
    );
    const frames = Array.from(
      root.querySelectorAll<HTMLElement>('[data-gallery-frame]'),
    );

    const setFinal = () => {
      gsap.set([...headingLines, ...frames], {
        opacity: 1,
        x: 0,
        scale: 1,
        clearProps: 'willChange',
      });
    };

    if (prefersReducedMotionNow()) {
      setFinal();
      return;
    }

    const rect = root.getBoundingClientRect();
    const alreadyInOrPast = rect.top <= window.innerHeight * 0.88;
    const isHashTarget = window.location.hash === '#gallery';
    if (alreadyInOrPast || isHashTarget) {
      setFinal();
      return;
    }

    gsap.set(headingLines, { opacity: 0, x: -28, willChange: 'transform, opacity' });
    gsap.set(frames, { opacity: 0, scale: 0.94, willChange: 'transform, opacity' });

    let revealed = false;
    let tl: gsap.core.Timeline | null = null;
    let fallbackTimer: number | null = null;

    const playReveal = (instant: boolean) => {
      if (revealed) return;
      revealed = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (instant) {
        setFinal();
        return;
      }

      tl = gsap.timeline({
        onComplete: () => {
          gsap.set([...headingLines, ...frames], { clearProps: 'willChange' });
        },
      });

      tl.to(
        headingLines,
        {
          opacity: 1,
          x: 0,
          duration: 0.42,
          stagger: 0.08,
          ease: 'expo.out',
        },
        0,
      );

      // Hard-cut 3-step scale (0.94 -> 0.97 -> 1), 100ms apart per frame.
      frames.forEach((frame, idx) => {
        const startAt = 0.22 + idx * 0.1;
        tl!.set(frame, { opacity: 1, scale: 0.94 }, startAt);
        tl!.set(frame, { scale: 0.97 }, startAt + 0.045);
        tl!.set(frame, { scale: 1 }, startAt + 0.09);
      });
    };

    const trigger = ScrollTrigger.create({
      trigger: root,
      start: 'top 75%',
      once: true,
      onEnter: () => playReveal(false),
      onLeave: () => playReveal(true),
      onEnterBack: () => playReveal(true),
    });

    fallbackTimer = window.setTimeout(() => {
      playReveal(true);
    }, 1500);

    return () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      trigger.kill();
      tl?.kill();
    };
  }, []);

  return (
    <section
      id="gallery"
      ref={sectionRef}
      aria-labelledby="gallery-heading"
      className="relative overflow-x-clip bg-ink px-4 pb-20 pt-16 text-paper sm:px-8 lg:px-12 lg:pb-28 lg:pt-24"
    >
      <div className="mx-auto max-w-[1344px]">
        <div className="relative mb-10 grid grid-cols-12 items-end gap-6 lg:mb-12">
          <div className="col-span-12 lg:col-span-8">
            <h2
              id="gallery-heading"
              className="hud-display text-left text-[clamp(4.2rem,15.5vw,12.5rem)] text-pink"
            >
              <span data-gallery-heading-line="" className="block">
                SLOW
              </span>
              <span data-gallery-heading-line="" className="block">
                FRAMES
              </span>
            </h2>
          </div>

          <div className="col-span-12 flex items-end justify-end gap-6 lg:col-span-4 lg:flex-col lg:items-end lg:justify-between lg:self-stretch">
            <div className="flex items-center gap-6">
              <span
                aria-hidden="true"
                data-gallery-mark="crosshair-top"
                className="pointer-events-none inline-flex text-pink"
              >
                <Crosshair size={22} />
              </span>
              <span
                aria-hidden="true"
                data-gallery-mark="burst"
                className="pointer-events-none inline-flex text-paper"
              >
                <Burst size={28} />
              </span>
              {cameraStampText && (
                <div
                  data-gallery-mark="camera-stamp"
                  aria-hidden="true"
                  className="pointer-events-none rotate-[-7deg] text-cyan"
                >
                  <Stamp text={`${cameraStampText} • ${cameraStampText} • `} size={92} />
                </div>
              )}
            </div>

            <WireframeFloor className="pointer-events-none hidden text-pink lg:block" />
          </div>
        </div>

        <div className="grid grid-cols-2 items-stretch gap-6 lg:grid-cols-12">
          {slots.map((slot, index) => (
            <GalleryCard
              key={slot.photo.id}
              photo={slot.photo}
              index={index}
              className={slot.className}
              frameClassName={slot.frameClassName}
              stretchDesktop={slot.stretchDesktop}
              onOpen={handleOpen}
            />
          ))}
        </div>

        <div className="mt-8 hidden justify-end lg:flex">
          <span
            aria-hidden="true"
            data-gallery-mark="crosshair-bottom"
            className="pointer-events-none inline-flex text-paper"
          >
            <Crosshair size={20} />
          </span>
        </div>
      </div>

      {activeIndex !== null && (
        <Lightbox
          photos={orderedPhotos}
          activeIndex={activeIndex}
          onChangeIndex={setActiveIndex}
          onClose={handleClose}
        />
      )}
    </section>
  );
}
