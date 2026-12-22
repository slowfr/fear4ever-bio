import { type MutableRefObject, type RefObject, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotionNow } from '../../lib/motion';

interface UseHeroEntranceRefs {
  vixSlamRef: RefObject<HTMLSpanElement | null>;
  twoNoteRef: RefObject<HTMLDivElement | null>;
  twoArrowPathRef: RefObject<SVGPathElement | null>;
  twoPopRef: RefObject<HTMLSpanElement | null>;
  poweredSlamRef: RefObject<HTMLSpanElement | null>;
  line2Ref: RefObject<HTMLSpanElement | null>;
  colorFieldRef: RefObject<HTMLDivElement | null>;
  photoRevealRef: RefObject<HTMLDivElement | null>;
  stripRef: RefObject<HTMLDivElement | null>;
  bioRef: RefObject<HTMLParagraphElement | null>;
  photosBtnRef: RefObject<HTMLAnchorElement | null>;
  playlistBtnRef: RefObject<HTMLAnchorElement | null>;
  stampEntranceRef: RefObject<HTMLDivElement | null>;
  presenceWrapRef: RefObject<HTMLDivElement | null>;
  entranceTlRef: MutableRefObject<gsap.core.Timeline | null>;
}

/** Beat-by-beat Hero entrance (< 1.6s, zero full-screen flash), skips to end on first user input. */
export function useHeroEntrance(initialRefs: UseHeroEntranceRefs) {
  const refsRef = useRef(initialRefs);
  refsRef.current = initialRefs;

  useLayoutEffect(() => {
    const refs = refsRef.current;
    const vixSlam = refs.vixSlamRef.current;
    const twoNote = refs.twoNoteRef.current;
    const twoArrowPath = refs.twoArrowPathRef.current;
    const twoPop = refs.twoPopRef.current;
    const poweredSlam = refs.poweredSlamRef.current;
    const colorField = refs.colorFieldRef.current;
    const photoReveal = refs.photoRevealRef.current;
    const strip = refs.stripRef.current;
    const bio = refs.bioRef.current;
    const photosBtn = refs.photosBtnRef.current;
    const playlistBtn = refs.playlistBtnRef.current;
    const stampEl = refs.stampEntranceRef.current;
    const presence = refs.presenceWrapRef.current;

    if (!vixSlam || !strip || !bio || !photosBtn || !playlistBtn || !presence) {
      return;
    }

    const poweredTarget = poweredSlam ?? refs.line2Ref.current;
    const allResetEls = [
      vixSlam,
      strip,
      bio,
      photosBtn,
      playlistBtn,
      presence,
      ...(poweredTarget ? [poweredTarget] : []),
      ...(twoPop ? [twoPop] : []),
      ...(twoNote ? [twoNote] : []),
      ...(colorField ? [colorField] : []),
      ...(photoReveal ? [photoReveal] : []),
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

    gsap.set(vixSlam, { opacity: 0, x: -vwOffset, scale: 1.12, willChange: 'transform, opacity' });
    if (twoNote) gsap.set(twoNote, { opacity: 0, y: -8, willChange: 'transform, opacity' });
    if (twoArrowPath) {
      const len = twoArrowPath.getTotalLength() || 60;
      gsap.set(twoArrowPath, { strokeDasharray: len, strokeDashoffset: len });
    }
    if (twoPop) gsap.set(twoPop, { opacity: 0, scale: 1.6, willChange: 'transform, opacity' });
    if (poweredTarget) {
      gsap.set(poweredTarget, { opacity: 0, x: vwOffset, willChange: 'transform, opacity' });
    }
    if (colorField) {
      gsap.set(colorField, { opacity: 0, xPercent: 14, willChange: 'transform, opacity' });
    }
    if (photoReveal) {
      gsap.set(photoReveal, { opacity: 0, scale: 1.06, willChange: 'transform, opacity' });
    }
    gsap.set(strip, { opacity: 1, xPercent: -104, willChange: 'transform' });
    gsap.set([bio, photosBtn, playlistBtn], { opacity: 0, x: -20, willChange: 'transform, opacity' });
    if (stampEl) {
      gsap.set(stampEl, { opacity: 0, scale: 1.45, rotation: -10, willChange: 'transform, opacity' });
    }
    gsap.set(presence, { opacity: 0, y: 22, willChange: 'transform, opacity' });

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(allResetEls, { clearProps: 'willChange' });
      },
    });
    refs.entranceTlRef.current = tl;

    // 0.00s: VIX slams in from left
    tl.to(vixSlam, { opacity: 1, x: 0, duration: 0.36, ease: 'expo.out' }, 0)
      .to(vixSlam, { scale: 0.985, duration: 0.28, ease: 'expo.out' }, 0)
      .to(vixSlam, { scale: 1, duration: 0.08, ease: 'power2.out' }, 0.28);

    // 0.44s (after short pause): "2 = too" note + arrow draws down at 2
    if (twoNote) {
      tl.to(twoNote, { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.44);
    }
    if (twoArrowPath) {
      tl.to(twoArrowPath, { strokeDashoffset: 0, duration: 0.26, ease: 'power2.out' }, 0.44);
    }

    // 0.50s: pink "2" pops a beat before POWERED
    if (twoPop) {
      tl.to(twoPop, { opacity: 1, scale: 1, duration: 0.28, ease: 'back.out(2.1)' }, 0.5);
    }

    // 0.58s: POWERED slams in from right
    if (poweredTarget) {
      tl.to(poweredTarget, { opacity: 1, x: 0, duration: 0.42, ease: 'expo.out' }, 0.58);
    }

    // 0.72s: purple/pink colour field slides in; 0.80s (80ms later): photo reveals
    if (colorField) {
      tl.to(colorField, { opacity: 1, xPercent: 0, duration: 0.42, ease: 'expo.out' }, 0.72);
    }
    if (photoReveal) {
      tl.to(photoReveal, { opacity: 1, scale: 1, duration: 0.4, ease: 'expo.out' }, 0.8);
    }

    // 0.90s: strip wipes, bio & buttons slide in
    tl.to(strip, { xPercent: 0, duration: 0.36, ease: 'expo.out' }, 0.9).to(
      [bio, photosBtn, playlistBtn],
      { opacity: 1, x: 0, duration: 0.32, stagger: 0.05, ease: 'power4.out' },
      0.92,
    );

    // 1.18s: stamp thumps onto photo block; 1.22s: presence card lands (~1.52s total)
    if (stampEl) {
      tl.to(
        stampEl,
        { opacity: 1, scale: 1, rotation: 0, duration: 0.2, ease: 'back.out(1.7)' },
        1.18,
      );
    }
    tl.to(presence, { opacity: 1, y: 0, duration: 0.3, ease: 'back.out(1.4)' }, 1.22);

    const skipEntrance = () => {
      if (refs.entranceTlRef.current && refs.entranceTlRef.current.progress() < 1) {
        refs.entranceTlRef.current.progress(1);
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
      refs.entranceTlRef.current = null;
    };
  }, []);
}
