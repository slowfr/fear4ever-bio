import { useEffect, useRef, useState } from 'react';
import type { QuoteItem } from '../data/quotes';

export interface WindowProps {
  quote: QuoteItem;
  zIndex?: number;
  draggableEnabled?: boolean;
  onBringToFront: (id: number) => void;
  onClose: (id: number) => void;
  windowRef?: (el: HTMLElement | null) => void;
  className?: string;
  bodyClassName?: string;
}

export function Window({
  quote,
  zIndex,
  draggableEnabled = false,
  onBringToFront,
  onClose,
  windowRef,
  className = '',
  bodyClassName = '',
}: WindowProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => { if (timerRef.current !== null) window.clearTimeout(timerRef.current); }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(quote.text);
    } catch {
      const area = document.createElement('textarea');
      area.value = quote.text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <article
      ref={windowRef}
      tabIndex={0}
      aria-label={`${quote.filename} quote window`}
      style={zIndex !== undefined ? { zIndex } : undefined}
      onMouseDown={() => onBringToFront(quote.id)}
      onFocus={() => onBringToFront(quote.id)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose(quote.id);
        }
      }}
      className={`group relative z-10 flex flex-col border-[3px] border-ink bg-paper text-ink outline-none focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2 ${className}`}
    >
      <div
        data-window-handle="true"
        className={`flex items-center justify-between gap-3 border-b-[3px] border-ink bg-ink px-3 py-1.5 text-paper transition-colors duration-150 group-hover:bg-pink group-hover:text-ink group-focus-within:bg-pink group-focus-within:text-ink ${draggableEnabled ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <span className="font-mono text-[13px] font-bold tracking-[0.02em] select-none truncate">{quote.filename}</span>
        <button
          type="button"
          aria-label={`Close ${quote.filename}`}
          onClick={(e) => { e.stopPropagation(); onClose(quote.id); }}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-2 border-paper bg-ink font-mono text-xs font-bold leading-none text-paper transition-colors hover:bg-cyan hover:text-ink hover:border-ink group-hover:border-ink"
        >
          x
        </button>
      </div>
      <div className={`flex flex-1 flex-col justify-between gap-5 px-5 py-5 sm:px-6 sm:py-6 ${bodyClassName}`}>
        <blockquote className="m-0 font-display text-[clamp(2rem,4.6vw,4rem)] font-extrabold uppercase leading-[0.95] tracking-[-0.005em] text-ink text-left">
          {quote.text}
        </blockquote>
        {quote.progressLabel && typeof quote.progressPct === 'number' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-ink/80">
              <span>{quote.progressLabel}</span>
              <span>{`${quote.progressPct}%`}</span>
            </div>
            <div className="h-2.5 w-full border-2 border-ink bg-paper">
              <div className="h-full bg-pink" style={{ width: `${quote.progressPct}%` }} />
            </div>
          </div>
        ) : null}
        <footer className="flex items-center justify-between gap-4 border-t-2 border-ink/20 pt-3">
          <cite className="font-sans text-[14px] font-medium not-italic leading-snug text-ink/85">{quote.attribution}</cite>
          <button
            type="button"
            aria-label={copied ? `Copied ${quote.filename}` : `Copy ${quote.filename}`}
            onClick={(e) => { e.stopPropagation(); void handleCopy(); }}
            className="shrink-0 cursor-pointer border-2 border-ink bg-paper px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-pink hover:text-ink"
          >
            {copied ? 'copied' : 'copy'}
          </button>
        </footer>
      </div>
    </article>
  );
}
