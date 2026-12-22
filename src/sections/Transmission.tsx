import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Burst, Stamp } from '../components/marks';
import { CONTACT_EMAIL, SOCIALS, SUBMISSIONS_API_URL } from '../config';
import { HeadingHit } from '../components/HeadingHit';
import { useSectionReveal } from '../lib/motion';
import {
  createSectionParallax,
  pop,
  prepareHeadingHit,
  prepareRevealLines,
  type RevealLinesHandle,
} from '../lib/scroll';
import {
  buildSubmissionPayload,
  INITIAL_FORM_VALUES,
  postSubmission,
  SUBMISSION_LIMITS,
  type SubmissionFieldErrors,
  type SubmissionFormValues,
  type SubmissionKind,
  validateSubmission,
} from '../lib/submissions';

gsap.registerPlugin(ScrollTrigger);

const TABS: Array<{ id: SubmissionKind; label: string }> = [
  { id: 'note', label: 'anonymous note' },
  { id: 'song', label: 'song rec' },
];

export function Transmission() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const headingDriftRef = useRef<HTMLDivElement | null>(null);
  const headingHitRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const burstMarkRef = useRef<HTMLDivElement | null>(null);
  const stampMarkRef = useRef<HTMLDivElement | null>(null);
  const tapeMarkRef = useRef<HTMLDivElement | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const copyTimersRef = useRef<{ discord?: number; email?: number }>({});
  const gridPatternId = useId();
  const statusId = useId();

  const [kind, setKind] = useState<SubmissionKind>('note');
  const [values, setValues] = useState<SubmissionFormValues>(INITIAL_FORM_VALUES);
  const [errors, setErrors] = useState<SubmissionFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState<'idle' | 'sent' | 'error' | 'unavailable'>('idle');
  const [sentStampKey, setSentStampKey] = useState(0);
  const [discordCopied, setDiscordCopied] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);

  useEffect(() => {
    const timers = copyTimersRef.current;
    return () => {
      if (timers.discord) window.clearTimeout(timers.discord);
      if (timers.email) window.clearTimeout(timers.email);
    };
  }, []);

  // Single scrubbed ScrollTrigger for cutting-mat grid, decorative marks, and heading drift
  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    return createSectionParallax(
      root,
      [
        { el: gridRef.current, speed: -0.35, name: 'transmission-grid' },
        { el: burstMarkRef.current, speed: 0.5, name: 'transmission-burst' },
        { el: stampMarkRef.current, speed: 0.7, name: 'transmission-stamp' },
      ],
      {
        start: 'top bottom',
        end: 'bottom bottom',
        scrub: 0.4,
        headingDrift: { el: headingDriftRef.current, dir: -1, px: 40 },
      },
    );
  }, []);

  useSectionReveal(sectionRef, (root) => {
    const sideHeading = root.querySelector<HTMLElement>('[data-transmission-side-heading]');
    const bubble = root.querySelector<HTMLElement>('[data-transmission-bubble]');
    const aside = asideRef.current;
    const burstMark = burstMarkRef.current;
    const stampMark = stampMarkRef.current;
    const tapeMark = tapeMarkRef.current;
    const allPopTargets = [bubble, aside, burstMark, stampMark, tapeMark].filter(
      (el): el is HTMLElement => el !== null,
    );
    const hitHandle = prepareHeadingHit(headingHitRef.current, -1);
    let revealHandles: RevealLinesHandle[] = [];

    return {
      prepare: () => {
        revealHandles = sideHeading
          ? [prepareRevealLines(sideHeading)].filter((h): h is RevealLinesHandle => h !== null)
          : [];
        if (bubble) gsap.set(bubble, { opacity: 0, y: 60 });
        if (aside) gsap.set(aside, { opacity: 0, x: 44 });
        if (burstMark) gsap.set(burstMark, { opacity: 0, x: -44 });
        if (stampMark) gsap.set(stampMark, { opacity: 0, scale: 1.5 });
        if (tapeMark) gsap.set(tapeMark, { opacity: 1, scaleX: 0, transformOrigin: 'left' });
      },
      play: (tl) => {
        hitHandle?.play(tl, 0);
        if (bubble) pop(bubble, 'rise', { timeline: tl, position: 0.16 });
        if (aside) pop(aside, 'slideRight', { timeline: tl, position: 0.24 });
        revealHandles.forEach((h) => h.play(tl, 0.3));
        if (tapeMark) pop(tapeMark, 'wipe', { timeline: tl, position: 0.28 });
        if (burstMark) pop(burstMark, 'slideLeft', { timeline: tl, position: 0.36 });
        if (stampMark) pop(stampMark, 'stamp', { timeline: tl, position: 0.44, duration: 0.14 });
        tl.eventCallback('onComplete', () => {
          gsap.set(allPopTargets, { clearProps: 'willChange' });
        });
      },
      finishInstant: () => {
        hitHandle?.finish();
        revealHandles.forEach((h) => h.finish());
        gsap.set(allPopTargets, {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          scaleX: 1,
          clearProps: 'willChange',
        });
      },
      revert: () => {
        revealHandles.forEach((h) => h.revert());
      },
      isHidden: () =>
        allPopTargets.some((el) => parseFloat(getComputedStyle(el).opacity || '1') < 0.99),
    };
  });

  const updateField = <K extends keyof SubmissionFormValues>(
    field: K,
    value: SubmissionFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (statusTone !== 'idle') {
      setStatusTone('idle');
      setStatusMessage('');
    }
  };

  const selectTab = (nextKind: SubmissionKind, focusTab = false) => {
    setKind(nextKind);
    setErrors({});
    setStatusTone('idle');
    setStatusMessage('');
    if (focusTab) {
      const idx = TABS.findIndex((t) => t.id === nextKind);
      tabRefs.current[idx]?.focus();
    }
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      const nextIdx = (idx + dir + TABS.length) % TABS.length;
      selectTab(TABS[nextIdx].id, true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectTab(TABS[0].id, true);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectTab(TABS[TABS.length - 1].id, true);
    }
  };

  const handleCopy = async (text: string, target: 'discord' | 'email') => {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(text);
      if (target === 'discord') {
        setDiscordCopied(true);
        if (copyTimersRef.current.discord) window.clearTimeout(copyTimersRef.current.discord);
        copyTimersRef.current.discord = window.setTimeout(() => setDiscordCopied(false), 1200);
      } else {
        setEmailCopied(true);
        if (copyTimersRef.current.email) window.clearTimeout(copyTimersRef.current.email);
        copyTimersRef.current.email = window.setTimeout(() => setEmailCopied(false), 1200);
      }
    } catch {
      setStatusTone('error');
      setStatusMessage('could not copy to clipboard');
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const payload = buildSubmissionPayload(kind, values);

    // Honeypot: pretend success without calling the API.
    if (payload.website.length > 0) {
      setErrors({});
      setValues(INITIAL_FORM_VALUES);
      setStatusTone('sent');
      setStatusMessage('sent anonymously to Discord');
      setSentStampKey((k) => k + 1);
      return;
    }

    const validationErrors = validateSubmission(kind, values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatusTone('error');
      setStatusMessage('check the highlighted fields');
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    setStatusTone('idle');
    setStatusMessage('');

    const outcome = await postSubmission(SUBMISSIONS_API_URL, payload);
    setIsSubmitting(false);

    if (outcome.status === 'sent') {
      setValues(INITIAL_FORM_VALUES);
      setStatusTone('sent');
      setStatusMessage(outcome.message);
      setSentStampKey((k) => k + 1);
      return;
    }

    setStatusTone(outcome.status);
    setStatusMessage(outcome.message);
  };

  const activeNoteCount = values.message.length;

  return (
    <section
      id="transmission"
      ref={sectionRef}
      aria-labelledby="transmission-heading"
      className="relative overflow-clip scroll-mt-12 bg-paper pb-16 pt-0 text-ink lg:pb-24"
    >
      {/* Static 6px flat checkerboard accent strip */}
      <div
        aria-hidden="true"
        data-transmission-checkerboard=""
        className="checkerboard h-[6px] w-full"
        style={{ '--checker-size': '3px', '--checker-a': '#0A0A0F', '--checker-b': '#FF2D87' } as React.CSSProperties}
      />
      {/* Static 32px cutting-mat grid via SVG pattern (oversized vertically for parallax travel) */}
      <div
        ref={gridRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 -bottom-24"
      >
        <svg
          className="h-full w-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id={gridPatternId} width="32" height="32" patternUnits="userSpaceOnUse">
              <path
                d="M 32 0 L 0 0 0 32"
                fill="none"
                stroke="rgba(10, 10, 15, 0.08)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${gridPatternId})`} />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-[1344px] px-4 pt-16 sm:px-8 lg:px-12 lg:pt-24">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6 lg:mb-12">
          <HeadingHit
            driftRef={headingDriftRef}
            hitRef={headingHitRef}
            blockClassName="bg-pink"
            lineClassName="bg-ink"
          >
            <h2
              id="transmission-heading"
              data-transmission-heading=""
              className="hud-display text-left text-[clamp(3.2rem,12vw,9.5rem)] text-ink"
            >
              TRANSMISSION
            </h2>
          </HeadingHit>

          <div className="hidden items-center gap-6 pb-2 lg:flex">
            <div
              ref={burstMarkRef}
              aria-hidden="true"
              data-transmission-mark="burst"
              data-transmission-sticker=""
              className="pointer-events-none inline-flex text-pink"
            >
              <div className="rotate-[-5deg]">
                <Burst size={30} />
              </div>
            </div>
            <div
              ref={stampMarkRef}
              aria-hidden="true"
              data-transmission-mark="stamp"
              data-transmission-sticker=""
              className="pointer-events-none text-purple"
            >
              <div className="rotate-[6deg]">
                <Stamp text="OPEN LINE • ANON • DROP A NOTE • " size={96} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left column: tabs + speech bubble form */}
          <div className="lg:col-span-8">
            <div
              role="tablist"
              aria-label="Message type"
              className="mb-6 flex flex-wrap items-center gap-3"
            >
              {TABS.map((tab, index) => {
                const selected = kind === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`transmission-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`transmission-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`min-h-[44px] border-[3px] border-ink px-4 py-2 font-sans text-[14px] font-semibold uppercase tracking-[0.02em] cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2 ${
                      selected
                        ? 'bg-ink text-paper'
                        : 'bg-paper text-ink hover:bg-pink hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <form
              noValidate
              onSubmit={handleSubmit}
              data-transmission-bubble=""
              className="relative"
            >
              {/* Static tape strip pinned to top edge of bubble */}
              <div
                ref={tapeMarkRef}
                aria-hidden="true"
                data-transmission-mark="tape"
                data-transmission-sticker=""
                className="pointer-events-none absolute -top-3 right-8 z-20"
              >
                <div className="transmission-tape h-6 w-24 rotate-[-3deg] border border-ink/25" />
              </div>

              {/* Upright speech bubble with 3px ink border */}
              <div className="relative border-[3px] border-ink bg-paper p-5 sm:p-7">
                {/* Hidden honeypot field */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label htmlFor="transmission-website">Website</label>
                  <input
                    id="transmission-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={values.website}
                    onChange={(e) => updateField('website', e.target.value)}
                  />
                </div>

                {kind === 'note' ? (
                  <div
                    id="transmission-panel-note"
                    role="tabpanel"
                    aria-labelledby="transmission-tab-note"
                  >
                    <div className="mb-2 flex items-baseline justify-between gap-4">
                      <label
                        htmlFor="transmission-note"
                        className="font-sans text-[15px] font-semibold text-ink"
                      >
                        Your note
                      </label>
                      <span
                        data-transmission-counter=""
                        className="font-mono text-[13px] font-medium text-ink"
                      >
                        {activeNoteCount} / {SUBMISSION_LIMITS.noteMax}
                      </span>
                    </div>
                    <textarea
                      id="transmission-note"
                      name="message"
                      rows={5}
                      value={values.message}
                      onChange={(e) => updateField('message', e.target.value)}
                      aria-invalid={errors.message ? 'true' : undefined}
                      aria-describedby={errors.message ? 'transmission-note-error' : undefined}
                      className="w-full resize-y border-[2px] border-ink bg-paper p-3 font-sans text-[16px] font-medium text-ink placeholder:text-ink/50 focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                      placeholder="say whatever, it stays anonymous"
                    />
                    {errors.message && (
                      <p
                        id="transmission-note-error"
                        data-transmission-error="message"
                        className="mt-2 border-l-[3px] border-pink pl-2 font-sans text-[14px] font-semibold text-ink"
                      >
                        {errors.message}
                      </p>
                    )}
                  </div>
                ) : (
                  <div
                    id="transmission-panel-song"
                    role="tabpanel"
                    aria-labelledby="transmission-tab-song"
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                  >
                    <div>
                      <label
                        htmlFor="transmission-song-title"
                        className="mb-1.5 block font-sans text-[15px] font-semibold text-ink"
                      >
                        Song title
                      </label>
                      <input
                        id="transmission-song-title"
                        name="songTitle"
                        type="text"
                        value={values.songTitle}
                        onChange={(e) => updateField('songTitle', e.target.value)}
                        aria-invalid={errors.songTitle ? 'true' : undefined}
                        aria-describedby={
                          errors.songTitle ? 'transmission-song-title-error' : undefined
                        }
                        className="w-full border-[2px] border-ink bg-paper px-3 py-2 font-sans text-[15px] font-medium text-ink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                      />
                      {errors.songTitle && (
                        <p
                          id="transmission-song-title-error"
                          data-transmission-error="songTitle"
                          className="mt-1.5 border-l-[3px] border-pink pl-2 font-sans text-[14px] font-semibold text-ink"
                        >
                          {errors.songTitle}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="transmission-artist"
                        className="mb-1.5 block font-sans text-[15px] font-semibold text-ink"
                      >
                        Artist
                      </label>
                      <input
                        id="transmission-artist"
                        name="artist"
                        type="text"
                        value={values.artist}
                        onChange={(e) => updateField('artist', e.target.value)}
                        aria-invalid={errors.artist ? 'true' : undefined}
                        aria-describedby={errors.artist ? 'transmission-artist-error' : undefined}
                        className="w-full border-[2px] border-ink bg-paper px-3 py-2 font-sans text-[15px] font-medium text-ink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                      />
                      {errors.artist && (
                        <p
                          id="transmission-artist-error"
                          data-transmission-error="artist"
                          className="mt-1.5 border-l-[3px] border-pink pl-2 font-sans text-[14px] font-semibold text-ink"
                        >
                          {errors.artist}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="transmission-link"
                        className="mb-1.5 block font-sans text-[15px] font-semibold text-ink"
                      >
                        Track link (optional)
                      </label>
                      <input
                        id="transmission-link"
                        name="link"
                        type="url"
                        value={values.link}
                        onChange={(e) => updateField('link', e.target.value)}
                        aria-invalid={errors.link ? 'true' : undefined}
                        aria-describedby={errors.link ? 'transmission-link-error' : undefined}
                        className="w-full border-[2px] border-ink bg-paper px-3 py-2 font-sans text-[15px] font-medium text-ink placeholder:text-ink/50 focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                        placeholder="https://"
                      />
                      {errors.link && (
                        <p
                          id="transmission-link-error"
                          data-transmission-error="link"
                          className="mt-1.5 border-l-[3px] border-pink pl-2 font-sans text-[14px] font-semibold text-ink"
                        >
                          {errors.link}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <div className="mb-1.5 flex items-baseline justify-between gap-4">
                        <label
                          htmlFor="transmission-song-message"
                          className="font-sans text-[15px] font-semibold text-ink"
                        >
                          Message (optional)
                        </label>
                        <span className="font-mono text-[13px] font-medium text-ink">
                          {values.message.length} / {SUBMISSION_LIMITS.songMessageMax}
                        </span>
                      </div>
                      <textarea
                        id="transmission-song-message"
                        name="message"
                        rows={3}
                        value={values.message}
                        onChange={(e) => updateField('message', e.target.value)}
                        aria-invalid={errors.message ? 'true' : undefined}
                        aria-describedby={
                          errors.message ? 'transmission-song-message-error' : undefined
                        }
                        className="w-full resize-y border-[2px] border-ink bg-paper p-3 font-sans text-[15px] font-medium text-ink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                      />
                      {errors.message && (
                        <p
                          id="transmission-song-message-error"
                          data-transmission-error="message"
                          className="mt-1.5 border-l-[3px] border-pink pl-2 font-sans text-[14px] font-semibold text-ink"
                        >
                          {errors.message}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Bottom row: note hint + send sticker button */}
                <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-mono text-[13px] font-medium text-ink/80">
                    goes straight to my Discord
                  </p>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    data-transmission-send=""
                    className="inline-flex min-h-[44px] items-center gap-2 border-[3px] border-ink bg-pink px-5 py-2.5 font-sans text-[15px] font-semibold uppercase tracking-[0.02em] text-ink transition-transform duration-100 hover:-translate-y-[2px] active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-3"
                  >
                    <Burst size={18} />
                    <span>{isSubmitting ? 'sending' : 'send'}</span>
                  </button>
                </div>

                {/* Live status region + SENT stamp clear of inputs and counter */}
                <div className="mt-4 flex min-h-[2rem] flex-wrap items-center justify-between gap-4">
                  <p
                    id={statusId}
                    role="status"
                    aria-live="polite"
                    data-transmission-status=""
                    className={`font-sans text-[14px] font-semibold ${
                      statusTone === 'error' || statusTone === 'unavailable'
                        ? 'border-l-[3px] border-pink pl-2 text-ink'
                        : statusTone === 'sent'
                          ? 'text-ink'
                          : 'text-ink/70'
                    }`}
                  >
                    {statusMessage}
                  </p>

                  {statusTone === 'sent' && sentStampKey > 0 && (
                    <div
                      key={sentStampKey}
                      aria-hidden="true"
                      data-transmission-mark="sent-stamp"
                      className="transmission-sent-stamp pointer-events-none shrink-0 text-pink"
                    >
                      <Stamp text="SENT • SENT • SENT • " size={64} />
                    </div>
                  )}
                </div>
              </div>
            </form>
          </div>

          {/* Right column: contact sticker */}
          <aside
            ref={asideRef}
            aria-label="Direct links"
            className="border-[3px] border-ink bg-ink p-6 text-paper lg:col-span-4 lg:mt-[54px]"
          >
            <h3 data-transmission-side-heading="" className="hud-display mb-5 text-[2.2rem] text-paper">FIND ME</h3>

            <ul className="space-y-4 font-sans text-[15px] font-medium">
              <li className="flex items-center justify-between gap-3 border-b border-paper/20 pb-3">
                <a
                  href={SOCIALS.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center text-paper underline underline-offset-4 hover:text-pink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  Instagram
                </a>
                <span className="font-mono text-[13px] text-paper-dim">@fearfourever</span>
              </li>

              <li className="flex items-center justify-between gap-3 border-b border-paper/20 pb-3">
                <a
                  href={SOCIALS.tiktok}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center text-paper underline underline-offset-4 hover:text-pink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  TikTok
                </a>
                <span className="font-mono text-[13px] text-paper-dim">@numaiambere</span>
              </li>

              <li className="flex items-center justify-between gap-3 border-b border-paper/20 pb-3">
                <a
                  href={SOCIALS.discordServer}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center text-paper underline underline-offset-4 hover:text-cyan focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  Discord server
                </a>
                <span className="font-mono text-[13px] text-paper-dim">invite</span>
              </li>

              <li className="flex items-center justify-between gap-3 border-b border-paper/20 pb-3">
                <span className="text-paper">Discord</span>
                <button
                  type="button"
                  onClick={() => handleCopy(SOCIALS.discordHandle, 'discord')}
                  aria-label={`Copy Discord handle ${SOCIALS.discordHandle}`}
                  data-copy-discord=""
                  className="min-h-[44px] border-2 border-paper bg-ink px-3 py-1 font-mono text-[13px] font-medium text-paper hover:border-cyan hover:text-cyan cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  {discordCopied ? 'copied' : SOCIALS.discordHandle}
                </button>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="inline-flex min-h-[44px] items-center break-all text-paper underline underline-offset-4 hover:text-pink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  {CONTACT_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(CONTACT_EMAIL, 'email')}
                  aria-label={`Copy email address ${CONTACT_EMAIL}`}
                  data-copy-email=""
                  className="min-h-[44px] border-2 border-paper bg-ink px-3 py-1 font-mono text-[13px] font-medium text-paper hover:border-pink hover:text-pink cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  {emailCopied ? 'copied' : 'copy'}
                </button>
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}
