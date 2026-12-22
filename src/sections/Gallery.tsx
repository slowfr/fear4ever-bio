import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { pixelPhotos, type PixelPhotoRecord } from 'virtual:pixel-gallery';
import { Lightbox } from '../components/GalleryLightbox';
import { Burst, Crosshair, Stamp } from '../components/marks';
import {
  formatPhotoCaption,
  formatPhotoSpecs,
  GALLERY_FEATURED_LIMIT,
  getGalleryCameraStamp,
  pickFeaturedPhotos,
} from '../lib/gallery';
import { HeadingHit } from '../components/HeadingHit';
import { useSectionReveal } from '../lib/motion';
import { createSectionParallax, pop, prepareHeadingHit } from '../lib/scroll';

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

const OFFSET_BLOCK_CLASSES = [
  'bg-pink',
  'bg-purple',
  'bg-pink',
  'bg-cyan',
  'bg-purple',
  'bg-pink',
  'bg-purple',
] as const;

interface GalleryCardProps {
  photo: PixelPhotoRecord;
  index: number;
  className: string;
  frameClassName: string;
  stretchDesktop?: boolean;
  blockRef: (el: HTMLDivElement | null) => void;
  photoWrapRef: (el: HTMLDivElement | null) => void;
  onOpen: (index: number, opener: HTMLButtonElement) => void;
}

function GalleryCard({
  photo,
  index,
  className,
  frameClassName,
  stretchDesktop = false,
  blockRef,
  photoWrapRef,
  onOpen,
}: GalleryCardProps) {
  const [mountColor, setMountColor] = useState(false);
  const [showColor, setShowColor] = useState(false);
  const specs = useMemo(() => formatPhotoSpecs(photo), [photo]);
  const fullCaption = useMemo(() => formatPhotoCaption(photo), [photo]);
  const offsetColorClass = OFFSET_BLOCK_CLASSES[index % OFFSET_BLOCK_CLASSES.length];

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
        aria-label={fullCaption ? `Open photo ${index + 1}: ${fullCaption}` : `Open photo ${index + 1}`}
        className="group relative flex h-full w-full flex-col pb-[14px] pr-[14px] text-left focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-3 cursor-pointer"
      >
        {/* Flat colour block offset 14px behind the frame, scrolling at a different speed */}
        <div
          ref={blockRef}
          aria-hidden="true"
          data-gallery-offset-block={index}
          className={`pointer-events-none absolute top-[14px] left-[14px] right-0 bottom-0 z-0 ${offsetColorClass}`}
        />

        <div
          ref={photoWrapRef}
          className="relative z-10 flex h-full w-full flex-col"
        >
          <div
            className={`relative w-full max-h-[65svh] overflow-hidden border-[3px] border-paper bg-ink lg:max-h-none ${frameClassName}`}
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
                alt={fullCaption ? `Photograph ${index + 1}, ${fullCaption}` : `Photograph ${index + 1}`}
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
          </div>

          <figcaption
            data-gallery-caption={photo.id}
            className={`w-full border-x-[3px] border-b-[3px] border-paper px-2.5 py-2 leading-snug tracking-[0.01em] sm:px-3 ${
              showColor ? 'bg-pink text-ink' : 'bg-ink text-paper'
            }`}
          >
            {specs && (
              <span className="block font-sans text-[13px] sm:text-[14px] font-medium">
                {specs}
              </span>
            )}
            {photo.date && (
              <span
                data-gallery-date={photo.id}
                className={`mt-0.5 block font-mono text-[12px] font-medium ${
                  showColor ? 'text-ink' : 'text-paper-dim'
                }`}
              >
                {photo.date}
              </span>
            )}
          </figcaption>
        </div>
      </button>
    </figure>
  );
}

export function Gallery() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const headingDriftRef = useRef<HTMLDivElement | null>(null);
  const headingHitRef = useRef<HTMLDivElement | null>(null);
  const halftoneRef = useRef<HTMLDivElement | null>(null);
  const crosshairTopRef = useRef<HTMLSpanElement | null>(null);
  const burstRef = useRef<HTMLSpanElement | null>(null);
  const cameraStampRef = useRef<HTMLDivElement | null>(null);
  const wireframeRef = useRef<HTMLDivElement | null>(null);
  const crosshairBottomRef = useRef<HTMLSpanElement | null>(null);
  const blockRefs = useRef<Array<HTMLDivElement | null>>([]);
  const photoWrapRefs = useRef<Array<HTMLDivElement | null>>([]);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const featuredPhotos = useMemo(
    () => pickFeaturedPhotos(pixelPhotos, GALLERY_FEATURED_LIMIT),
    [],
  );
  const slots = useMemo(() => arrangePosterSlots(featuredPhotos), [featuredPhotos]);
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

  // Single scrubbed ScrollTrigger for Gallery marks, halftone, offset blocks, and photo parallax
  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    return createSectionParallax(
      root,
      [
        { el: halftoneRef.current, speed: -0.35, name: 'gallery-halftone' },
        { el: crosshairTopRef.current, speed: 0.4, name: 'gallery-crosshair-top' },
        { el: burstRef.current, speed: -0.45, name: 'gallery-burst' },
        { el: cameraStampRef.current, speed: 0.65, name: 'gallery-camera-stamp' },
        { el: wireframeRef.current, speed: -0.35, name: 'gallery-wireframe' },
        { el: crosshairBottomRef.current, speed: 0.5, name: 'gallery-crosshair-bottom' },
        ...slots.flatMap((slot, idx) => [
          {
            el: blockRefs.current[idx] ?? null,
            speed: idx % 2 === 0 ? -0.07 : 0.07,
            name: `gallery-block-${slot.photo.id}`,
          },
          {
            el: photoWrapRefs.current[idx] ?? null,
            speed: idx % 2 === 0 ? 0.025 : -0.025,
            name: `gallery-photo-${slot.photo.id}`,
          },
        ]),
      ],
      {
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.4,
        headingDrift: { el: headingDriftRef.current, dir: -1, px: 40 },
      },
    );
  }, [slots]);

  useSectionReveal(sectionRef, (root) => {
    const frames = Array.from(root.querySelectorAll<HTMLElement>('[data-gallery-frame]'));
    const burstMark = burstRef.current;
    const stampMark = cameraStampRef.current;
    const wireframeMark = wireframeRef.current;
    const markTargets = [burstMark, stampMark, wireframeMark].filter(
      (el): el is HTMLElement => el !== null,
    );
    const hitHandle = prepareHeadingHit(headingHitRef.current, -1);

    return {
      prepare: () => {
        gsap.set(frames, { opacity: 0, scale: 0.94, willChange: 'transform, opacity' });
        if (burstMark) gsap.set(burstMark, { opacity: 0, x: -44 });
        if (stampMark) gsap.set(stampMark, { opacity: 0, scale: 1.5 });
        if (wireframeMark) gsap.set(wireframeMark, { opacity: 1, scaleX: 0, transformOrigin: 'left' });
      },
      play: (tl) => {
        hitHandle?.play(tl, 0);
        if (burstMark) pop(burstMark, 'slideLeft', { timeline: tl, position: 0.16 });
        if (wireframeMark) pop(wireframeMark, 'wipe', { timeline: tl, position: 0.22 });
        if (stampMark) pop(stampMark, 'stamp', { timeline: tl, position: 0.3, duration: 0.14 });

        frames.forEach((frame, idx) => {
          const startAt = 0.16 + idx * 0.09;
          tl.set(frame, { opacity: 1, scale: 0.94 }, startAt);
          tl.set(frame, { scale: 0.97 }, startAt + 0.045);
          tl.set(frame, { scale: 1 }, startAt + 0.09);
        });
        tl.eventCallback('onComplete', () => {
          gsap.set([...frames, ...markTargets], { clearProps: 'willChange' });
        });
      },
      finishInstant: () => {
        hitHandle?.finish();
        gsap.set([...frames, ...markTargets], {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          scaleX: 1,
          clearProps: 'willChange',
        });
      },
      revert: () => {},
      isHidden: () =>
        frames.some((f) => parseFloat(getComputedStyle(f).opacity || '1') < 0.99),
    };
  });

  return (
    <section
      id="gallery"
      ref={sectionRef}
      aria-labelledby="gallery-heading"
      className="relative overflow-clip bg-ink px-4 pb-20 pt-16 text-paper sm:px-8 lg:px-12 lg:pb-28 lg:pt-24"
    >
      <div
        ref={halftoneRef}
        aria-hidden="true"
        className="halftone pointer-events-none absolute top-0 right-0 z-0 h-[220px] w-[260px] opacity-15 sm:h-[260px] sm:w-[360px]"
        style={{ '--halftone-color': '#FF2E88', '--halftone-size': '14px' } as React.CSSProperties}
      />

      <div className="relative z-10 mx-auto max-w-[1344px]">
        <div className="relative mb-10 grid grid-cols-12 items-end gap-6 lg:mb-12">
          <div className="col-span-12 lg:col-span-8">
            <HeadingHit
              driftRef={headingDriftRef}
              hitRef={headingHitRef}
              blockClassName="bg-pink"
              lineClassName="bg-cyan"
            >
              <h2
                id="gallery-heading"
                className="hud-display text-left text-[clamp(4.2rem,15.5vw,12.5rem)] text-ink"
              >
                <span data-gallery-heading-line="" className="block">
                  SLOW
                </span>
                <span data-gallery-heading-line="" className="block">
                  FRAMES
                </span>
              </h2>
            </HeadingHit>
          </div>

          <div className="col-span-12 flex items-end justify-end gap-6 lg:col-span-4 lg:flex-col lg:items-end lg:justify-between lg:self-stretch">
            <div className="flex items-center gap-6">
              <span
                ref={crosshairTopRef}
                aria-hidden="true"
                data-gallery-mark="crosshair-top"
                className="pointer-events-none inline-flex text-pink"
              >
                <Crosshair size={22} />
              </span>
              <span
                ref={burstRef}
                aria-hidden="true"
                data-gallery-mark="burst"
                className="pointer-events-none inline-flex text-paper"
              >
                <Burst size={28} />
              </span>
              {cameraStampText && (
                <div
                  ref={cameraStampRef}
                  data-gallery-mark="camera-stamp"
                  aria-hidden="true"
                  className="pointer-events-none text-cyan"
                >
                  <div className="rotate-[-7deg]">
                    <Stamp text={`${cameraStampText} • ${cameraStampText} • `} size={92} />
                  </div>
                </div>
              )}
            </div>

            <div ref={wireframeRef} className="pointer-events-none hidden lg:block">
              <WireframeFloor className="text-pink" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 items-stretch gap-7 lg:grid-cols-12">
          {slots.map((slot, index) => (
            <GalleryCard
              key={slot.photo.id}
              photo={slot.photo}
              index={index}
              className={slot.className}
              frameClassName={slot.frameClassName}
              stretchDesktop={slot.stretchDesktop}
              blockRef={(el) => {
                blockRefs.current[index] = el;
              }}
              photoWrapRef={(el) => {
                photoWrapRefs.current[index] = el;
              }}
              onOpen={handleOpen}
            />
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <a
            href="#library"
            data-gallery-library-link=""
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              window.location.hash = '#library';
            }}
            className="inline-flex min-h-[44px] items-center gap-3 border-[3px] border-paper bg-pink px-5 py-2.5 font-display text-[22px] font-black uppercase leading-none tracking-[0.01em] text-ink hover:border-cyan hover:bg-paper hover:text-ink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-3"
          >
            <span>open photo library</span>
            <span className="font-mono text-[13px] font-bold tabular-nums">
              ({pixelPhotos.length})
            </span>
          </a>

          <span
            ref={crosshairBottomRef}
            aria-hidden="true"
            data-gallery-mark="crosshair-bottom"
            className="pointer-events-none hidden text-paper lg:inline-flex"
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
