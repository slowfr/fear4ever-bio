import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { SPOTIFY_PLAYLIST_URL } from '../../config';
import {
  burstLettersFromX,
  prefersReducedMotionNow,
  scrollToHash,
  useReducedMotion,
} from '../../lib/motion';
import { createSectionParallax } from '../../lib/scroll';
import { type Identity } from './constants';
import { HeroName } from './HeroName';
import { HeroPhotoBlock } from './HeroPhotoBlock';
import { runIdentityToggleHit } from './toggleBurst';
import { useHeroEntrance } from './useHeroEntrance';
import { useHeroFit } from './useHeroFit';
import { useNameHover } from './useNameHover';

export function Hero() {
  const [identity, setIdentity] = useState<Identity>('vix2powered');
  const [heroVisible, setHeroVisible] = useState(true);

  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const leftColRef = useRef<HTMLDivElement>(null);
  const lowerRef = useRef<HTMLDivElement>(null);

  const probe1Ref = useRef<HTMLSpanElement>(null);
  const probe2Ref = useRef<HTMLSpanElement>(null);
  const nameBlockRef = useRef<HTMLSpanElement>(null);
  const nameStackRef = useRef<HTMLSpanElement>(null);
  const speedLinesLayerRef = useRef<HTMLSpanElement>(null);

  const line1ScrollRef = useRef<HTMLSpanElement>(null);
  const line2ScrollRef = useRef<HTMLSpanElement>(null);
  const line1ParallaxRef = useRef<HTMLSpanElement>(null);
  const line2ParallaxRef = useRef<HTMLSpanElement>(null);
  const line1Ref = useRef<HTMLSpanElement>(null);
  const line2Ref = useRef<HTMLSpanElement>(null);
  const vixSlamRef = useRef<HTMLSpanElement>(null);
  const poweredSlamRef = useRef<HTMLSpanElement>(null);
  const twoPopRef = useRef<HTMLSpanElement>(null);
  const twoJumpRef = useRef<HTMLSpanElement>(null);
  const twoNoteRef = useRef<HTMLDivElement>(null);
  const twoArrowPathRef = useRef<SVGPathElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const stripParallaxRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const bioRef = useRef<HTMLParagraphElement>(null);
  const photosBtnRef = useRef<HTMLAnchorElement>(null);
  const playlistBtnRef = useRef<HTMLAnchorElement>(null);

  const colorFieldRef = useRef<HTMLDivElement>(null);
  const pinkOffsetRef = useRef<HTMLDivElement>(null);
  const photoRevealRef = useRef<HTMLDivElement>(null);
  const photoParallaxRef = useRef<HTMLDivElement>(null);
  const stampEntranceRef = useRef<HTMLDivElement>(null);
  const starRef = useRef<HTMLDivElement>(null);
  const presenceWrapRef = useRef<HTMLDivElement>(null);

  const entranceTlRef = useRef<gsap.core.Timeline | null>(null);
  const toggleTlRef = useRef<gsap.core.Timeline | null>(null);
  const isTogglingRef = useRef(false);
  const pendingToggleEnterRef = useRef(false);
  const pendingClickXRef = useRef(0);

  const reduced = useReducedMotion();

  useHeroFit({
    sectionRef,
    leftColRef,
    lowerRef,
    stripRef,
    probe1Ref,
    probe2Ref,
    line1Ref,
    line2Ref,
    nameBlockRef,
    nameStackRef,
    twoNoteRef,
  });

  const {
    twoBright,
    setTwoBright,
    isHoveringNameRef,
    getActiveLetters,
    scheduleNameHover,
    resetNameHover,
    triggerTwoSpring,
  } = useNameHover({
    identity,
    heroVisible,
    reduced,
    isTogglingRef,
    nameBlockRef,
    letterRefs,
    twoJumpRef,
    line1ParallaxRef,
    line2ParallaxRef,
    stripParallaxRef,
    photoParallaxRef,
  });

  useHeroEntrance({
    vixSlamRef,
    twoNoteRef,
    twoArrowPathRef,
    twoPopRef,
    poweredSlamRef,
    line2Ref,
    colorFieldRef,
    photoRevealRef,
    stripRef,
    bioRef,
    photosBtnRef,
    playlistBtnRef,
    stampEntranceRef,
    presenceWrapRef,
    entranceTlRef,
  });

  // Track visibility to pause polling, hover, and idle stamp motion off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setHeroVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Single ScrollTrigger for Hero depth layers, opposite name drift, and subtle fade
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const content = contentRef.current;
    const l1Scroll = line1ScrollRef.current;
    const l2Scroll = line2ScrollRef.current;
    if (!section || !content || !l1Scroll || !l2Scroll) return;

    if (reduced || prefersReducedMotionNow()) {
      gsap.set([l1Scroll, l2Scroll], { xPercent: 0 });
      gsap.set(content, { opacity: 1 });
      return;
    }

    return createSectionParallax(
      section,
      [
        { el: pinkOffsetRef.current, speed: -0.35, name: 'hero-pink-offset' },
        { el: starRef.current, speed: 0.65, name: 'hero-star' },
        { el: stampEntranceRef.current, speed: -0.45, name: 'hero-stamp' },
        { el: photoRevealRef.current, speed: 0.25, name: 'hero-photo' },
      ],
      {
        start: 'top top',
        end: 'bottom top',
        scrub: 0.4,
        origin: 'zero',
        extend: (tl) => {
          tl.to(l1Scroll, { xPercent: -6, ease: 'none' }, 0)
            .to(l2Scroll, { xPercent: 6, ease: 'none' }, 0)
            .to(content, { opacity: 0.45, ease: 'none' }, 0);
        },
      },
    );
  }, [reduced]);

  // Incoming letter burst on identity swap (no wipe bar)
  useLayoutEffect(() => {
    if (!pendingToggleEnterRef.current) return;
    pendingToggleEnterRef.current = false;

    const newLetters = getActiveLetters();
    const keepHoverWillChange = isHoveringNameRef.current;
    const enterTl = gsap.timeline({
      onComplete: () => {
        isTogglingRef.current = false;
        for (const el of newLetters) {
          el.style.willChange = keepHoverWillChange ? 'transform' : '';
        }
      },
    });
    enterTl.add(
      burstLettersFromX(newLetters, pendingClickXRef.current, {
        preserveWillChange: keepHoverWillChange,
      }),
      0,
    );
    toggleTlRef.current = enterTl;
  }, [identity, getActiveLetters, isHoveringNameRef]);

  const handleToggleIdentity = (event: React.MouseEvent<HTMLButtonElement>) => {
    const next: Identity = identity === 'vix2powered' ? 'slowframes' : 'vix2powered';
    if (entranceTlRef.current && entranceTlRef.current.progress() < 1) {
      entranceTlRef.current.progress(1);
    }
    if (isTogglingRef.current) return;
    if (reduced || prefersReducedMotionNow()) {
      setIdentity(next);
      return;
    }

    const nameBlock = nameBlockRef.current;
    const currentLetters = getActiveLetters();
    if (!nameBlock || currentLetters.length === 0) {
      setIdentity(next);
      return;
    }

    isTogglingRef.current = true;
    toggleTlRef.current?.kill();
    const blockRect = nameBlock.getBoundingClientRect();
    pendingClickXRef.current =
      event.clientX > 0 || event.clientY > 0
        ? event.clientX
        : blockRect.left + blockRect.width / 2;

    toggleTlRef.current = runIdentityToggleHit(
      nameBlock,
      speedLinesLayerRef.current,
      currentLetters,
      () => {
        pendingToggleEnterRef.current = true;
        setIdentity(next);
      },
    );
  };

  const handlePhotosClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.history.replaceState(null, '', '#gallery');
    scrollToHash('#gallery');
  };

  const pauseIdle = !heroVisible || reduced;

  return (
    <section
      id="hero"
      ref={sectionRef}
      aria-label="Introduction"
      className={`relative min-h-[calc(100svh-3rem)] lg:h-[calc(100svh-3rem)] w-full overflow-clip bg-ink flex flex-col justify-center py-5 sm:py-6 lg:py-6 ${
        pauseIdle ? 'hero-paused' : ''
      }`}
    >
      <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 z-[1]" />

      <div
        ref={contentRef}
        className="relative z-10 mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 items-center gap-7 px-5 sm:px-8 lg:h-full lg:grid-cols-12 lg:gap-8 lg:px-10"
      >
        {/* Left ~60%: name, tagline strip, bio, and buttons aligned to one left edge */}
        <div
          ref={leftColRef}
          className="flex min-w-0 flex-col justify-center lg:col-span-7 lg:h-full lg:py-2"
        >
          <HeroName
            identity={identity}
            twoBright={twoBright}
            probe1Ref={probe1Ref}
            probe2Ref={probe2Ref}
            nameBlockRef={nameBlockRef}
            nameStackRef={nameStackRef}
            speedLinesLayerRef={speedLinesLayerRef}
            line1ScrollRef={line1ScrollRef}
            line2ScrollRef={line2ScrollRef}
            line1ParallaxRef={line1ParallaxRef}
            line2ParallaxRef={line2ParallaxRef}
            line1Ref={line1Ref}
            line2Ref={line2Ref}
            vixSlamRef={vixSlamRef}
            poweredSlamRef={poweredSlamRef}
            twoPopRef={twoPopRef}
            twoJumpRef={twoJumpRef}
            twoNoteRef={twoNoteRef}
            twoArrowPathRef={twoArrowPathRef}
            letterRefs={letterRefs}
            onToggle={handleToggleIdentity}
            onPointerEnter={(e) => {
              const isFine =
                typeof window !== 'undefined' &&
                window.matchMedia('(hover: hover) and (pointer: fine)').matches;
              if (!isFine || !heroVisible || reduced || prefersReducedMotionNow() || isTogglingRef.current) {
                return;
              }
              triggerTwoSpring();
              scheduleNameHover(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => scheduleNameHover(e.clientX, e.clientY)}
            onPointerLeave={() => resetNameHover()}
            onFocus={() => {
              if (heroVisible && !isTogglingRef.current) triggerTwoSpring();
            }}
            onBlur={() => setTwoBright(false)}
          />

          <div ref={stripParallaxRef} className="mt-5 sm:mt-6 max-w-fit">
            <div className="overflow-hidden max-w-fit">
              <div ref={stripRef} className="bg-pink px-4 py-2 text-ink sm:px-6 sm:py-2.5">
                <p className="font-mono text-[11px] sm:text-xs md:text-sm font-bold uppercase tracking-[0.1em] text-ink whitespace-nowrap">
                  CODING / GAMING / MUSIC / PHOTOGRAPHY
                </p>
              </div>
            </div>
          </div>

          <div ref={lowerRef} className="mt-5 sm:mt-6 max-w-[44ch]">
            <p
              ref={bioRef}
              className="font-sans text-base sm:text-[1.0625rem] font-medium leading-[1.52] text-paper-dim"
            >
              <strong className="font-semibold text-paper">I build PCs</strong>
              {', always messing around with AI to make cool stuff, and barely ever leave the house. Mostly online, playing games, or stepping out only when something looks worth taking a photo of.'}
            </p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <a
                ref={photosBtnRef}
                href="#gallery"
                onClick={handlePhotosClick}
                className="slab-action w-full sm:w-auto"
              >
                <span className="slab-action-face slab-action-primary flex w-full sm:w-auto items-center justify-center bg-pink px-8 py-3 hud-display text-xl sm:text-2xl leading-none tracking-[0.02em] text-ink whitespace-nowrap">
                  <span className="slab-action-label">PHOTOS</span>
                </span>
              </a>

              <a
                ref={playlistBtnRef}
                href={SPOTIFY_PLAYLIST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="slab-action w-full sm:w-auto"
              >
                <span className="slab-action-face slab-outline-border flex w-full sm:w-auto">
                  <span className="slab-outline-inner flex w-full sm:w-auto items-center justify-center px-8 py-2.5 hud-display text-xl sm:text-2xl leading-none tracking-[0.02em] whitespace-nowrap">
                    <span className="slab-action-label">SPOTIFY PLAYLIST</span>
                  </span>
                </span>
              </a>
            </div>
          </div>
        </div>

        {/* Right ~40%: purple field, 4:5 duotone photo over pink 16px block, stamp, star, PresenceCard */}
        <div className="lg:col-span-5 lg:h-full">
          <HeroPhotoBlock
            heroVisible={heroVisible}
            colorFieldRef={colorFieldRef}
            pinkOffsetRef={pinkOffsetRef}
            photoRevealRef={photoRevealRef}
            photoParallaxRef={photoParallaxRef}
            stampEntranceRef={stampEntranceRef}
            starRef={starRef}
            presenceWrapRef={presenceWrapRef}
          />
        </div>
      </div>
    </section>
  );
}
