import { type RefObject, useCallback, useEffect, useRef } from 'react';
import { HERO_FIT_MAX_PX, HERO_FIT_MIN_PX, HERO_LINE_WIDTH_RATIO } from './constants';

interface UseHeroFitRefs {
  sectionRef: RefObject<HTMLElement | null>;
  leftColRef: RefObject<HTMLDivElement | null>;
  lowerRef: RefObject<HTMLDivElement | null>;
  stripRef: RefObject<HTMLDivElement | null>;
  probe1Ref: RefObject<HTMLSpanElement | null>;
  probe2Ref: RefObject<HTMLSpanElement | null>;
  line1Ref: RefObject<HTMLSpanElement | null>;
  line2Ref: RefObject<HTMLSpanElement | null>;
  nameBlockRef: RefObject<HTMLSpanElement | null>;
  nameStackRef: RefObject<HTMLSpanElement | null>;
  twoNoteRef: RefObject<HTMLDivElement | null>;
}

/** Sizes the two-line Hero name from both viewport width and height so header + hero fit on one desktop screen. */
export function useHeroFit(refs: UseHeroFitRefs) {
  const refsRef = useRef(refs);
  refsRef.current = refs;

  const lastSizeRef = useRef<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 0,
    h: typeof window !== 'undefined' ? window.innerHeight : 0,
  });

  const fitHeroLines = useCallback(() => {
    const r = refsRef.current;
    const section = r.sectionRef.current;
    const leftCol = r.leftColRef.current;
    const probe1 = r.probe1Ref.current;
    const probe2 = r.probe2Ref.current;
    const line1 = r.line1Ref.current;
    const line2 = r.line2Ref.current;
    const nameBlock = r.nameBlockRef.current;
    const nameStack = r.nameStackRef.current;
    const twoNote = r.twoNoteRef.current;

    if (!section || !leftCol || !probe1 || !probe2 || !line1 || !line2 || !nameBlock || !nameStack) {
      return;
    }

    const availW = leftCol.clientWidth;
    if (availW <= 0) {
      return;
    }

    const isDesktop = window.innerWidth >= 1024;
    const probe2Width = probe2.offsetWidth;
    if (probe2Width <= 0) {
      return;
    }

    const widthPx = ((availW * HERO_LINE_WIDTH_RATIO) / probe2Width) * 100;
    let targetPx = Math.min(HERO_FIT_MAX_PX, Math.max(HERO_FIT_MIN_PX, widthPx));

    if (isDesktop) {
      const sectionRect = section.getBoundingClientRect();
      const styles = getComputedStyle(section);
      const padY = (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0);
      const stripH = r.stripRef.current?.offsetHeight ?? 40;
      const lowerH = r.lowerRef.current?.offsetHeight ?? 150;
      const gapsReserve = 64;
      const availForName = Math.max(120, sectionRect.height - padY - stripH - lowerH - gapsReserve);
      const heightPx = availForName / (2 * 0.92);
      targetPx = Math.min(targetPx, Math.max(HERO_FIT_MIN_PX, heightPx));
    }

    const rounded = targetPx.toFixed(1);
    line1.style.fontSize = `${rounded}px`;
    line2.style.fontSize = `${rounded}px`;

    nameBlock.style.height = 'auto';
    const lockedHeight = nameStack.offsetHeight;
    if (lockedHeight > 0) {
      nameBlock.style.height = `${lockedHeight}px`;
    }

    if (twoNote && probe1.offsetWidth > 0) {
      const vixWidth = (probe1.offsetWidth / 100) * targetPx;
      const desiredLeft = vixWidth + (availW < 420 ? 12 : 20);
      const maxLeft = Math.max(desiredLeft, availW - twoNote.offsetWidth);
      twoNote.style.left = `${Math.round(Math.min(desiredLeft, maxLeft))}px`;
    }
  }, []);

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
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (nextW === lastSizeRef.current.w && nextH === lastSizeRef.current.h) {
        return;
      }
      lastSizeRef.current = { w: nextW, h: nextH };
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
      resizeTimer = window.setTimeout(() => {
        if (active) {
          fitHeroLines();
        }
      }, 120);
    };

    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      active = false;
      window.removeEventListener('resize', onResize);
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
    };
  }, [fitHeroLines]);

  return fitHeroLines;
}
