import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Annotation, Burst, Stamp } from '../components/marks';
import { CONTACT_EMAIL, SOCIALS, SUBMISSIONS_API_URL } from '../config';
import { prefersReducedMotionNow } from '../lib/motion';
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

  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const heading = root.querySelector<HTMLElement>('[data-transmission-heading]');
    const bubble = root.querySelector<HTMLElement>('[data-transmission-bubble]');
    const stickers = Array.from(
      root.querySelectorAll<HTMLElement>('[data-transmission-sticker]'),
    );
    const allTargets = [heading, bubble, ...stickers].filter(Boolean) as HTMLElement[];

    const setFinal = () => {
      gsap.set(allTargets, {
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        clearProps: 'willChange',
      });
    };

    if (prefersReducedMotionNow()) {
      setFinal();
      return;
    }

    const rect = root.getBoundingClientRect();
    const alreadyInOrPast = rect.top <= window.innerHeight * 0.88;
    const isHashTarget = window.location.hash === '#transmission';
    if (alreadyInOrPast || isHashTarget) {
      setFinal();
      return;
    }

    if (heading) {
      gsap.set(heading, { opacity: 0, x: -24, willChange: 'transform, opacity' });
    }
    if (bubble) {
      gsap.set(bubble, { opacity: 0, scale: 0.94, willChange: 'transform, opacity' });
    }
    if (stickers.length > 0) {
      gsap.set(stickers, { opacity: 0, scale: 0.84, willChange: 'transform, opacity' });
    }

    let revealed = false;
    let tl: gsap.core.Timeline | null = null;
    let fallbackTimer: number | null = null;

    const reveal = (instant: boolean) => {
      if (revealed) return;
      revealed = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (instant) {
        setFinal();
        return;
      }

      tl = gsap.timeline({
        onComplete: () => {
          gsap.set(allTargets, { clearProps: 'willChange' });
        },
      });

      if (heading) {
        tl.to(heading, { opacity: 1, x: 0, duration: 0.42, ease: 'expo.out' }, 0);
      }
      if (bubble) {
        tl.to(bubble, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.6)' }, 0.14);
      }
      if (stickers.length > 0) {
        tl.to(
          stickers,
          { opacity: 1, scale: 1, duration: 0.28, stagger: 0.08, ease: 'back.out(1.6)' },
          0.38,
        );
      }
    };

    const trigger = ScrollTrigger.create({
      trigger: root,
      start: 'top 78%',
      once: true,
      onEnter: () => reveal(false),
      onLeave: () => reveal(true),
      onEnterBack: () => reveal(true),
    });

    fallbackTimer = window.setTimeout(() => {
      reveal(true);
    }, 1500);

    return () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      trigger.kill();
      tl?.kill();
    };
  }, []);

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
      className="relative overflow-x-clip bg-paper px-4 py-16 text-ink sm:px-8 lg:px-12 lg:py-24"
    >
      {/* Static 32px cutting-mat grid via SVG pattern (zero CSS gradients) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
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

      <div className="relative z-10 mx-auto max-w-[1344px]">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6 lg:mb-12">
          <h2
            id="transmission-heading"
            data-transmission-heading=""
            className="hud-display text-left text-[clamp(3.2rem,12vw,9.5rem)] text-ink"
          >
            TRANSMISSION
          </h2>

          <div className="hidden items-center gap-6 pb-2 lg:flex">
            <span
              aria-hidden="true"
              data-transmission-mark="burst"
              data-transmission-sticker=""
              className="pointer-events-none inline-flex rotate-[-5deg] text-pink"
            >
              <Burst size={30} />
            </span>
            <div
              aria-hidden="true"
              data-transmission-mark="stamp"
              data-transmission-sticker=""
              className="pointer-events-none rotate-[6deg] text-purple"
            >
              <Stamp text="OPEN LINE • ANON • DROP A NOTE • " size={96} />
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
                    className={`border-[3px] border-ink px-4 py-2 font-sans text-[14px] font-semibold uppercase tracking-[0.02em] cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2 ${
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
                aria-hidden="true"
                data-transmission-mark="tape"
                data-transmission-sticker=""
                className="transmission-tape pointer-events-none absolute -top-3 left-8 z-20 h-6 w-24 rotate-[-3deg] border border-ink/25"
              />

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

                {/* Bottom row: annotation + send sticker button */}
                <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div
                    data-transmission-mark="annotation"
                    className="pointer-events-none flex items-center text-ink"
                  >
                    <span className="inline-flex sm:hidden">
                      <Annotation
                        text="goes straight to my Discord"
                        arrow
                        arrowSide="right"
                        arrowAngle={90}
                        arrowLength={26}
                        rotation={-3}
                      />
                    </span>
                    <span className="hidden sm:inline-flex">
                      <Annotation
                        text="goes straight to my Discord"
                        arrow
                        arrowSide="right"
                        arrowLength={34}
                        rotation={-3}
                      />
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    data-transmission-send=""
                    className="inline-flex items-center gap-2 border-[3px] border-ink bg-pink px-5 py-2.5 font-sans text-[15px] font-semibold uppercase tracking-[0.02em] text-ink transition-transform duration-100 hover:-translate-y-[2px] active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-3"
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

              {/* Static triangular speech bubble tail aligned flush with bottom border */}
              <svg
                aria-hidden="true"
                width="36"
                height="24"
                viewBox="0 0 36 24"
                fill="none"
                className="relative -mt-[3px] ml-10 block"
              >
                <path d="M2 0 L18 21 L34 0" fill="#F4F1EA" />
                <path d="M2 0 L18 21 L34 0" stroke="#0A0A0F" strokeWidth="3" />
              </svg>
            </form>
          </div>

          {/* Right column: contact sticker */}
          <aside
            aria-label="Direct links"
            className="border-[3px] border-ink bg-ink p-6 text-paper lg:col-span-4 lg:mt-[54px]"
          >
            <h3 className="hud-display mb-5 text-[2.2rem] text-paper">FIND ME</h3>

            <ul className="space-y-4 font-sans text-[15px] font-medium">
              <li className="flex items-center justify-between gap-3 border-b border-paper/20 pb-3">
                <a
                  href={SOCIALS.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="text-paper underline underline-offset-4 hover:text-pink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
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
                  className="text-paper underline underline-offset-4 hover:text-pink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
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
                  className="text-paper underline underline-offset-4 hover:text-cyan focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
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
                  className="border-2 border-paper bg-ink px-2.5 py-1 font-mono text-[13px] font-medium text-paper hover:border-cyan hover:text-cyan cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  {discordCopied ? 'copied' : SOCIALS.discordHandle}
                </button>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="break-all text-paper underline underline-offset-4 hover:text-pink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
                >
                  {CONTACT_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(CONTACT_EMAIL, 'email')}
                  aria-label={`Copy email address ${CONTACT_EMAIL}`}
                  data-copy-email=""
                  className="border-2 border-paper bg-ink px-2.5 py-1 font-mono text-[13px] font-medium text-paper hover:border-pink hover:text-pink cursor-pointer focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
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
