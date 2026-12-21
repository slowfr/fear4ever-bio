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
    start: 'top 82%',
    fallbackMs: 1500,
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

export function computeLetterHoverOffset(
  dist: number,
  radius: number,
  fontSizePx: number,
): LetterHoverValues {
  if (radius <= 0 || dist >= radius) {
    return { scaleX: 1, scaleY: 1, y: 0 };
  }
  const t = Math.max(0, Math.min(1, 1 - dist / radius));
  const influence = 0.5 * (1 - Math.cos(Math.PI * t));
  return {
    scaleX: 1 + (MOTION_CONFIG.nameHover.maxScaleX - 1) * influence,
    scaleY: 1 + (MOTION_CONFIG.nameHover.maxScaleY - 1) * influence,
    y: -MOTION_CONFIG.nameHover.maxLiftEm * fontSizePx * influence,
  };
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

export function useRevealOnScroll<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onReveal: (el: T, instant: boolean) => gsap.core.Timeline | void,
): void {
  const callbackRef = useRef(onReveal);
  callbackRef.current = onReveal;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }

    let revealed = false;
    let activeTimeline: gsap.core.Timeline | void;
    let fallbackTimer: number | null = null;
    let trigger: ScrollTrigger | null = null;

    const finishReveal = (instant: boolean) => {
      if (revealed) {
        return;
      }
      revealed = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      activeTimeline = callbackRef.current(el, instant);
    };

    const rect = el.getBoundingClientRect();
    const alreadyInOrPast = rect.top <= window.innerHeight * 0.88;

    if (prefersReducedMotionNow() || alreadyInOrPast) {
      finishReveal(true);
      return () => {
        activeTimeline?.kill();
      };
    }

    // Set initial hidden state before first paint
    gsap.set(el, { opacity: 0 });

    trigger = ScrollTrigger.create({
      trigger: el,
      start: MOTION_CONFIG.reveal.start,
      once: true,
      onEnter: () => finishReveal(false),
      onLeave: () => finishReveal(true),
      onEnterBack: () => finishReveal(true),
    });

    // Fallback guarantee so content can never stay stuck invisible
    fallbackTimer = window.setTimeout(() => {
      finishReveal(true);
    }, MOTION_CONFIG.reveal.fallbackMs);

    return () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      trigger?.kill();
      activeTimeline?.kill();
    };
  }, [ref]);
}
