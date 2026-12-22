import gsap from 'gsap';
import { MOTION_CONFIG } from '../../lib/motion';

/** Squashes current letters and fires thin horizontal speed lines (<= 4px) behind the name block before swapping identity. */
export function runIdentityToggleHit(
  nameBlock: HTMLElement,
  speedLayer: HTMLElement | null,
  currentLetters: HTMLSpanElement[],
  onSwap: () => void,
): gsap.core.Timeline {
  const blockRect = nameBlock.getBoundingClientRect();
  const speedLineEls: HTMLSpanElement[] = [];

  if (speedLayer) {
    speedLayer.replaceChildren();
    const blockW = nameBlock.clientWidth || blockRect.width;
    for (let i = 0; i < 6; i += 1) {
      const lineEl = document.createElement('span');
      const widthPx = Math.round(blockW * (0.18 + Math.random() * 0.24));
      lineEl.style.position = 'absolute';
      lineEl.style.left = '0';
      lineEl.style.top = `${(8 + i * 15).toFixed(1)}%`;
      lineEl.style.width = `${widthPx}px`;
      lineEl.style.height = i % 2 === 0 ? '4px' : '2px';
      lineEl.style.backgroundColor = i % 2 === 0 ? '#FF2D87' : '#F4F1EA';
      lineEl.style.pointerEvents = 'none';
      gsap.set(lineEl, { x: -widthPx, willChange: 'transform' });
      speedLayer.appendChild(lineEl);
      speedLineEls.push(lineEl);
    }
  }

  const hitTl = gsap.timeline();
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
        onComplete: () => speedLayer.replaceChildren(),
      },
      0,
    );
  }

  hitTl.call(onSwap, [], MOTION_CONFIG.nameToggle.pressDuration);
  return hitTl;
}
