import { type RefObject } from 'react';
import { pixelPhotos } from 'virtual:pixel-gallery';
import { HERO_PHOTO_ID } from '../../config';
import { PresenceCard } from '../../components/PresenceCard';
import { Sparkle, Stamp } from '../../components/marks';

interface HeroPhotoBlockProps {
  heroVisible: boolean;
  colorFieldRef: RefObject<HTMLDivElement | null>;
  pinkOffsetRef: RefObject<HTMLDivElement | null>;
  photoRevealRef: RefObject<HTMLDivElement | null>;
  photoParallaxRef: RefObject<HTMLDivElement | null>;
  stampEntranceRef: RefObject<HTMLDivElement | null>;
  starRef: RefObject<HTMLDivElement | null>;
  presenceWrapRef: RefObject<HTMLDivElement | null>;
}

/** Right 40% purple colour field with grain, 4:5 duotone hero photo over offset pink block, stamp, star, and PresenceCard. */
export function HeroPhotoBlock({
  heroVisible,
  colorFieldRef,
  pinkOffsetRef,
  photoRevealRef,
  photoParallaxRef,
  stampEntranceRef,
  starRef,
  presenceWrapRef,
}: HeroPhotoBlockProps) {
  const photo =
    pixelPhotos.find(
      (p) => p.id === HERO_PHOTO_ID || p.filename.startsWith(HERO_PHOTO_ID),
    ) ?? pixelPhotos[0];

  return (
    <div className="relative flex w-full flex-col justify-center lg:h-full">
      <div
        ref={colorFieldRef}
        className="relative flex w-full flex-col items-center justify-center bg-purple px-7 py-10 sm:px-8 sm:py-8 lg:h-full lg:px-7 lg:py-6"
      >
        <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 z-0 opacity-[0.09]" />

        {/* Mark 2 of 3: chunky star */}
        <div
          ref={starRef}
          data-hero-mark="star"
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 text-cyan"
        >
          <Sparkle size={36} className="sm:h-[40px] sm:w-[40px]" />
        </div>

        {/* Mark 3 of 3: circular stamp on photo block corner */}
        <div
          ref={stampEntranceRef}
          data-hero-mark="stamp"
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-1.5 sm:top-3 sm:right-3 z-30 origin-top-right scale-75 sm:scale-100 text-ink"
        >
          <div className="mark-stamp-bob">
            <Stamp text="VIX2POWERED * SLOWFRAMES *" size={88} />
          </div>
        </div>

        {/* 4:5 duotone photo with flat pink block offset 16px behind it */}
        <div
          ref={photoParallaxRef}
          className="relative z-10 flex w-full max-w-[340px] flex-col items-center lg:max-w-[360px]"
        >
          <div className="relative w-full pb-4 pr-4">
            <div
              ref={pinkOffsetRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-4 left-4 right-0 bottom-0 bg-pink"
            />
            <div
              ref={photoRevealRef}
              className="relative aspect-[4/5] w-full max-h-[calc(100svh-13.5rem)] overflow-hidden border-[3px] border-ink bg-ink"
            >
              {photo ? (
                <picture className="block h-full w-full">
                  <source type="image/webp" srcSet={photo.duo.webp} />
                  <img
                    src={photo.duo.jpeg}
                    width={photo.duo.width}
                    height={photo.duo.height}
                    loading="eager"
                    decoding="async"
                    alt="Featured slowframes duotone photograph"
                    data-hero-photo={photo.id}
                    className="block h-full w-full object-cover"
                  />
                </picture>
              ) : null}
            </div>
          </div>

          {/* PresenceCard overlaps bottom edge of the photo block */}
          <div
            ref={presenceWrapRef}
            className="relative z-20 -mt-12 w-full sm:-mt-14 sm:w-[340px] lg:-ml-12 lg:self-start"
          >
            <PresenceCard heroVisible={heroVisible} />
          </div>
        </div>
      </div>
    </div>
  );
}
