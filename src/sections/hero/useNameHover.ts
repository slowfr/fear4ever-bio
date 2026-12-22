import { type MutableRefObject, type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  computeLetterHoverStrength,
  computeLineLetterPositionT,
  letterHoverFromStrength,
  MOTION_CONFIG,
  prefersReducedMotionNow,
} from '../../lib/motion';
import { type Identity, IDENTITY_LINES } from './constants';

interface LetterQuickTo {
  qScaleY: gsap.QuickToFunc;
  qScaleX: gsap.QuickToFunc;
  qY: gsap.QuickToFunc;
}

interface UseNameHoverOptions {
  identity: Identity;
  heroVisible: boolean;
  reduced: boolean;
  isTogglingRef: MutableRefObject<boolean>;
  nameBlockRef: RefObject<HTMLSpanElement | null>;
  letterRefs: MutableRefObject<(HTMLSpanElement | null)[]>;
  twoJumpRef: RefObject<HTMLSpanElement | null>;
  line1ParallaxRef: RefObject<HTMLSpanElement | null>;
  line2ParallaxRef: RefObject<HTMLSpanElement | null>;
  stripParallaxRef: RefObject<HTMLDivElement | null>;
  photoParallaxRef: RefObject<HTMLDivElement | null>;
}

/** Exact browser hit-test letter pressure hover + independent pink "2" spring jump + opposite line pointer shift. */
export function useNameHover({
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
}: UseNameHoverOptions) {
  const [twoBright, setTwoBright] = useState(false);

  const twoJumpTlRef = useRef<gsap.core.Timeline | null>(null);
  const letterQuickToMapRef = useRef<WeakMap<HTMLSpanElement, LetterQuickTo>>(new WeakMap());
  const isHoveringNameRef = useRef(false);
  const lastScrollAtRef = useRef(-Infinity);
  const hoverRafRef = useRef<number | null>(null);
  const pointerPosRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const clearWillChangeTimerRef = useRef<number | null>(null);

  const getActiveLetters = useCallback((): HTMLSpanElement[] => {
    const count =
      IDENTITY_LINES[identity].line1.length + IDENTITY_LINES[identity].line2.length;
    return letterRefs.current
      .slice(0, count)
      .filter((el): el is HTMLSpanElement => el !== null && document.contains(el));
  }, [identity, letterRefs]);

  const getLetterQuickTo = useCallback((el: HTMLSpanElement): LetterQuickTo => {
    const existing = letterQuickToMapRef.current.get(el);
    if (existing) {
      return existing;
    }
    const qtCfg = {
      duration: MOTION_CONFIG.nameHover.duration,
      ease: MOTION_CONFIG.nameHover.ease,
    };
    const created: LetterQuickTo = {
      qScaleY: gsap.quickTo(el, 'scaleY', qtCfg),
      qScaleX: gsap.quickTo(el, 'scaleX', qtCfg),
      qY: gsap.quickTo(el, 'y', qtCfg),
    };
    letterQuickToMapRef.current.set(el, created);
    return created;
  }, []);

  const cancelHoverRaf = useCallback(() => {
    if (hoverRafRef.current !== null) {
      window.cancelAnimationFrame(hoverRafRef.current);
      hoverRafRef.current = null;
    }
  }, []);

  const clearHoverWillChange = useCallback(() => {
    if (clearWillChangeTimerRef.current !== null) {
      window.clearTimeout(clearWillChangeTimerRef.current);
      clearWillChangeTimerRef.current = null;
    }
    for (const el of letterRefs.current) {
      if (el) {
        el.style.willChange = '';
      }
    }
  }, [letterRefs]);

  const resetNameHover = useCallback(
    (opts?: { keepTwoBright?: boolean; immediateClear?: boolean }) => {
      cancelHoverRaf();
      pointerPosRef.current = null;
      const wasHovering = isHoveringNameRef.current;
      isHoveringNameRef.current = false;
      if (!opts?.keepTwoBright) {
        setTwoBright(false);
      }
      if (wasHovering) {
        for (const el of getActiveLetters()) {
          const qt = getLetterQuickTo(el);
          qt.qScaleY(1);
          qt.qScaleX(1);
          qt.qY(0);
        }
      }
      if (opts?.immediateClear || !wasHovering) {
        clearHoverWillChange();
      } else {
        if (clearWillChangeTimerRef.current !== null) {
          window.clearTimeout(clearWillChangeTimerRef.current);
        }
        clearWillChangeTimerRef.current = window.setTimeout(() => {
          clearWillChangeTimerRef.current = null;
          if (!isHoveringNameRef.current) {
            clearHoverWillChange();
          }
        }, MOTION_CONFIG.nameHover.duration * 1000 + 40);
      }
    },
    [cancelHoverRaf, clearHoverWillChange, getActiveLetters, getLetterQuickTo],
  );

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
        y: -12,
        scale: 1.18,
        duration: 0.13,
        ease: 'power2.out',
      })
      .to(twoJump, {
        y: 0,
        scale: 1,
        duration: 0.36,
        ease: 'back.out(2.4)',
      });
  }, [reduced, twoJumpRef]);

  const flushNameHover = useCallback(() => {
    hoverRafRef.current = null;
    const pointer = pointerPosRef.current;
    const nameBlock = nameBlockRef.current;
    const isFine =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (
      !pointer ||
      !nameBlock ||
      !isFine ||
      !heroVisible ||
      reduced ||
      prefersReducedMotionNow() ||
      document.visibilityState !== 'visible' ||
      isTogglingRef.current ||
      performance.now() - lastScrollAtRef.current < MOTION_CONFIG.nameHover.scrollCooldownMs
    ) {
      return;
    }

    const hitEl = document
      .elementFromPoint(pointer.clientX, pointer.clientY)
      ?.closest<HTMLSpanElement>('[data-hero-letter]');

    if (!hitEl || !nameBlock.contains(hitEl)) {
      resetNameHover({ keepTwoBright: true });
      return;
    }

    const lineIndex = Number(hitEl.dataset.heroLine);
    const letterIndex = Number(hitEl.dataset.heroIdx);
    if (!Number.isInteger(lineIndex) || !Number.isInteger(letterIndex)) {
      resetNameHover({ keepTwoBright: true });
      return;
    }

    if (clearWillChangeTimerRef.current !== null) {
      window.clearTimeout(clearWillChangeTimerRef.current);
      clearWillChangeTimerRef.current = null;
    }

    const activeLetters = getActiveLetters();
    if (!isHoveringNameRef.current) {
      isHoveringNameRef.current = true;
      for (const el of activeLetters) {
        el.style.willChange = 'transform';
      }
    }

    const hitRect = hitEl.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(hitEl).fontSize) || 100;
    const positionT = computeLineLetterPositionT(
      letterIndex,
      pointer.clientX,
      hitRect.left,
      hitRect.width,
    );

    for (const el of activeLetters) {
      const elLine = Number(el.dataset.heroLine);
      const elIdx = Number(el.dataset.heroIdx);
      const strength =
        elLine === lineIndex ? computeLetterHoverStrength(elIdx, positionT) : 0;
      const { scaleX, scaleY, y } = letterHoverFromStrength(strength, fontSize);
      const qt = getLetterQuickTo(el);
      qt.qScaleY(scaleY);
      qt.qScaleX(scaleX);
      qt.qY(y);
    }
  }, [getActiveLetters, getLetterQuickTo, heroVisible, isTogglingRef, nameBlockRef, reduced, resetNameHover]);

  const scheduleNameHover = useCallback(
    (clientX: number, clientY: number) => {
      const isFine =
        typeof window !== 'undefined' &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches;

      if (
        !isFine ||
        !heroVisible ||
        reduced ||
        prefersReducedMotionNow() ||
        document.visibilityState !== 'visible' ||
        isTogglingRef.current ||
        performance.now() - lastScrollAtRef.current < MOTION_CONFIG.nameHover.scrollCooldownMs
      ) {
        return;
      }

      pointerPosRef.current = { clientX, clientY };
      if (hoverRafRef.current === null) {
        hoverRafRef.current = window.requestAnimationFrame(flushNameHover);
      }
    },
    [flushNameHover, heroVisible, isTogglingRef, reduced],
  );

  // Scroll cooldown & visibility cleanup
  useEffect(() => {
    const isFine =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (!heroVisible || reduced || prefersReducedMotionNow() || !isFine) {
      resetNameHover({ immediateClear: true });
      return;
    }

    const onScroll = () => {
      lastScrollAtRef.current = performance.now();
      cancelHoverRaf();
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') {
        resetNameHover({ immediateClear: true });
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      cancelHoverRaf();
      if (clearWillChangeTimerRef.current !== null) {
        window.clearTimeout(clearWillChangeTimerRef.current);
        clearWillChangeTimerRef.current = null;
      }
    };
  }, [heroVisible, reduced, cancelHoverRaf, resetNameHover]);

  // Subtle opposite pointer displacement on the two lines + strip + photo block
  useEffect(() => {
    const l1 = line1ParallaxRef.current;
    const l2 = line2ParallaxRef.current;
    const strip = stripParallaxRef.current;
    const photo = photoParallaxRef.current;
    if (!l1 || !l2) return;

    const isFine =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (!heroVisible || reduced || prefersReducedMotionNow() || !isFine) {
      gsap.set([l1, l2, ...(strip ? [strip] : []), ...(photo ? [photo] : [])], { x: 0, y: 0 });
      return;
    }

    const cfg = { duration: MOTION_CONFIG.parallax.duration, ease: MOTION_CONFIG.parallax.ease };
    const l1X = gsap.quickTo(l1, 'x', cfg);
    const l2X = gsap.quickTo(l2, 'x', cfg);
    const stripX = strip ? gsap.quickTo(strip, 'x', cfg) : null;
    const photoX = photo ? gsap.quickTo(photo, 'x', cfg) : null;

    const reset = () => {
      l1X(0);
      l2X(0);
      stripX?.(0);
      photoX?.(0);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (
        document.visibilityState !== 'visible' ||
        performance.now() - lastScrollAtRef.current < MOTION_CONFIG.nameHover.scrollCooldownMs
      ) {
        return;
      }
      const nx = Math.max(-1, Math.min(1, (event.clientX / (window.innerWidth || 1) - 0.5) * 2));
      l1X(nx * MOTION_CONFIG.parallax.line1);
      l2X(nx * MOTION_CONFIG.parallax.line2);
      stripX?.(nx * MOTION_CONFIG.parallax.strip);
      photoX?.(nx * -8);
    };

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') reset();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', reset);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [heroVisible, reduced, identity, line1ParallaxRef, line2ParallaxRef, stripParallaxRef, photoParallaxRef]);

  return {
    twoBright,
    setTwoBright,
    isHoveringNameRef,
    getActiveLetters,
    scheduleNameHover,
    resetNameHover,
    triggerTwoSpring,
  };
}
