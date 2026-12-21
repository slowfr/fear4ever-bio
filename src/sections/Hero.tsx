import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { SPOTIFY_PLAYLIST_URL } from '../config';
import { PresenceCard } from '../components/PresenceCard';
import {
  Annotation,
  Burst,
  Crosshair,
  RegistrationMark,
  Stamp,
} from '../components/marks';
import {
  burstLettersFromX,
  computeLetterHoverOffset,
  impactFlash,
  MOTION_CONFIG,
  prefersReducedMotionNow,
  scrollToHash,
  useReducedMotion,
} from '../lib/motion';

type Identity = 'vix2powered' | 'slowframes';

const IDENTITY_LINES: Record<Identity, { line1: string[]; line2: string[] }> = {
  vix2powered: {
    line1: ['V', 'I', 'X', '2'],
    line2: ['P', 'O', 'W', 'E', 'R', 'E', 'D'],
  },
  slowframes: {
    line1: ['S', 'L', 'O', 'W'],
    line2: ['F', 'R', 'A', 'M', 'E', 'S'],
  },
};

const LINE_1_RATIO = 0.69;
const LINE_2_RATIO = 0.91;
const MAX_LINE_PX = 285;

interface CachedLetter {
  el: HTMLSpanElement;
  cx: number;
  cy: number;
  fontSize: number;
  qScaleY: gsap.QuickToFunc;
  qScaleX: gsap.QuickToFunc;
  qY: gsap.QuickToFunc;
}

export function Hero() {
  const [identity, setIdentity] = useState<Identity>('vix2powered');
  const [heroVisible, setHeroVisible] = useState(true);
  const [twoBright, setTwoBright] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const probe1Ref = useRef<HTMLSpanElement>(null);
  const probe2Ref = useRef<HTMLSpanElement>(null);
  const nameBlockRef = useRef<HTMLSpanElement>(null);
  const nameStackRef = useRef<HTMLSpanElement>(null);
  const speedLinesLayerRef = useRef<HTMLSpanElement>(null);
  const wipeBarRef = useRef<HTMLSpanElement>(null);

  const line1ScrollRef = useRef<HTMLSpanElement>(null);
  const line2ScrollRef = useRef<HTMLSpanElement>(null);
  const line1ParallaxRef = useRef<HTMLSpanElement>(null);
  const line2ParallaxRef = useRef<HTMLSpanElement>(null);
  const line1Ref = useRef<HTMLSpanElement>(null);
  const line2Ref = useRef<HTMLSpanElement>(null);
  const vixSlamRef = useRef<HTMLSpanElement>(null);
  const twoParallaxRef = useRef<HTMLSpanElement>(null);
  const twoPopRef = useRef<HTMLSpanElement>(null);
  const twoJumpRef = useRef<HTMLSpanElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const twoNoteRef = useRef<HTMLDivElement>(null);
  const twoArrowPathRef = useRef<SVGPathElement>(null);
  const markCrosshairTrRef = useRef<HTMLDivElement>(null);
  const markCoordRef = useRef<HTMLDivElement>(null);
  const markRegRef = useRef<HTMLDivElement>(null);
  const markBurstRef = useRef<HTMLDivElement>(null);
  const stampEntranceRef = useRef<HTMLDivElement>(null);

  const stripParallaxRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const bioRef = useRef<HTMLParagraphElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const photosBtnRef = useRef<HTMLAnchorElement>(null);
  const playlistBtnRef = useRef<HTMLAnchorElement>(null);
  const presenceWrapRef = useRef<HTMLDivElement>(null);
  const presenceParallaxRef = useRef<HTMLDivElement>(null);

  const entranceTlRef = useRef<gsap.core.Timeline | null>(null);
  const toggleTlRef = useRef<gsap.core.Timeline | null>(null);
  const twoJumpTlRef = useRef<gsap.core.Timeline | null>(null);
  const isTogglingRef = useRef(false);
  const pendingToggleEnterRef = useRef(false);
  const pendingClickXRef = useRef(0);
  const lastWidthRef = useRef<number>(typeof window !== 'undefined' ? window.innerWidth : 0);

  const cachedLettersRef = useRef<CachedLetter[]>([]);
  const hoverRadiusRef = useRef(120);
  const isHoveringNameRef = useRef(false);
  const lastScrollAtRef = useRef(-Infinity);

  const reduced = useReducedMotion();

  const getActiveLetters = useCallback((): HTMLSpanElement[] => {
    const count =
      IDENTITY_LINES[identity].line1.length + IDENTITY_LINES[identity].line2.length;
    return letterRefs.current
      .slice(0, count)
      .filter((el): el is HTMLSpanElement => el !== null && document.contains(el));
  }, [identity]);

  const measureLetters = useCallback(() => {
    const active = getActiveLetters();
    if (active.length === 0) {
      cachedLettersRef.current = [];
      return;
    }

    const rects = active.map((el) => el.getBoundingClientRect());
    const avgWidth =
      rects.reduce((sum, rect) => sum + rect.width, 0) / Math.max(1, rects.length);
    hoverRadiusRef.current = avgWidth * MOTION_CONFIG.nameHover.radiusFactor;

    const qtCfg = {
      duration: MOTION_CONFIG.nameHover.duration,
      ease: MOTION_CONFIG.nameHover.ease,
    };

    cachedLettersRef.current = active.map((el, index) => {
      const rect = rects[index];
      const fontSize = parseFloat(getComputedStyle(el).fontSize) || 100;
      return {
        el,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        fontSize,
        qScaleY: gsap.quickTo(el, 'scaleY', qtCfg),
        qScaleX: gsap.quickTo(el, 'scaleX', qtCfg),
        qY: gsap.quickTo(el, 'y', qtCfg),
      };
    });
  }, [getActiveLetters]);

  // Fit both identities to VIX2/POWERED font sizes, lock block height, and anchor "2 = too"
  const fitHeroLines = useCallback(() => {
    const content = contentRef.current;
    const probe1 = probe1Ref.current;
    const probe2 = probe2Ref.current;
    const line1 = line1Ref.current;
    const line2 = line2Ref.current;
    const nameBlock = nameBlockRef.current;
    const nameStack = nameStackRef.current;
    const twoNote = twoNoteRef.current;

    if (!content || !probe1 || !probe2 || !line1 || !line2 || !nameBlock || !nameStack) {
      return;
    }

    const styles = getComputedStyle(content);
    const padL = parseFloat(styles.paddingLeft) || 0;
    const padR = parseFloat(styles.paddingRight) || 0;
    const availW = content.clientWidth - padL - padR;
    if (availW <= 0) {
      return;
    }

    const computeSize = (probe: HTMLElement, ratio: number): number | null => {
      const probeWidth = probe.offsetWidth;
      if (probeWidth <= 0) {
        return null;
      }
      const targetWidth = availW * ratio;
      return Math.min(MAX_LINE_PX, Math.max(44, (targetWidth / probeWidth) * 100));
    };

    const px1 = computeSize(probe1, LINE_1_RATIO);
    const px2 = computeSize(probe2, LINE_2_RATIO);
    if (px1 !== null) {
      line1.style.fontSize = `${px1.toFixed(1)}px`;
    }
    if (px2 !== null) {
      line2.style.fontSize = `${px2.toFixed(1)}px`;
    }

    nameBlock.style.height = 'auto';
    const lockedHeight = nameStack.offsetHeight;
    if (lockedHeight > 0) {
      nameBlock.style.height = `${lockedHeight}px`;
    }

    if (twoNote && px1 !== null && probe1.offsetWidth > 0) {
      const line1NaturalW = (probe1.offsetWidth / 100) * px1;
      const desiredLeft = padL + line1NaturalW + (availW < 500 ? 10 : 16);
      const maxLeft = Math.max(desiredLeft, content.clientWidth - padR - twoNote.offsetWidth);
      twoNote.style.left = `${Math.round(Math.min(desiredLeft, maxLeft))}px`;
    }
  }, []);

  // Re-fit after fonts load and on horizontal viewport width change only (debounced)
  useEffect(() => {
    let active = true;
    let resizeTimer: number | null = null;

    const runFit = () => {
      if (active) {
        fitHeroLines();
      }
    };

    runFit();
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(runFit);
    }

    const onResize = () => {
      const nextWidth = window.innerWidth;
      if (nextWidth === lastWidthRef.current) {
        return;
      }
      lastWidthRef.current = nextWidth;
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
      resizeTimer = window.setTimeout(() => {
        if (!active) {
          return;
        }
        fitHeroLines();
        measureLetters();
      }, 140);
    };

    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      active = false;
      window.removeEventListener('resize', onResize);
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
    };
  }, [fitHeroLines, measureLetters]);

  // Track whether Hero is on screen to pause polling, parallax, and idle keyframes
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setHeroVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Track scroll timestamps so pointer hover/displacement pauses while scrolling
  useEffect(() => {
    const isFine =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (!heroVisible || reduced || prefersReducedMotionNow() || !isFine) {
      return;
    }

    const onScroll = () => {
      lastScrollAtRef.current = performance.now();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, [heroVisible, reduced]);

  const resetNameHover = useCallback(() => {
    isHoveringNameRef.current = false;
    setTwoBright(false);
    for (const item of cachedLettersRef.current) {
      item.qScaleY(1);
      item.qScaleX(1);
      item.qY(0);
      item.el.style.willChange = '';
    }
    for (const el of letterRefs.current) {
      if (el) {
        el.style.willChange = '';
      }
    }
  }, []);

  useEffect(() => {
    if (!heroVisible || reduced) {
      resetNameHover();
    }
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') {
        resetNameHover();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [heroVisible, reduced, resetNameHover]);

  // Beat 1-4 entrance choreography (single GSAP timeline with labels, ~1.6s total)
  useLayoutEffect(() => {
    const vixSlam = vixSlamRef.current;
    const twoPop = twoPopRef.current;
    const twoNote = twoNoteRef.current;
    const twoArrowPath = twoArrowPathRef.current;
    const line2 = line2Ref.current;
    const strip = stripRef.current;
    const bio = bioRef.current;
    const photosBtn = photosBtnRef.current;
    const playlistBtn = playlistBtnRef.current;
    const presence = presenceWrapRef.current;
    const stampEl = stampEntranceRef.current;
    const stampMarks = [
      markCrosshairTrRef.current,
      markCoordRef.current,
      markRegRef.current,
      markBurstRef.current,
    ].filter((el): el is HTMLDivElement => el !== null);

    if (
      !vixSlam ||
      !twoPop ||
      !line2 ||
      !strip ||
      !bio ||
      !photosBtn ||
      !playlistBtn ||
      !presence
    ) {
      return;
    }

    const mediumEls = [bio, photosBtn, playlistBtn];
    const allResetEls = [
      vixSlam,
      twoPop,
      line2,
      strip,
      ...mediumEls,
      ...stampMarks,
      presence,
      ...(twoNote ? [twoNote] : []),
      ...(stampEl ? [stampEl] : []),
    ];

    if (prefersReducedMotionNow()) {
      gsap.set(allResetEls, {
        opacity: 1,
        x: 0,
        y: 0,
        xPercent: 0,
        scale: 1,
        rotation: 0,
        clearProps: 'willChange',
      });
      if (twoArrowPath) {
        gsap.set(twoArrowPath, { strokeDashoffset: 0 });
      }
      return;
    }

    const vwOffset = Math.round(window.innerWidth * 0.08);

    gsap.set(vixSlam, {
      opacity: 0,
      x: -vwOffset,
      scale: 1.12,
      willChange: 'transform, opacity',
    });
    gsap.set(twoPop, {
      opacity: 0,
      scale: 1.6,
      willChange: 'transform, opacity',
    });
    if (twoNote) {
      gsap.set(twoNote, { opacity: 0, x: -10, willChange: 'transform, opacity' });
    }
    let arrowLength = 60;
    if (twoArrowPath) {
      arrowLength = twoArrowPath.getTotalLength() || 60;
      gsap.set(twoArrowPath, {
        strokeDasharray: arrowLength,
        strokeDashoffset: arrowLength,
      });
    }
    gsap.set(line2, {
      opacity: 0,
      x: vwOffset,
      willChange: 'transform, opacity',
    });
    gsap.set(strip, {
      opacity: 1,
      xPercent: -104,
      willChange: 'transform',
    });
    gsap.set(mediumEls, {
      opacity: 0,
      x: -20,
      willChange: 'transform, opacity',
    });
    gsap.set(stampMarks, {
      opacity: 0,
      scale: 1.4,
      willChange: 'transform, opacity',
    });
    if (stampEl) {
      gsap.set(stampEl, {
        opacity: 0,
        scale: 1.45,
        rotation: -10, // + inner -12deg = -22deg start -> lands at -12deg
        willChange: 'transform, opacity',
      });
    }
    gsap.set(presence, {
      opacity: 0,
      y: 22,
      willChange: 'transform, opacity',
    });

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(allResetEls, { clearProps: 'willChange' });
      },
    });
    entranceTlRef.current = tl;

    // Beat 1: pink flash + VIX slams in from left (0.55s, expo.out, slight overshoot)
    tl.addLabel('beat1', 0)
      .call(() => impactFlash('hero-entrance'), [], 0)
      .to(
        vixSlam,
        {
          opacity: 1,
          x: 0,
          duration: 0.55,
          ease: 'expo.out',
        },
        0.02,
      )
      .to(
        vixSlam,
        {
          scale: 0.985,
          duration: 0.44,
          ease: 'expo.out',
        },
        0.02,
      )
      .to(
        vixSlam,
        {
          scale: 1,
          duration: 0.11,
          ease: 'power2.out',
        },
        0.46,
      );

    // Beat 2 (~110ms pause after VIX settles): pink 2 pops alone (1.6->1, back.out(2.2), 0.35s)
    // Landing at 0.83s triggers arrow stroke-dashoffset draw (0.3s) and "2 = too" note
    tl.addLabel('beat2', 0.48)
      .to(
        twoPop,
        {
          opacity: 1,
          scale: 1,
          duration: 0.35,
          ease: 'back.out(2.2)',
        },
        'beat2',
      );
    if (twoArrowPath) {
      tl.to(
        twoArrowPath,
        {
          strokeDashoffset: 0,
          duration: 0.3,
          ease: 'power2.out',
        },
        0.83,
      );
    }
    if (twoNote) {
      tl.to(
        twoNote,
        {
          opacity: 1,
          x: 0,
          duration: 0.24,
          ease: 'power2.out',
        },
        0.83,
      );
    }

    // Beat 3 (~90ms pause after 2 lands at 0.83s): POWERED slides from right (0.6s, expo.out) + strip wipe
    tl.addLabel('beat3', 0.92)
      .to(
        line2,
        {
          opacity: 1,
          x: 0,
          duration: 0.6,
          ease: 'expo.out',
        },
        'beat3',
      )
      .to(
        strip,
        {
          xPercent: 0,
          duration: 0.42,
          ease: 'expo.out',
        },
        0.98,
      );

    // Beat 4 (triggered as POWERED lands): bio/buttons stagger, marks stamp, Stamp thumps, presence card
    tl.addLabel('beat4', 1.24)
      .to(
        mediumEls,
        {
          opacity: 1,
          x: 0,
          duration: 0.34,
          stagger: 0.06,
          ease: 'power4.out',
        },
        'beat4',
      )
      .to(
        stampMarks,
        {
          opacity: 1,
          scale: 1,
          duration: 0.12,
          stagger: 0.06,
          ease: 'power2.out',
        },
        1.26,
      );
    if (stampEl) {
      tl.to(
        stampEl,
        {
          opacity: 1,
          scale: 1,
          rotation: 0,
          duration: 0.22,
          ease: 'back.out(1.7)',
        },
        1.42,
      );
    }
    tl.to(
      presence,
      {
        opacity: 1,
        y: 0,
        duration: 0.3,
        ease: 'back.out(1.4)',
      },
      1.36,
    );

    const skipEntrance = () => {
      if (entranceTlRef.current && entranceTlRef.current.progress() < 1) {
        entranceTlRef.current.progress(1);
      }
      window.removeEventListener('scroll', skipEntrance);
      window.removeEventListener('pointerdown', skipEntrance);
      window.removeEventListener('keydown', skipEntrance);
    };

    window.addEventListener('scroll', skipEntrance, { passive: true, once: true });
    window.addEventListener('pointerdown', skipEntrance, { passive: true, once: true });
    window.addEventListener('keydown', skipEntrance, { passive: true, once: true });

    return () => {
      window.removeEventListener('scroll', skipEntrance);
      window.removeEventListener('pointerdown', skipEntrance);
      window.removeEventListener('keydown', skipEntrance);
      tl.kill();
      entranceTlRef.current = null;
    };
  }, []);

  // Single ScrollTrigger (scrub 0.4, no pin) on separate scroll wrappers + hero content fade
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const content = contentRef.current;
    const l1Scroll = line1ScrollRef.current;
    const l2Scroll = line2ScrollRef.current;

    if (!section || !content || !l1Scroll || !l2Scroll) {
      return;
    }

    if (reduced || prefersReducedMotionNow()) {
      gsap.set([l1Scroll, l2Scroll], { xPercent: 0 });
      gsap.set(content, { opacity: 1 });
      return;
    }

    const scrollTl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.4,
        pin: false,
      },
    });

    scrollTl
      .to(l1Scroll, { xPercent: -8, ease: 'none' }, 0)
      .to(l2Scroll, { xPercent: 8, ease: 'none' }, 0)
      .to(content, { opacity: 0.4, ease: 'none' }, 0);

    return () => {
      scrollTl.scrollTrigger?.kill();
      scrollTl.kill();
    };
  }, [reduced]);

  // Subtle horizontal pointer displacement on whole elements only (paused off-screen, while scrolling, hidden tab, or touch)
  useEffect(() => {
    const l1 = line1ParallaxRef.current;
    const l2 = line2ParallaxRef.current;
    const twoP = twoParallaxRef.current;
    const strip = stripParallaxRef.current;
    const presence = presenceParallaxRef.current;

    if (!l1 || !l2 || !strip || !presence) {
      return;
    }

    const isDesktopPointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (!heroVisible || reduced || prefersReducedMotionNow() || !isDesktopPointer) {
      gsap.set([l1, l2, strip, presence, ...(twoP ? [twoP] : [])], { x: 0, y: 0 });
      return;
    }

    const cfg = { duration: MOTION_CONFIG.parallax.duration, ease: MOTION_CONFIG.parallax.ease };
    const l1X = gsap.quickTo(l1, 'x', cfg);
    const l2X = gsap.quickTo(l2, 'x', cfg);
    const twoX = twoP ? gsap.quickTo(twoP, 'x', cfg) : null;
    const stripX = gsap.quickTo(strip, 'x', cfg);
    const presenceX = gsap.quickTo(presence, 'x', cfg);

    const resetParallax = () => {
      l1X(0);
      l2X(0);
      twoX?.(0);
      stripX(0);
      presenceX(0);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (
        document.visibilityState !== 'visible' ||
        performance.now() - lastScrollAtRef.current < MOTION_CONFIG.nameHover.scrollCooldownMs
      ) {
        return;
      }
      const vw = window.innerWidth || 1;
      const nx = Math.max(-1, Math.min(1, (event.clientX / vw - 0.5) * 2));

      l1X(nx * MOTION_CONFIG.parallax.line1);
      l2X(nx * MOTION_CONFIG.parallax.line2);
      twoX?.(nx * MOTION_CONFIG.parallax.twoExtra);
      stripX(nx * MOTION_CONFIG.parallax.strip);
      presenceX(nx * MOTION_CONFIG.parallax.presence);
    };

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') {
        resetParallax();
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', resetParallax);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', resetParallax);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [heroVisible, reduced, identity]);

  // Complete incoming letter burst synchronously after React swaps the identity underneath the wipe bar
  useLayoutEffect(() => {
    if (!pendingToggleEnterRef.current) {
      return;
    }
    pendingToggleEnterRef.current = false;

    const wipeBar = wipeBarRef.current;
    const newLetters = getActiveLetters();
    const keepHoverWillChange = isHoveringNameRef.current;

    const enterTl = gsap.timeline({
      onComplete: () => {
        if (wipeBar) {
          gsap.set(wipeBar, { scaleX: 0, xPercent: 0, clearProps: 'willChange' });
        }
        isTogglingRef.current = false;
        measureLetters();
        if (isHoveringNameRef.current) {
          for (const item of cachedLettersRef.current) {
            item.el.style.willChange = 'transform';
          }
        } else {
          for (const el of newLetters) {
            el.style.willChange = '';
          }
        }
      },
    });

    if (wipeBar) {
      enterTl.to(
        wipeBar,
        {
          xPercent: 102,
          duration: MOTION_CONFIG.nameToggle.wipeOutDuration,
          ease: 'expo.inOut',
        },
        0,
      );
    }

    enterTl.add(
      burstLettersFromX(newLetters, pendingClickXRef.current, {
        preserveWillChange: keepHoverWillChange,
      }),
      0.01,
    );

    toggleTlRef.current = enterTl;
  }, [identity, getActiveLetters, measureLetters]);

  const triggerTwoSpring = useCallback(() => {
    setTwoBright(true);
    const twoJump = twoJumpRef.current;
    if (!twoJump || reduced || prefersReducedMotionNow()) {
      return;
    }
    twoJumpTlRef.current?.kill();
    twoJumpTlRef.current = gsap
      .timeline()
      .to(twoJump, {
        y: -8,
        scale: 1.12,
        duration: 0.14,
        ease: 'power2.out',
      })
      .to(twoJump, {
        y: 0,
        scale: 1,
        duration: 0.34,
        ease: 'back.out(2.2)',
      });
  }, [reduced]);

  const handleNamePointerEnter = () => {
    const isFine =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (
      !isFine ||
      !heroVisible ||
      reduced ||
      prefersReducedMotionNow() ||
      document.visibilityState !== 'visible' ||
      isTogglingRef.current
    ) {
      return;
    }

    isHoveringNameRef.current = true;
    const active = getActiveLetters();
    for (const el of active) {
      el.style.willChange = 'transform';
    }
    measureLetters();
    triggerTwoSpring();
  };

  const handleNamePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (
      !isHoveringNameRef.current ||
      !heroVisible ||
      reduced ||
      prefersReducedMotionNow() ||
      document.visibilityState !== 'visible' ||
      isTogglingRef.current ||
      performance.now() - lastScrollAtRef.current < MOTION_CONFIG.nameHover.scrollCooldownMs
    ) {
      return;
    }

    for (const item of cachedLettersRef.current) {
      const dist = Math.hypot(event.clientX - item.cx, event.clientY - item.cy);
      const { scaleX, scaleY, y } = computeLetterHoverOffset(
        dist,
        hoverRadiusRef.current,
        item.fontSize,
      );
      item.qScaleY(scaleY);
      item.qScaleX(scaleX);
      item.qY(y);
    }
  };

  const handleNamePointerLeave = () => {
    resetNameHover();
  };

  const handleNameFocus = () => {
    if (!heroVisible || isTogglingRef.current) {
      return;
    }
    triggerTwoSpring();
  };

  const handleNameBlur = () => {
    setTwoBright(false);
  };

  const handleToggleIdentity = (event: React.MouseEvent<HTMLButtonElement>) => {
    const next: Identity = identity === 'vix2powered' ? 'slowframes' : 'vix2powered';

    if (entranceTlRef.current && entranceTlRef.current.progress() < 1) {
      entranceTlRef.current.progress(1);
    }

    if (isTogglingRef.current) {
      return;
    }

    if (reduced || prefersReducedMotionNow()) {
      setIdentity(next);
      return;
    }

    const wipeBar = wipeBarRef.current;
    const speedLayer = speedLinesLayerRef.current;
    const nameBlock = nameBlockRef.current;
    const currentLetters = getActiveLetters();

    if (!wipeBar || !nameBlock || currentLetters.length === 0) {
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

    const speedLineEls: HTMLSpanElement[] = [];
    if (speedLayer) {
      speedLayer.replaceChildren();
      const blockW = nameBlock.clientWidth || blockRect.width;
      for (let i = 0; i < 8; i += 1) {
        const lineEl = document.createElement('span');
        const widthPx = Math.round(blockW * (0.16 + Math.random() * 0.24));
        const topPct = 6 + Math.random() * 86;
        lineEl.style.position = 'absolute';
        lineEl.style.left = '0';
        lineEl.style.top = `${topPct.toFixed(1)}%`;
        lineEl.style.width = `${widthPx}px`;
        lineEl.style.height = '3px';
        lineEl.style.backgroundColor = i % 2 === 0 ? '#FF2D87' : '#FFFFFF';
        lineEl.style.pointerEvents = 'none';
        gsap.set(lineEl, { x: -widthPx, willChange: 'transform' });
        speedLayer.appendChild(lineEl);
        speedLineEls.push(lineEl);
      }
    }

    gsap.set(wipeBar, {
      transformOrigin: 'left',
      scaleX: 0,
      xPercent: 0,
      willChange: 'transform',
    });

    const hitTl = gsap.timeline();
    toggleTlRef.current = hitTl;

    hitTl.to(
      currentLetters,
      {
        scaleY: MOTION_CONFIG.nameToggle.pressScaleY,
        scaleX: MOTION_CONFIG.nameToggle.pressScaleX,
        duration: MOTION_CONFIG.nameToggle.pressDuration,
        ease: 'power2.in',
      },
      0,
    );

    if (speedLineEls.length > 0 && speedLayer) {
      const exitX = (nameBlock.clientWidth || blockRect.width) + 48;
      hitTl.to(
        speedLineEls,
        {
          x: exitX,
          duration: MOTION_CONFIG.nameToggle.speedLineDuration,
          stagger: MOTION_CONFIG.nameToggle.speedLineStagger,
          ease: 'power2.out',
          onComplete: () => {
            speedLayer.replaceChildren();
          },
        },
        0,
      );
    }

    hitTl
      .to(
        wipeBar,
        {
          scaleX: 1,
          duration: MOTION_CONFIG.nameToggle.wipeInDuration,
          ease: 'expo.inOut',
        },
        MOTION_CONFIG.nameToggle.pressDuration,
      )
      .call(
        () => {
          pendingToggleEnterRef.current = true;
          setIdentity(next);
        },
        [],
        MOTION_CONFIG.nameToggle.pressDuration + MOTION_CONFIG.nameToggle.wipeInDuration,
      );
  };

  const handlePhotosClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.history.replaceState(null, '', '#gallery');
    scrollToHash('#gallery');
  };

  const ariaLabel =
    identity === 'vix2powered'
      ? 'vix2powered, switch to slowframes'
      : 'slowframes, switch to vix2powered';

  const chars = IDENTITY_LINES[identity];
  const pauseIdle = !heroVisible || reduced;

  return (
    <section
      id="hero"
      ref={sectionRef}
      aria-label="Introduction"
      className={`relative min-h-[calc(100svh-3rem)] w-full overflow-x-clip bg-ink flex flex-col justify-between pt-5 pb-7 sm:pt-7 sm:pb-8 lg:pt-7 lg:pb-8 ${
        pauseIdle ? 'hero-paused' : ''
      }`}
    >
      {/* Top-edge thin ruler-tick strip */}
      <div
        aria-hidden="true"
        className="ruler-ticks pointer-events-none absolute top-0 inset-x-0 z-[2] h-2"
      />

      {/* Static 160px grain tile overlay inside hero only */}
      <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 z-[1]" />

      {/* Oversized outlined 2 behind content, partly cropped by right edge */}
      <span
        aria-hidden="true"
        className="hero-bg-stroke-2 pointer-events-none select-none absolute -right-4 top-2 md:-right-6 md:top-0 z-[1] text-[clamp(21rem,44vw,38rem)]"
      >
        2
      </span>

      {/* Straight purple rectangle behind lower right with variable halftone dots */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 z-0 h-[120px] w-full sm:h-[140px] md:h-[180px] md:w-[36%] lg:h-[190px] lg:w-[32%] bg-purple"
      >
        <div className="halftone absolute inset-0 opacity-65" />
      </div>

      <div
        ref={contentRef}
        className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between px-5 sm:px-8 lg:px-10"
      >
        {/* Decorative technical marks (<= 6 visible at 1440px, <= 3 at 390px, zero text overlap) */}
        <div
          ref={markCrosshairTrRef}
          data-hero-mark="crosshair-tr"
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-5 sm:top-4 sm:right-8 lg:right-10 z-[5] text-paper-dim"
        >
          <Crosshair size={20} className="mark-spin-40" />
        </div>

        <div
          ref={markRegRef}
          data-hero-mark="registration"
          aria-hidden="true"
          className="pointer-events-none absolute top-[340px] right-5 md:top-[20%] md:right-[14%] z-[5] text-paper-dim"
        >
          <RegistrationMark size={22} />
        </div>

        <div
          ref={markCoordRef}
          data-hero-mark="coordinates"
          aria-hidden="true"
          className="pointer-events-none hidden md:inline-flex items-center gap-2.5 absolute right-10 top-[44%] z-[5] text-paper-dim"
        >
          <Crosshair size={18} className="text-cyan" />
          <Annotation text="44.17N 28.64E" />
        </div>

        <div
          ref={markBurstRef}
          data-hero-mark="burst"
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute md:left-[47%] lg:left-[54%] bottom-[38px] z-[5] text-paper-dim"
        >
          <Burst size={22} className="mark-spin-60" />
        </div>

        <div
          ref={stampEntranceRef}
          data-hero-mark="stamp"
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute md:right-[39%] lg:right-[34.5%] bottom-8 z-[5] text-pink"
        >
          <div className="mark-stamp-bob">
            <Stamp text="VIX2POWERED * SLOWFRAMES *" size={96} />
          </div>
        </div>

        {/* Stacked giant clickable name (Barlow Condensed 900 upright) */}
        <div className="relative w-full pt-1">
          {/* "2 = too" annotation anchored cleanly to the right of line 1 */}
          <div
            ref={twoNoteRef}
            data-hero-mark="two-note"
            aria-hidden="true"
            className={`pointer-events-none absolute top-[22%] md:top-[24%] z-[5] transition-colors duration-200 ${
              identity !== 'vix2powered' ? 'invisible' : twoBright ? 'text-pink' : 'text-paper-dim'
            }`}
          >
            <Annotation
              text="2 = too"
              arrow
              arrowSide="left"
              arrowAngle={180}
              arrowLength={32}
              arrowPathRef={twoArrowPathRef}
              rotation={-4}
            />
          </div>

          <h1 className="relative m-0">
            {/* Hidden reference probes so both identities always use VIX2 and POWERED font sizes */}
            <span
              aria-hidden="true"
              className="pointer-events-none invisible absolute left-0 top-0 -z-10 select-none"
            >
              <span
                ref={probe1Ref}
                style={{ fontSize: '100px' }}
                className="hud-display inline-block leading-[0.86] whitespace-nowrap"
              >
                VIX2
              </span>
              <span
                ref={probe2Ref}
                style={{ fontSize: '100px' }}
                className="hud-display inline-block leading-[0.86] whitespace-nowrap"
              >
                POWERED
              </span>
            </span>

            <button
              type="button"
              onClick={handleToggleIdentity}
              onPointerEnter={handleNamePointerEnter}
              onPointerMove={handleNamePointerMove}
              onPointerLeave={handleNamePointerLeave}
              onFocus={handleNameFocus}
              onBlur={handleNameBlur}
              aria-label={ariaLabel}
              className="group block w-full text-left cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-6"
            >
              <span ref={nameBlockRef} className="relative block">
                {/* 8 speed lines behind letters, clipped strictly to the name block */}
                <span
                  ref={speedLinesLayerRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
                />

                <span ref={nameStackRef} aria-hidden="true" className="relative z-10 block">
                  <span className="block transition-transform duration-200 ease-out group-hover:-translate-y-[2px] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
                    <span ref={line1ScrollRef} className="block">
                      <span ref={line1ParallaxRef} className="block">
                        <span className="hud-mask-pad block">
                          <span
                            ref={line1Ref}
                            className="block hud-display text-paper leading-[0.86] text-[clamp(6rem,36vw,22rem)] origin-left whitespace-nowrap"
                          >
                            {identity === 'vix2powered' ? (
                              <>
                                <span ref={vixSlamRef} className="inline-block">
                                  {chars.line1.slice(0, 3).map((char, idx) => (
                                    <span
                                      key={`${identity}-l1-${idx}`}
                                      ref={(el) => {
                                        letterRefs.current[idx] = el;
                                      }}
                                      aria-hidden="true"
                                      className="inline-block origin-bottom"
                                    >
                                      {char}
                                    </span>
                                  ))}
                                </span>
                                <span ref={twoParallaxRef} className="inline-block">
                                  <span ref={twoPopRef} className="inline-block">
                                    <span ref={twoJumpRef} className="inline-block">
                                      <span
                                        ref={(el) => {
                                          letterRefs.current[3] = el;
                                        }}
                                        aria-hidden="true"
                                        className="inline-block origin-bottom text-pink"
                                      >
                                        {chars.line1[3]}
                                      </span>
                                    </span>
                                  </span>
                                </span>
                              </>
                            ) : (
                              <span ref={vixSlamRef} className="inline-block">
                                {chars.line1.map((char, idx) => (
                                  <span
                                    key={`${identity}-l1-${idx}`}
                                    ref={(el) => {
                                      letterRefs.current[idx] = el;
                                    }}
                                    aria-hidden="true"
                                    className="inline-block origin-bottom"
                                  >
                                    {char}
                                  </span>
                                ))}
                              </span>
                            )}
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>

                  <span className="block transition-transform duration-200 ease-out group-hover:translate-y-[2px] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
                    <span ref={line2ScrollRef} className="block">
                      <span ref={line2ParallaxRef} className="block">
                        <span className="hud-mask-pad block">
                          <span
                            ref={line2Ref}
                            className="block hud-display text-paper leading-[0.86] text-[clamp(4.8rem,25vw,19rem)] origin-left whitespace-nowrap"
                          >
                            {chars.line2.map((char, idx) => {
                              const flatIdx = chars.line1.length + idx;
                              return (
                                <span
                                  key={`${identity}-l2-${idx}`}
                                  ref={(el) => {
                                    letterRefs.current[flatIdx] = el;
                                  }}
                                  aria-hidden="true"
                                  className="inline-block origin-bottom"
                                >
                                  {char}
                                </span>
                              );
                            })}
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                </span>

                {/* Scoped pink wipe bar clipped strictly to the name block */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
                >
                  <span
                    ref={wipeBarRef}
                    style={{ transform: 'scaleX(0)' }}
                    className="block h-full w-full origin-left bg-pink"
                  />
                </span>
              </span>
            </button>
          </h1>

          {/* Pink rectangle strip underneath the name */}
          <div ref={stripParallaxRef} className="mt-5 sm:mt-6 max-w-fit">
            <div className="overflow-hidden max-w-fit">
              <div ref={stripRef} className="bg-pink text-ink px-4 py-2 sm:px-6 sm:py-2.5">
                <p className="font-mono text-[11px] sm:text-xs md:text-sm font-bold uppercase tracking-[0.1em] text-ink whitespace-nowrap">
                  CODING / GAMING / MUSIC / PHOTOGRAPHY
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Lower row: bio + action buttons left, presence card bottom-right */}
        <div className="mt-6 sm:mt-7 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-[43ch]">
            <p
              ref={bioRef}
              className="font-sans font-medium text-base sm:text-[1.0625rem] leading-[1.55] text-paper-dim"
            >
              <strong className="font-semibold text-paper">I build PCs</strong>
              {', always messing around with AI to make cool stuff, and barely ever leave the house. Mostly online, playing games, or stepping out only when something looks worth taking a photo of.'}
            </p>

            <div
              ref={buttonsRef}
              className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4"
            >
              <a
                ref={photosBtnRef}
                href="#gallery"
                onClick={handlePhotosClick}
                className="slab-action w-full sm:w-auto"
              >
                <span className="slab-action-face slab-action-primary flex w-full sm:w-auto items-center justify-center bg-pink px-9 py-3 hud-display text-xl sm:text-2xl leading-none tracking-[0.02em] text-ink whitespace-nowrap">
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
                  <span className="slab-outline-inner flex w-full sm:w-auto items-center justify-center px-9 py-2.5 hud-display text-xl sm:text-2xl leading-none tracking-[0.02em] whitespace-nowrap">
                    <span className="slab-action-label">SPOTIFY PLAYLIST</span>
                  </span>
                </span>
              </a>
            </div>
          </div>

          {/* Discord / Lanyard Presence Card */}
          <div ref={presenceWrapRef} className="w-full sm:w-auto md:self-end shrink-0">
            <div ref={presenceParallaxRef}>
              <PresenceCard heroVisible={heroVisible} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
