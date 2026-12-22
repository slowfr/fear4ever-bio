import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { prefersReducedMotionNow } from './motion';

gsap.registerPlugin(ScrollTrigger, SplitText);

export type PopVariant = 'drop' | 'slideLeft' | 'slideRight' | 'rise' | 'stamp' | 'wipe';

export interface ParallaxLayerSpec {
  el: HTMLElement | null;
  /** Signed viewport-relative speed: negative drifts up (background), positive drifts down (foreground). */
  speed: number;
  /** Optional readable label for inspection without altering layout or visible UI. */
  name?: string;
}

export interface ParallaxSectionOptions {
  start?: string;
  end?: string;
  scrub?: number;
  /** Also drive extra scrubbed tweens (such as Hero name line drift & fade) on the same ScrollTrigger. */
  extend?: (tl: gsap.core.Timeline) => void;
  /** Extra elements whose will-change should toggle during active scroll (capped at 8 total). */
  extraWillChange?: (HTMLElement | null)[];
  /** 'center' maps [-travel, +travel] across passage; 'zero' starts at 0 and travels to +travel (for Hero). */
  origin?: 'center' | 'zero';
  /** Sideways drift for the section heading wrapper (~40px each way, alternating direction by section). */
  headingDrift?: {
    el: HTMLElement | null;
    dir: 1 | -1;
    px?: number;
  };
}

export interface RevealLinesOptions {
  timeline?: gsap.core.Timeline;
  position?: gsap.Position;
  duration?: number;
  stagger?: number;
  start?: string;
  onComplete?: () => void;
}

export interface RevealLinesHandle {
  el: HTMLElement;
  lineCount: number;
  play: (tl: gsap.core.Timeline, position?: gsap.Position) => void;
  finish: () => void;
  revert: () => void;
}

export interface PopOptions {
  timeline?: gsap.core.Timeline;
  position?: gsap.Position;
  duration?: number;
  start?: string;
  onComplete?: () => void;
}

/** Travel in each direction = speed * VIEWPORT_TRAVEL_FACTOR * window.innerHeight. */
export const VIEWPORT_TRAVEL_FACTOR = 0.14;
const MAX_SECTION_WILL_CHANGE = 8;
const IDLE_WILL_CHANGE_MS = 220;

export function isCoarsePointer(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

/** Computes symmetric signed pixel range [-travel, +travel] from viewport height, halved on coarse pointers. */
export function computeParallaxRange(
  speed: number,
  viewportHeight: number = typeof window !== 'undefined' ? window.innerHeight : 900,
  coarse: boolean = isCoarsePointer(),
): { from: number; to: number } {
  const factor = coarse ? 0.5 : 1;
  const travel = speed * VIEWPORT_TRAVEL_FACTOR * viewportHeight * factor;
  return { from: -travel, to: travel };
}

/** Adds one scrubbed viewport-relative pixel parallax tween (decorative layers only, never text blocks or buttons). */
export function parallax(
  layer: HTMLElement | null,
  speed: number,
  opts?: {
    timeline?: gsap.core.Timeline;
    origin?: 'center' | 'zero';
    name?: string;
  },
): gsap.core.Tween | null {
  if (!layer || prefersReducedMotionNow()) {
    return null;
  }

  layer.dataset.parallaxSpeed = String(speed);
  if (opts?.name) {
    layer.dataset.parallaxLayer = opts.name;
  }

  const origin = opts?.origin ?? 'center';
  const fromY = () => {
    const r = computeParallaxRange(speed, window.innerHeight);
    return origin === 'zero' ? 0 : r.from;
  };
  const toY = () => computeParallaxRange(speed, window.innerHeight).to;

  if (opts?.timeline) {
    opts.timeline.fromTo(
      layer,
      { y: fromY },
      { y: toY, ease: 'none', immediateRender: true },
      0,
    );
    return null;
  }

  return gsap.fromTo(
    layer,
    { y: fromY },
    {
      y: toY,
      ease: 'none',
      scrollTrigger: {
        trigger: layer,
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.4,
        pin: false,
        invalidateOnRefresh: true,
      },
    },
  );
}

/** Creates a single scrubbed ScrollTrigger timeline for all parallax layers in a section. */
export function createSectionParallax(
  section: HTMLElement,
  layers: ParallaxLayerSpec[],
  options: ParallaxSectionOptions = {},
): () => void {
  const activeLayers = layers.filter(
    (entry): entry is ParallaxLayerSpec & { el: HTMLElement } => entry.el !== null,
  );

  if (prefersReducedMotionNow()) {
    const resetEls = [
      ...activeLayers.map((l) => l.el),
      ...(options.headingDrift?.el ? [options.headingDrift.el] : []),
      ...(options.extraWillChange?.filter((el): el is HTMLElement => el !== null) ?? []),
    ];
    gsap.set(resetEls, { x: 0, xPercent: 0, yPercent: 0, y: 0, clearProps: 'willChange' });
    return () => {};
  }

  const wcTargets = [
    ...activeLayers.map((l) => l.el),
    ...(options.extraWillChange?.filter((el): el is HTMLElement => el !== null) ?? []),
  ].slice(0, MAX_SECTION_WILL_CHANGE);

  let idleTimer: number | null = null;
  const setWillChange = (enabled: boolean) => {
    const value = enabled ? 'transform' : '';
    for (const el of wcTargets) {
      el.style.willChange = value;
    }
  };
  const clearLater = () => {
    if (idleTimer !== null) {
      window.clearTimeout(idleTimer);
    }
    idleTimer = window.setTimeout(() => {
      idleTimer = null;
      setWillChange(false);
    }, IDLE_WILL_CHANGE_MS);
  };

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: options.start ?? 'top bottom',
      end: options.end ?? 'bottom top',
      scrub: options.scrub ?? 0.4,
      pin: false,
      invalidateOnRefresh: true,
      onUpdate: () => {
        setWillChange(true);
        clearLater();
      },
      onLeave: () => {
        if (idleTimer !== null) {
          window.clearTimeout(idleTimer);
          idleTimer = null;
        }
        setWillChange(false);
      },
      onLeaveBack: () => {
        if (idleTimer !== null) {
          window.clearTimeout(idleTimer);
          idleTimer = null;
        }
        setWillChange(false);
      },
    },
  });

  for (const spec of activeLayers) {
    parallax(spec.el, spec.speed, {
      timeline: tl,
      origin: options.origin,
      name: spec.name,
    });
  }

  if (options.headingDrift?.el) {
    const driftEl = options.headingDrift.el;
    const dir = options.headingDrift.dir;
    const px = options.headingDrift.px ?? 40;
    driftEl.dataset.headingDriftDir = String(dir);
    const factor = () => (isCoarsePointer() ? 0.5 : 1);
    tl.fromTo(
      driftEl,
      { x: () => -dir * px * factor() },
      { x: () => dir * px * factor(), ease: 'none', immediateRender: true },
      0,
    );
  }

  if (options.extend) {
    options.extend(tl);
  }

  setWillChange(false);

  return () => {
    if (idleTimer !== null) {
      window.clearTimeout(idleTimer);
      idleTimer = null;
    }
    setWillChange(false);
    tl.scrollTrigger?.kill();
    tl.kill();
  };
}

/** Prepares a SplitText masked line reveal with descender padding, revertable on finish/instant/unmount. */
export function prepareRevealLines(
  el: HTMLElement | null,
  opts: Omit<RevealLinesOptions, 'timeline' | 'position' | 'start'> = {},
): RevealLinesHandle | null {
  if (!el) {
    return null;
  }

  if (prefersReducedMotionNow()) {
    gsap.set(el, { opacity: 1, y: 0, yPercent: 0, clearProps: 'willChange' });
    el.dataset.revealLines = 'done';
    opts.onComplete?.();
    return {
      el,
      lineCount: 0,
      play: () => {},
      finish: () => {},
      revert: () => {},
    };
  }

  let reverted = false;
  const split = SplitText.create(el, {
    type: 'lines',
    mask: 'lines',
    linesClass: 'scroll-reveal-line',
  });

  const masks = el.querySelectorAll<HTMLElement>('[style*="overflow"], .scroll-reveal-line-mask');
  masks.forEach((m) => {
    m.style.paddingBottom = '0.16em';
    m.style.marginBottom = '-0.16em';
  });

  const lines = split.lines as HTMLElement[];
  const duration = opts.duration ?? 0.6;
  const stagger = opts.stagger ?? 0.06;

  gsap.set(lines, { yPercent: 105, opacity: 1 });
  el.dataset.revealLines = 'split';
  el.dataset.revealLineCount = String(lines.length);

  const safeRevert = (markDone: boolean) => {
    if (!reverted) {
      reverted = true;
      split.revert();
    }
    if (markDone) {
      gsap.set(el, { opacity: 1, y: 0, yPercent: 0, clearProps: 'willChange' });
      el.dataset.revealLines = 'done';
    }
  };

  return {
    el,
    lineCount: lines.length,
    play: (tl, position = 0) => {
      if (reverted || lines.length === 0) {
        safeRevert(true);
        opts.onComplete?.();
        return;
      }
      tl.to(
        lines,
        {
          yPercent: 0,
          duration,
          stagger,
          ease: 'expo.out',
          onComplete: () => {
            safeRevert(true);
            opts.onComplete?.();
          },
        },
        position,
      );
    },
    finish: () => {
      safeRevert(true);
      opts.onComplete?.();
    },
    revert: () => {
      safeRevert(false);
    },
  };
}

/** Splits heading or paragraph into masked lines with descender padding, reveals once, then reverts. */
export function revealLines(
  el: HTMLElement | null,
  opts: RevealLinesOptions = {},
): () => void {
  const handle = prepareRevealLines(el, opts);
  if (!handle) {
    return () => {};
  }

  if (opts.timeline) {
    handle.play(opts.timeline, opts.position ?? 0);
    return () => handle.revert();
  }

  if (handle.lineCount === 0) {
    return () => {};
  }

  let played = false;
  let tl: gsap.core.Timeline | null = null;
  const trigger = ScrollTrigger.create({
    trigger: handle.el,
    start: opts.start ?? 'top 80%',
    once: true,
    onEnter: () => {
      if (played) return;
      played = true;
      tl = gsap.timeline();
      handle.play(tl, 0);
    },
    onLeave: () => {
      if (played) return;
      played = true;
      handle.finish();
    },
    onEnterBack: () => {
      if (played) return;
      played = true;
      handle.finish();
    },
  });

  return () => {
    trigger.kill();
    tl?.kill();
    handle.revert();
  };
}

export function getPopConfig(variant: PopVariant): {
  from: gsap.TweenVars;
  to: gsap.TweenVars;
  defaultDuration: number;
} {
  switch (variant) {
    case 'drop':
      return {
        from: { opacity: 0, y: -40 },
        to: { opacity: 1, y: 0, ease: 'back.out(1.6)' },
        defaultDuration: 0.45,
      };
    case 'slideLeft':
      return {
        from: { opacity: 0, x: -44 },
        to: { opacity: 1, x: 0, ease: 'expo.out' },
        defaultDuration: 0.42,
      };
    case 'slideRight':
      return {
        from: { opacity: 0, x: 44 },
        to: { opacity: 1, x: 0, ease: 'expo.out' },
        defaultDuration: 0.42,
      };
    case 'rise':
      return {
        from: { opacity: 0, y: 60 },
        to: { opacity: 1, y: 0, ease: 'expo.out' },
        defaultDuration: 0.56,
      };
    case 'stamp':
      return {
        from: { opacity: 0, scale: 1.5 },
        to: { opacity: 1, scale: 1, ease: 'power2.out' },
        defaultDuration: 0.14,
      };
    case 'wipe':
      return {
        from: { opacity: 1, scaleX: 0, transformOrigin: 'left' },
        to: { opacity: 1, scaleX: 1, ease: 'expo.out' },
        defaultDuration: 0.48,
      };
  }
}

/** Applies a single-shot entrance pop animation using one of the standard variants. */
export function pop(
  el: HTMLElement | null,
  variant: PopVariant,
  opts: PopOptions = {},
): () => void {
  if (!el) {
    return () => {};
  }

  const cfg = getPopConfig(variant);
  if (prefersReducedMotionNow()) {
    gsap.set(el, {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      scaleX: 1,
      clearProps: 'willChange',
    });
    opts.onComplete?.();
    return () => {};
  }

  gsap.set(el, cfg.from);
  const toVars: gsap.TweenVars = {
    ...cfg.to,
    duration: opts.duration ?? cfg.defaultDuration,
    onComplete: () => {
      el.style.willChange = '';
      opts.onComplete?.();
    },
  };

  if (opts.timeline) {
    opts.timeline.to(el, toVars, opts.position ?? 0);
    return () => {
      el.style.willChange = '';
    };
  }

  const tween = gsap.to(el, {
    ...toVars,
    scrollTrigger: {
      trigger: el,
      start: opts.start ?? 'top 80%',
      once: true,
    },
  });

  return () => {
    tween.scrollTrigger?.kill();
    tween.kill();
    el.style.willChange = '';
  };
}

let refreshTimer: number | null = null;
let refreshInitCount = 0;

/** Debounces ScrollTrigger.refresh() once after fonts and images finish loading (no resize rebuilds). */
export function initScrollRefresh(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  refreshInitCount += 1;
  if (refreshInitCount > 1) {
    return () => {
      refreshInitCount -= 1;
    };
  }

  const scheduleRefresh = () => {
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
    }
    refreshTimer = window.setTimeout(() => {
      refreshTimer = null;
      ScrollTrigger.refresh();
    }, 150);
  };

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(scheduleRefresh);
  }

  const onLoad = () => scheduleRefresh();
  window.addEventListener('load', onLoad, { once: true });

  const imgListeners: Array<{ img: HTMLImageElement; handler: () => void }> = [];
  document.querySelectorAll('img').forEach((img) => {
    if (!img.complete) {
      const handler = () => scheduleRefresh();
      img.addEventListener('load', handler, { once: true });
      img.addEventListener('error', handler, { once: true });
      imgListeners.push({ img, handler });
    }
  });

  return () => {
    refreshInitCount -= 1;
    if (refreshInitCount > 0) {
      return;
    }
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    window.removeEventListener('load', onLoad);
    for (const { img, handler } of imgListeners) {
      img.removeEventListener('load', handler);
      img.removeEventListener('error', handler);
    }
  };
}

export function getScrollTriggerCount(): number {
  return ScrollTrigger.getAll().length;
}

export interface HeadingHitHandle {
  play: (tl: gsap.core.Timeline, position?: gsap.Position) => void;
  finish: () => void;
}

/** Prepares a flat backing-block hit entrance with squash (scaleY 0.92 -> 1) and 3 thin speed lines. */
export function prepareHeadingHit(
  hitEl: HTMLElement | null,
  dir: 1 | -1 = 1,
): HeadingHitHandle | null {
  if (!hitEl) {
    return null;
  }

  const block = hitEl.querySelector<HTMLElement>('[data-hit-block]');
  const text = hitEl.querySelector<HTMLElement>('[data-hit-text]');
  const lines = Array.from(hitEl.querySelectorAll<HTMLElement>('[data-hit-line]'));

  const finish = () => {
    if (block) gsap.set(block, { opacity: 1, xPercent: 0, clearProps: 'willChange' });
    if (text) gsap.set(text, { opacity: 1, x: 0, scale: 1, scaleY: 1, clearProps: 'willChange' });
    if (lines.length > 0) gsap.set(lines, { opacity: 0, xPercent: 0, clearProps: 'willChange' });
  };

  if (prefersReducedMotionNow()) {
    finish();
    return { play: () => {}, finish };
  }

  if (block) gsap.set(block, { opacity: 1, xPercent: -dir * 102 });
  if (text) {
    gsap.set(text, {
      opacity: 0,
      x: dir * 24,
      scale: 1.06,
      scaleY: 0.92,
      transformOrigin: 'center bottom',
    });
  }
  if (lines.length > 0) {
    gsap.set(lines, { opacity: 0, xPercent: -dir * 120 });
  }

  return {
    play: (tl, position = 0) => {
      if (block) {
        tl.to(
          block,
          { xPercent: 0, duration: 0.35, ease: 'expo.out' },
          position,
        );
      }
      if (text) {
        tl.to(
          text,
          {
            opacity: 1,
            x: 0,
            scale: 1,
            scaleY: 0.92,
            duration: 0.24,
            ease: 'expo.out',
          },
          position,
        ).to(
          text,
          {
            scaleY: 1,
            duration: 0.16,
            ease: 'back.out(1.8)',
          },
          typeof position === 'number' ? position + 0.2 : '>=-0.04',
        );
      }
      lines.forEach((line, idx) => {
        const at = typeof position === 'number' ? position + idx * 0.03 : position;
        tl.fromTo(
          line,
          { opacity: 0.95, xPercent: -dir * 110 },
          {
            opacity: 0,
            xPercent: dir * 220,
            duration: 0.28,
            ease: 'power2.out',
          },
          at,
        );
      });
    },
    finish,
  };
}
