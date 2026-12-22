import { useEffect, useState } from 'react';
import { scrollToHash } from '../lib/motion';

const NAV_LINKS = [
  { id: 'rotation', label: 'songs', href: '#rotation' },
  { id: 'gallery', label: 'photos', href: '#gallery' },
  { id: 'mantras', label: 'quotes', href: '#mantras' },
  { id: 'transmission', label: 'notes', href: '#transmission' },
] as const;

export function Header() {
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    const sections = NAV_LINKS.map((link) => document.getElementById(link.id)).filter(
      (el): el is HTMLElement => el !== null,
    );

    if (sections.length === 0) {
      return;
    }

    const visibleRatios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }

        let bestId = '';
        let bestRatio = 0;
        for (const link of NAV_LINKS) {
          const ratio = visibleRatios.get(link.id) ?? 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = link.id;
          }
        }
        setActiveId(bestId);
      },
      {
        rootMargin: '-25% 0px -45% 0px',
        threshold: [0, 0.1, 0.35, 0.65],
      },
    );

    for (const section of sections) {
      observer.observe(section);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  const handleNavClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    window.history.replaceState(null, '', href);
    scrollToHash(href);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-ink border-b-2 border-ink-2">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <a
          href="#hero"
          onClick={(e) => handleNavClick(e, '#hero')}
          className="nav-link-underline inline-flex min-h-[44px] items-center font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.06em] text-paper whitespace-nowrap shrink-0 hover:text-cyan transition-colors"
        >
          VIX2POWERED
        </a>

        <nav
          aria-label="Primary sections"
          className="flex items-center gap-3.5 sm:gap-6 font-mono text-[11px] sm:text-xs font-medium uppercase tracking-[0.06em]"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeId === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                aria-current={isActive ? 'true' : undefined}
                className={`nav-link-underline inline-flex min-h-[44px] items-center whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-cyan'
                    : 'text-paper-dim hover:text-paper'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
