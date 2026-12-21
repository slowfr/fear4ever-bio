import { useEffect } from 'react';
import { Header } from './components/Header';
import { Marquee } from './components/Marquee';
import { initSmoothScroll } from './lib/motion';
import { Hero } from './sections/Hero';
import { CONTENT_SECTIONS } from './sections';

const MARQUEE_WORDS = ['VIX2POWERED', 'SLOWFRAMES', 'CODING', 'GAMING', 'MUSIC', 'PHOTOS'];

export default function App() {
  useEffect(() => {
    const cleanup = initSmoothScroll();
    return cleanup;
  }, []);

  return (
    <div className="min-h-screen bg-ink text-paper overflow-x-clip">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Header />

      <main id="main-content" className="bg-ink">
        <Hero />
        <Marquee words={MARQUEE_WORDS} speed={72} />
        {CONTENT_SECTIONS.map(({ id, Component }) => (
          <Component key={id} />
        ))}
      </main>

      <footer className="border-t-[3px] border-pink bg-ink px-4 py-6 text-paper sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1344px] flex-wrap items-center justify-between gap-3 font-sans text-[14px] font-medium">
          <span>vix2powered / slowframes</span>
          <span className="font-mono text-[13px] text-paper-dim">
            {new Date().getFullYear()} · Constanța
          </span>
        </div>
      </footer>
    </div>
  );
}
