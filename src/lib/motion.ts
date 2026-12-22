import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export const MOTION_CONFIG = {
  slam: {
    duration: 0.7,
    ease: 'expo.out',
    fromScale: 1.18,
    offsetX: '8vw',
    offsetY: 0,
    squashX: 1.02,
    squashY: 0.96,
    squashInDuration: 0.035,
    squashOutDuration: 0.09,
    maxElements: 10,
  },
  flash: {
    inDuration: 0.03,
    outDuration: 0.06,
    color: '#FF2D87',
  },
  hero: {
    lineTwoDelay: 0.24,
    stripStart: 0.52,
    stripDuration: 0.5,
    bioStart: 0.66,
    buttonStagger: 0.06,
    mediumDuration: 0.5,
    presenceStart: 0.82,
    presenceDuration: 0.45,
  },
  parallax: {
    duration: 0.6,
    ease: 'power3.out',
    line1: 10,
    line2: -10,
    twoExtra: 6,
    strip: -5,
    presence: -9,
  },
  nameHover: {
    radiusFactor: 1.4,
    maxScaleY: 1.16,
    maxScaleX: 1.03,
    maxLiftEm: 0.04,
    duration: 0.22,
    ease: 'power3.out',
    scrollCooldownMs: 150,
  },
  nameToggle: {
    pressDuration: 0.07,
    pressScaleY: 0.9,
    pressScaleX: 1.04,
    wipeInDuration: 0.11,
    wipeOutDuration: 0.11,
    burstDuration: 0.45,
    speedLineDuration: 0.26,
    speedLineStagger: 0.02,
  },
  reveal: {
    start: 'top 75%',
    onScreenSafetyMs: 1500,
  },
  velocity: {
    maxAbs: 2200,
    dampFactor: 0.12,
    idleThreshold: 0.5,
  },
  resizeDebounceMs: 180,
} as const;

export function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotionNow());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export interface SlamOptions {
  delay?: number;
  offsetX?: number | string;
  offsetY?: number | string;
  fromScale?: number;
  duration?: number;
  squash?: boolean;
  onComplete?: () => void;
}

function resolveOffsetX(value: number | string | undefined): number | string {
  if (value === undefined) {
    if (typeof window !== 'undefined') {
      return Math.round(window.innerWidth * 0.08);
    }
    return 96;
  }
  if (typeof value === 'string' && value.endsWith('vw') && typeof window !== 'undefined') {
    const pct = parseFloat(value);
    if (Number.isFinite(pct)) {
      return Math.round((window.innerWidth * pct) / 100);
    }
  }
  return value;
}

export function slamIn(
  targets: gsap.TweenTarget,
  opts: SlamOptions = {},
): gsap.core.Timeline {
  const elements = gsap.utils
    .toArray<HTMLElement>(targets)
    .slice(0, MOTION_CONFIG.slam.maxElements);

  const tl = gsap.timeline({ onComplete: opts.onComplete });
  if (elements.length === 0) {
    return tl;
  }

  if (prefersReducedMotionNow()) {
    gsap.set(elements, {
      opacity: 1,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      x: 0,
      y: 0,
      clearProps: 'willChange',
    });
    return tl;
  }

  const fromScale = opts.fromScale ?? MOTION_CONFIG.slam.fromScale;
  const offsetX = resolveOffsetX(opts.offsetX);
  const offsetY = opts.offsetY ?? MOTION_CONFIG.slam.offsetY;
  const duration = opts.duration ?? MOTION_CONFIG.slam.duration;
  const delay = opts.delay ?? 0;
  const withSquash = opts.squash ?? true;

  gsap.set(elements, {
    opacity: 0,
    scaleX: fromScale,
    scaleY: fromScale,
    x: offsetX,
    y: offsetY,
    willChange: 'transform, opacity',
  });

  if (!withSquash) {
    tl.to(
      elements,
      {
        opacity: 1,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
        duration,
        delay,
        ease: MOTION_CONFIG.slam.ease,
        onComplete: () => {
          gsap.set(elements, { clearProps: 'willChange' });
        },
      },
      0,
    );
    return tl;
  }

  const squashInDur = MOTION_CONFIG.slam.squashInDuration;
  const squashOutDur = MOTION_CONFIG.slam.squashOutDuration;
  const scaleArriveDur = Math.max(0.18, duration - squashOutDur);

  tl.to(
    elements,
    {
      opacity: 1,
      x: 0,
      y: 0,
      duration,
      delay,
      ease: MOTION_CONFIG.slam.ease,
    },
    0,
  )
    .to(
      elements,
      {
        scaleX: 1,
        scaleY: 1,
        duration: scaleArriveDur,
        delay,
        ease: MOTION_CONFIG.slam.ease,
      },
      0,
    )
    .to(
      elements,
      {
        scaleX: MOTION_CONFIG.slam.squashX,
        scaleY: MOTION_CONFIG.slam.squashY,
        duration: squashInDur,
        ease: 'power2.in',
      },
      delay + scaleArriveDur,
    )
    .to(
      elements,
      {
        scaleX: 1,
        scaleY: 1,
        duration: squashOutDur,
        ease: 'power2.out',
        onComplete: () => {
          gsap.set(elements, { clearProps: 'willChange' });
        },
      },
      delay + scaleArriveDur + squashInDur,
    );

  return tl;
}

export interface LetterHoverValues {
  scaleX: number;
  scaleY: number;
  y: number;
}

export function computeLineLetterPositionT(
  letterIndex: number,
  pointerX: number,
  rectLeft: number,
  rectWidth: number,
): number {
  if (rectWidth <= 0) {
    return letterIndex;
  }
  const rectCenterX = rectLeft + rectWidth / 2;
  return letterIndex + (pointerX - rectCenterX) / rectWidth;
}

export function computeLetterHoverStrength(
  letterIndex: number,
  positionT: number,
  radius: number = MOTION_CONFIG.nameHover.radiusFactor,
): number {
  if (radius <= 0) {
    return 0;
  }
  const dist = Math.abs(letterIndex - positionT);
  if (dist >= radius) {
    return 0;
  }
  const u = Math.max(0, Math.min(1, 1 - dist / radius));
  return Math.max(0, 0.5 * (1 - Math.cos(Math.PI * u)));
}

export function letterHoverFromStrength(
  strength: number,
  fontSizePx: number,
): LetterHoverValues {
  const s = Math.max(0, Math.min(1, strength));
  if (s === 0) {
    return { scaleX: 1, scaleY: 1, y: 0 };
  }
  return {
    scaleX: 1 + (MOTION_CONFIG.nameHover.maxScaleX - 1) * s,
    scaleY: 1 + (MOTION_CONFIG.nameHover.maxScaleY - 1) * s,
    y: -MOTION_CONFIG.nameHover.maxLiftEm * fontSizePx * s,
  };
}

export function computeLetterHoverOffset(
  dist: number,
  radius: number,
  fontSizePx: number,
): LetterHoverValues {
  const strength = computeLetterHoverStrength(0, dist, radius);
  return letterHoverFromStrength(strength, fontSizePx);
}

export interface BurstLettersOptions {
  preserveWillChange?: boolean;
  onComplete?: () => void;
}

export function burstLettersFromX(
  letters: HTMLElement[],
  clickX: number,
  opts: BurstLettersOptions = {},
): gsap.core.Timeline {
  const tl = gsap.timeline({ onComplete: opts.onComplete });
  if (letters.length === 0) {
    return tl;
  }

  if (prefersReducedMotionNow()) {
    gsap.set(letters, {
      opacity: 1,
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      clearProps: opts.preserveWillChange ? undefined : 'willChange',
    });
    return tl;
  }

  const centers = letters.map((el) => {
    const rect = el.getBoundingClientRect();
    return rect.left + rect.width / 2;
  });
  const dists = centers.map((cx) => Math.abs(cx - clickX));
  const maxDist = Math.max(1, ...dists);

  const burstDur = MOTION_CONFIG.nameToggle.burstDuration;
  const squashInDur = MOTION_CONFIG.slam.squashInDuration;
  const squashOutDur = MOTION_CONFIG.slam.squashOutDuration;
  const squashAt = Math.max(0.24, burstDur - 0.03);

  letters.forEach((el, index) => {
    const cx = centers[index];
    const dist = dists[index];
    const norm = dist / maxDist;
    const delay = norm * 0.1;
    const dir = cx >= clickX ? 1 : -1;
    const startX = -dir * (16 + (1 - norm) * 20);

    gsap.set(el, {
      opacity: 0,
      x: startX,
      y: 0,
      scaleX: 0.72,
      scaleY: 1.16,
      willChange: 'transform, opacity',
    });

    tl.to(
      el,
      {
        opacity: 1,
        x: 0,
        duration: burstDur,
        ease: 'expo.out',
      },
      delay,
    )
      .to(
        el,
        {
          scaleX: 1,
          scaleY: 1,
          duration: burstDur,
          ease: 'back.out(1.6)',
        },
        delay,
      )
      .to(
        el,
        {
          scaleX: MOTION_CONFIG.slam.squashX,
          scaleY: MOTION_CONFIG.slam.squashY,
          duration: squashInDur,
          ease: 'power2.in',
        },
        delay + squashAt,
      )
      .to(
        el,
        {
          scaleX: 1,
          scaleY: 1,
          duration: squashOutDur,
          ease: 'power2.out',
          onComplete: () => {
            if (!opts.preserveWillChange) {
              el.style.willChange = '';
            }
          },
        },
        delay + squashAt + squashInDur,
      );
  });

  return tl;
}

const firedFlashSites = new Set<string>();
let flashOverlayEl: HTMLDivElement | null = null;
let flashTimeline: gsap.core.Timeline | null = null;

function getOrCreateFlashOverlay(): HTMLDivElement {
  if (flashOverlayEl && document.body.contains(flashOverlayEl)) {
    return flashOverlayEl;
  }
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.dataset.impactFlash = 'true';
  el.style.position = 'fixed';
  el.style.inset = '0';
  el.style.backgroundColor = MOTION_CONFIG.flash.color;
  el.style.opacity = '0';
  el.style.pointerEvents = 'none';
  el.style.zIndex = '9999';
  document.body.appendChild(el);
  flashOverlayEl = el;
  return el;
}

export interface FlashOptions {
  once?: boolean;
  durationMs?: number;
}

export function impactFlash(callSite: string, opts: FlashOptions = {}): void {
  if (typeof document === 'undefined' || prefersReducedMotionNow()) {
    return;
  }
  const once = opts.once ?? true;
  if (once && firedFlashSites.has(callSite)) {
    return;
  }
  if (once) {
    firedFlashSites.add(callSite);
  }

  const el = getOrCreateFlashOverlay();
  if (flashTimeline) {
    flashTimeline.kill();
  }

  const totalSec = opts.durationMs ? opts.durationMs / 1000 : MOTION_CONFIG.flash.inDuration + MOTION_CONFIG.flash.outDuration;
  const inDuration = totalSec * 0.34;
  const outDuration = totalSec * 0.66;

  gsap.set(el, { willChange: 'opacity', opacity: 0 });
  flashTimeline = gsap
    .timeline({
      onComplete: () => {
        gsap.set(el, { opacity: 0, clearProps: 'willChange' });
        flashTimeline = null;
      },
    })
    .to(el, {
      opacity: 1,
      duration: inDuration,
      ease: 'power4.in',
    })
    .to(el, {
      opacity: 0,
      duration: outDuration,
      ease: 'power2.out',
    });
}

// Single shared scroll-velocity singleton driven by Lenis + one gsap.ticker loop.
type ScrollTickListener = (dtSeconds: number, velocity: number) => void;

const tickListeners = new Set<ScrollTickListener>();
let targetVelocity = 0;
let dampedVelocity = 0;
let lastTickMs = 0;
let lenisInstance: Lenis | null = null;
let tickerBound: ((time: number) => void) | null = null;
let resizeTimer: number | null = null;
let scrollInitCount = 0;

function clampVelocity(raw: number): number {
  const max = MOTION_CONFIG.velocity.maxAbs;
  if (raw > max) return max;
  if (raw < -max) return -max;
  return raw;
}

export function getScrollVelocity(): number {
  return dampedVelocity;
}

export function subscribeScrollTick(listener: ScrollTickListener): () => void {
  tickListeners.add(listener);
  return () => {
    tickListeners.delete(listener);
  };
}

export function stopSmoothScroll(): void {
  lenisInstance?.stop();
}

export function startSmoothScroll(): void {
  lenisInstance?.start();
}

export function scrollToHash(hash: string): void {
  if (typeof document === 'undefined') {
    return;
  }
  const id = hash.replace(/^#/, '');
  const target = document.getElementById(id);
  if (!target) {
    return;
  }
  if (lenisInstance && !prefersReducedMotionNow()) {
    lenisInstance.scrollTo(target, { offset: 0 });
  } else {
    target.scrollIntoView({ behavior: 'auto' });
  }
}

export function initSmoothScroll(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  scrollInitCount += 1;
  if (scrollInitCount > 1) {
    return () => {
      scrollInitCount -= 1;
    };
  }

  ScrollTrigger.config({ ignoreMobileResize: true });

  const reduced = prefersReducedMotionNow();
  if (!reduced) {
    lenisInstance = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      anchors: true,
    });

    lenisInstance.on('scroll', (event: { velocity: number }) => {
      targetVelocity = clampVelocity(event.velocity * 60);
      ScrollTrigger.update();
    });
  } else {
    lenisInstance = null;
  }

  lastTickMs = performance.now();

  tickerBound = (timeSeconds: number) => {
    const nowMs = timeSeconds * 1000;
    const rawDt = (nowMs - lastTickMs) / 1000;
    lastTickMs = nowMs;
    const dt = rawDt > 0 && rawDt < 0.1 ? rawDt : 1 / 60;

    if (lenisInstance) {
      lenisInstance.raf(nowMs);
    }

    // Smoothly damp target velocity back toward zero when scrolling stops
    targetVelocity *= 0.88;
    if (Math.abs(targetVelocity) < MOTION_CONFIG.velocity.idleThreshold) {
      targetVelocity = 0;
    }

    dampedVelocity +=
      (targetVelocity - dampedVelocity) * MOTION_CONFIG.velocity.dampFactor;
    if (Math.abs(dampedVelocity) < MOTION_CONFIG.velocity.idleThreshold) {
      dampedVelocity = 0;
    }

    tickListeners.forEach((listener) => {
      listener(dt, dampedVelocity);
    });
  };

  gsap.ticker.add(tickerBound);
  gsap.ticker.lagSmoothing(0);

  const onResize = () => {
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
    }
    resizeTimer = window.setTimeout(() => {
      ScrollTrigger.refresh();
      resizeTimer = null;
    }, MOTION_CONFIG.resizeDebounceMs);
  };

  window.addEventListener('resize', onResize, { passive: true });

  return () => {
    scrollInitCount -= 1;
    if (scrollInitCount > 0) {
      return;
    }
    window.removeEventListener('resize', onResize);
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
      resizeTimer = null;
    }
    if (tickerBound) {
      gsap.ticker.remove(tickerBound);
      tickerBound = null;
    }
    if (lenisInstance) {
      lenisInstance.destroy();
      lenisInstance = null;
    }
    targetVelocity = 0;
    dampedVelocity = 0;
  };
}

export interface RevealSetupHandlers {
  prepare?: () => void;
  play: (tl: gsap.core.Timeline) => void;
  finishInstant: () => void;
  revert?: () => void;
  isHidden?: () => boolean;
}

/** Shared section/element reveal hook: zero mount-time timers, plays at top 75%, IO safety net only while on screen. */
export function useSectionReveal<T extends HTMLElement>(
  ref: RefObject<T | null>,
  setup: (el: T) => RevealSetupHandlers,
  deps: readonly unknown[] = [],
): void {
  const setupRef = useRef(setup);
  setupRef.current = setup;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }

    const handlers = setupRef.current(el);
    let revealed = false;
    let finished = false;
    let activeTimeline: gsap.core.Timeline | null = null;
    let onScreenTimer: number | null = null;
    let trigger: ScrollTrigger | null = null;
    let io: IntersectionObserver | null = null;

    const clearSafetyTimer = () => {
      if (onScreenTimer !== null) {
        window.clearTimeout(onScreenTimer);
        onScreenTimer = null;
      }
    };

    const finishInstant = () => {
      if (finished) {
        return;
      }
      revealed = true;
      finished = true;
      clearSafetyTimer();
      io?.disconnect();
      io = null;
      activeTimeline?.kill();
      activeTimeline = null;
      handlers.finishInstant();
    };

    const playOnce = (instant: boolean) => {
      if (revealed) {
        return;
      }
      if (instant || prefersReducedMotionNow()) {
        finishInstant();
        return;
      }
      revealed = true;
      activeTimeline = gsap.timeline({
        onComplete: () => {
          finished = true;
          clearSafetyTimer();
          io?.disconnect();
          io = null;
        },
      });
      handlers.play(activeTimeline);
    };

    const rect = el.getBoundingClientRect();
    const entirelyAboveViewport = rect.bottom <= 0;

    if (prefersReducedMotionNow() || entirelyAboveViewport) {
      finishInstant();
      return () => {
        clearSafetyTimer();
        io?.disconnect();
        activeTimeline?.kill();
        handlers.revert?.();
      };
    }

    handlers.prepare?.();

    trigger = ScrollTrigger.create({
      trigger: el,
      start: MOTION_CONFIG.reveal.start,
      once: true,
      onEnter: () => playOnce(false),
      onEnterBack: () => playOnce(false),
      onLeave: () => finishInstant(),
    });

    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        ([entry]) => {
          if (finished) {
            return;
          }
          if (entry.isIntersecting) {
            if (onScreenTimer === null) {
              onScreenTimer = window.setTimeout(() => {
                onScreenTimer = null;
                if (!revealed || (handlers.isHidden?.() ?? false)) {
                  finishInstant();
                }
              }, MOTION_CONFIG.reveal.onScreenSafetyMs);
            }
          } else {
            clearSafetyTimer();
          }
        },
        { threshold: 0.05 },
      );
      io.observe(el);
    }

    // If the section is already crossing the 75% line at load, trigger its entrance immediately (not instant snap).
    const startThreshold = window.innerHeight * 0.75;
    if (rect.top <= startThreshold && rect.bottom > 0) {
      trigger.kill();
      trigger = null;
      playOnce(false);
    }

    return () => {
      clearSafetyTimer();
      io?.disconnect();
      trigger?.kill();
      activeTimeline?.kill();
      handlers.revert?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, ...deps]);
}

export function useRevealOnScroll<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onReveal: (el: T, instant: boolean) => gsap.core.Timeline | void,
): void {
  useSectionReveal(ref, (el) => {
    let customTl: gsap.core.Timeline | void;
    return {
      prepare: () => {
        gsap.set(el, { opacity: 0 });
      },
      play: () => {
        customTl = onReveal(el, false);
      },
      finishInstant: () => {
        customTl?.kill();
        customTl = onReveal(el, true);
        gsap.set(el, { opacity: 1, clearProps: 'willChange' });
      },
      revert: () => {
        customTl?.kill();
      },
      isHidden: () => parseFloat(getComputedStyle(el).opacity || '1') < 0.99,
    };
  });
}
