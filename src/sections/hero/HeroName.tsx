import { type MutableRefObject, type RefObject } from 'react';
import { type Identity, IDENTITY_LINES } from './constants';

interface HeroNameProps {
  identity: Identity;
  twoBright: boolean;
  probe1Ref: RefObject<HTMLSpanElement | null>;
  probe2Ref: RefObject<HTMLSpanElement | null>;
  nameBlockRef: RefObject<HTMLSpanElement | null>;
  nameStackRef: RefObject<HTMLSpanElement | null>;
  speedLinesLayerRef: RefObject<HTMLSpanElement | null>;
  line1ScrollRef: RefObject<HTMLSpanElement | null>;
  line2ScrollRef: RefObject<HTMLSpanElement | null>;
  line1ParallaxRef: RefObject<HTMLSpanElement | null>;
  line2ParallaxRef: RefObject<HTMLSpanElement | null>;
  line1Ref: RefObject<HTMLSpanElement | null>;
  line2Ref: RefObject<HTMLSpanElement | null>;
  vixSlamRef: RefObject<HTMLSpanElement | null>;
  poweredSlamRef: RefObject<HTMLSpanElement | null>;
  twoPopRef: RefObject<HTMLSpanElement | null>;
  twoJumpRef: RefObject<HTMLSpanElement | null>;
  twoNoteRef: RefObject<HTMLDivElement | null>;
  twoArrowPathRef: RefObject<SVGPathElement | null>;
  letterRefs: MutableRefObject<(HTMLSpanElement | null)[]>;
  onToggle: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onPointerEnter: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
}

/** Stacked two-line clickable name: VIX / 2POWERED (pink 2 on line 2) <-> SLOW / FRAMES, no wipe bar. */
export function HeroName({
  identity,
  twoBright,
  probe1Ref,
  probe2Ref,
  nameBlockRef,
  nameStackRef,
  speedLinesLayerRef,
  line1ScrollRef,
  line2ScrollRef,
  line1ParallaxRef,
  line2ParallaxRef,
  line1Ref,
  line2Ref,
  vixSlamRef,
  poweredSlamRef,
  twoPopRef,
  twoJumpRef,
  twoNoteRef,
  twoArrowPathRef,
  letterRefs,
  onToggle,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onFocus,
  onBlur,
}: HeroNameProps) {
  const chars = IDENTITY_LINES[identity];
  const ariaLabel =
    identity === 'vix2powered'
      ? 'vix2powered, switch to slowframes'
      : 'slowframes, switch to vix2powered';

  return (
    <div className="relative w-full">
      {/* Mark 1 of 3: "2 = too" note beside VIX with short arrow pointing down toward line 2 */}
      <div
        ref={twoNoteRef}
        data-hero-mark="two-note"
        aria-hidden="true"
        className={`pointer-events-none absolute top-[18%] sm:top-[22%] z-[5] inline-flex flex-col items-start transition-colors duration-200 ${
          identity !== 'vix2powered' ? 'invisible' : twoBright ? 'text-pink' : 'text-paper'
        }`}
      >
        <span className="font-mono text-[12px] sm:text-[14px] font-bold tracking-[0.02em] whitespace-nowrap">
          2 = too
        </span>
        <svg
          width="34"
          height="32"
          viewBox="0 0 34 32"
          fill="none"
          className="ml-1 mt-0.5 block overflow-visible"
        >
          <path
            ref={twoArrowPathRef}
            d="M24 2 C 22 14, 14 22, 4 29 M4 29 L6 19 M4 29 L14 28"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h1 className="relative m-0">
        {/* Hidden reference probes so both identities lock to VIX / 2POWERED size */}
        <span
          aria-hidden="true"
          className="pointer-events-none invisible absolute left-0 top-0 -z-10 select-none"
        >
          <span
            ref={probe1Ref}
            style={{ fontSize: '100px' }}
            className="hud-display inline-block leading-[0.86] whitespace-nowrap"
          >
            VIX
          </span>
          <span
            ref={probe2Ref}
            style={{ fontSize: '100px' }}
            className="hud-display inline-block leading-[0.86] whitespace-nowrap"
          >
            2POWERED
          </span>
        </span>

        <button
          type="button"
          onClick={onToggle}
          onPointerEnter={onPointerEnter}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          onFocus={onFocus}
          onBlur={onBlur}
          aria-label={ariaLabel}
          className="group block w-full text-left cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-6"
        >
          <span ref={nameBlockRef} className="relative block">
            {/* Thin horizontal speed lines (<= 4px) behind letters during identity toggle */}
            <span
              ref={speedLinesLayerRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
            />

            <span ref={nameStackRef} aria-hidden="true" className="relative z-10 block">
              <span className="block">
                <span ref={line1ScrollRef} className="block">
                  <span ref={line1ParallaxRef} className="block">
                    <span className="hud-mask-pad block">
                      <span
                        ref={line1Ref}
                        className="block hud-display text-paper leading-[0.86] text-[clamp(4.5rem,20vw,15rem)] origin-left whitespace-nowrap"
                      >
                        <span ref={vixSlamRef} className="inline-block">
                          {chars.line1.map((char, idx) => (
                            <span
                              key={`${identity}-l1-${idx}`}
                              ref={(el) => {
                                letterRefs.current[idx] = el;
                              }}
                              data-hero-letter="true"
                              data-hero-line="0"
                              data-hero-idx={idx}
                              aria-hidden="true"
                              className="inline-block origin-bottom"
                            >
                              {char}
                            </span>
                          ))}
                        </span>
                      </span>
                    </span>
                  </span>
                </span>
              </span>

              <span className="block">
                <span ref={line2ScrollRef} className="block">
                  <span ref={line2ParallaxRef} className="block">
                    <span className="hud-mask-pad block">
                      <span
                        ref={line2Ref}
                        className="block hud-display text-paper leading-[0.86] text-[clamp(4rem,16vw,15rem)] origin-left whitespace-nowrap"
                      >
                        {identity === 'vix2powered' ? (
                          <>
                            <span ref={twoPopRef} className="inline-block">
                              <span ref={twoJumpRef} className="inline-block">
                                <span
                                  ref={(el) => {
                                    letterRefs.current[chars.line1.length] = el;
                                  }}
                                  data-hero-letter="true"
                                  data-hero-line="1"
                                  data-hero-idx={0}
                                  data-hero-two="true"
                                  aria-hidden="true"
                                  className="inline-block origin-bottom text-pink"
                                >
                                  {chars.line2[0]}
                                </span>
                              </span>
                            </span>
                            <span ref={poweredSlamRef} className="inline-block">
                              {chars.line2.slice(1).map((char, idx) => {
                                const lineIdx = idx + 1;
                                const flatIdx = chars.line1.length + lineIdx;
                                return (
                                  <span
                                    key={`${identity}-l2-${lineIdx}`}
                                    ref={(el) => {
                                      letterRefs.current[flatIdx] = el;
                                    }}
                                    data-hero-letter="true"
                                    data-hero-line="1"
                                    data-hero-idx={lineIdx}
                                    aria-hidden="true"
                                    className="inline-block origin-bottom"
                                  >
                                    {char}
                                  </span>
                                );
                              })}
                            </span>
                          </>
                        ) : (
                          <span ref={poweredSlamRef} className="inline-block">
                            {chars.line2.map((char, idx) => {
                              const flatIdx = chars.line1.length + idx;
                              return (
                                <span
                                  key={`${identity}-l2-${idx}`}
                                  ref={(el) => {
                                    letterRefs.current[flatIdx] = el;
                                  }}
                                  data-hero-letter="true"
                                  data-hero-line="1"
                                  data-hero-idx={idx}
                                  aria-hidden="true"
                                  className="inline-block origin-bottom"
                                >
                                  {char}
                                </span>
                              );
                            })}
                          </span>
                        )}
                      </span>
                    </span>
                  </span>
                </span>
              </span>
            </span>
          </span>
        </button>
      </h1>
    </div>
  );
}
