import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { Marquee } from './components/Marquee';
import { isLibraryHash } from './lib/gallery';
import { initSmoothScroll, scrollToHash } from './lib/motion';
import { initScrollRefresh } from './lib/scroll';
import { Hero } from './sections/Hero';
import { PhotoLibrary } from './sections/PhotoLibrary';
import { CONTENT_SECTIONS } from './sections';

const MARQUEE_WORDS = ['VIX2POWERED', 'SLOWFRAMES', 'CODING', 'GAMING', 'MUSIC', 'PHOTOS'];

export default function App() {
  const [isLibrary, setIsLibrary] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isLibraryHash(window.location.hash) : false,
  );
  const returnToGalleryRef = useRef(false);

  useEffect(() => {
    const onHashChange = () => {
      const nextIsLibrary = isLibraryHash(window.location.hash);
      setIsLibrary(nextIsLibrary);
      if (nextIsLibrary) {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (isLibrary) return;
    const cleanupScroll = initSmoothScroll();
    const cleanupRefresh = initScrollRefresh();
    if (returnToGalleryRef.current) {
      returnToGalleryRef.current = false;
      window.requestAnimationFrame(() => {
        scrollToHash('#gallery');
      });
    }
    return () => {
      cleanupRefresh();
      cleanupScroll();
    };
  }, [isLibrary]);

  const handleBackFromLibrary = useCallback(() => {
    returnToGalleryRef.current = true;
    window.history.pushState(null, '', '#gallery');
    setIsLibrary(false);
  }, []);

  if (isLibrary) {
    return <PhotoLibrary onBack={handleBackFromLibrary} />;
  }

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
        <div className="mx-auto flex max-w-[1344px] flex-wrap items-center justify-between gap-4 font-sans text-[14px] font-medium">
          <span>vix2powered / slowframes</span>
          <a
            href="https://slowfr.github.io/"
            data-footer-main-bio=""
            className="inline-flex min-h-[44px] items-center gap-2 border-2 border-paper bg-ink px-4 font-mono text-[13px] font-bold text-paper transition-colors hover:border-pink hover:bg-pink hover:text-ink focus-visible:outline-3 focus-visible:outline-cyan focus-visible:outline-offset-2"
          >
            <span aria-hidden="true">&larr;</span>
            <span>slowfr.github.io</span>
          </a>
          <span className="font-mono text-[13px] text-paper-dim">
            {new Date().getFullYear()} · Constanța
          </span>
        </div>
      </footer>
    </div>
  );
}
