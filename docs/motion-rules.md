# Scroll Motion Rules

## Variants by Element Type
- Headings and multi-line text blocks: `revealLines` (masked line split with descender padding, `yPercent: 105 -> 0`, `60 ms` stagger, `0.6 s expo.out`, revert split on finish).
- Taskbars and top bars: `pop(el, 'drop')` (`y: -40 -> 0`, `back.out(1.6)`).
- Alternating list rows and side elements: `pop(el, 'slideLeft')` and `pop(el, 'slideRight')` (`x: ±44 -> 0`, `expo.out`).
- Focal cards and podium bubbles: `pop(el, 'rise')` (`y: 60 -> 0`, `expo.out`).
- Circular stamps and corner marks: `pop(el, 'stamp')` (`scale: 1.5 -> 1`, `140 ms`, no overshoot).
- Horizontal bars, strips, and edge dividers: `pop(el, 'wipe')` (`scaleX: 0 -> 1` from left, `expo.out`).

## Composition & Layering
- Two neighbouring blocks never share the same entrance variant.
- Every scrolled section has at least three speed layers using signed viewport-height pixel travel (`travel = speed * 0.14 * window.innerHeight` each direction, `invalidateOnRefresh: true`): negative speeds drift up (backgrounds) and positive speeds drift down (foreground marks).
- `parallax` applies to decorative layers only, never to text blocks or buttons. Amplitude is halved on coarse pointers and disabled under `prefers-reduced-motion`.

## Performance & Safety
- Animate `transform` and `opacity` only; never animate layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`).
- Use one scrubbed timeline and one `ScrollTrigger` per section for all its parallax layers, plus at most one entrance `ScrollTrigger` per scrolled section (at most `16` ScrollTriggers across the entire page).
- Set `will-change: transform` only while scrolling inside the active section (at most `8` elements per section); clear on scroll idle and on section leave.
- No custom `requestAnimationFrame` loops for scroll motion.
- Debounce `ScrollTrigger.refresh()` after fonts and images finish loading; use function-based parallax values with `invalidateOnRefresh` instead of rebuilding timelines on resize.
- Never use mount-time reveal timers. Every section uses the shared `useSectionReveal` hook: trigger at `top 75%` (also on header link clicks), instant only if already entirely above the viewport at load or under `prefers-reduced-motion`, and an `IntersectionObserver` safety net that forces final state only after an element has been on screen for `1.5 s` and is still hidden.
