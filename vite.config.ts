import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { SITE_META } from './src/config.ts';
import { buildAbsoluteUrl } from './src/lib/url.ts';
import { pixelGalleryPlugin } from './vite-plugin-pixel-gallery.ts';

function normalizeBasePath(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function normalizeSiteUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const basePath = normalizeBasePath(env.VITE_BASE_PATH || process.env.VITE_BASE_PATH || '/');
  const rawSiteUrl = (env.VITE_SITE_URL || process.env.VITE_SITE_URL || '').trim();
  const siteUrl = normalizeSiteUrl(
    rawSiteUrl || (mode === 'development' ? 'https://example.github.io/' : ''),
  );
  const ogImageUrl = siteUrl ? buildAbsoluteUrl(siteUrl, SITE_META.ogImagePath) : '';
  const faviconHref = `${basePath}favicon.svg`;

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      pixelGalleryPlugin(),
      {
        name: 'inject-site-meta',
        transformIndexHtml(html: string) {
          if (!siteUrl) {
            console.warn(
              '[vite] VITE_SITE_URL is not set; omitting absolute canonical/og:url/og:image meta tags.',
            );
            return html
              .replaceAll('%SITE_TITLE%', SITE_META.title)
              .replaceAll('%SITE_DESCRIPTION%', SITE_META.description)
              .replaceAll('%SITE_THEME_COLOR%', SITE_META.themeColor)
              .replaceAll('%SITE_FAVICON%', faviconHref)
              .replace(/^\s*<link rel="canonical"[^>]*>\r?\n/m, '')
              .replace(/^\s*<meta property="og:url"[^>]*>\r?\n/m, '')
              .replace(/^\s*<meta property="og:image"[^>]*>\r?\n/m, '')
              .replace(/^\s*<meta name="twitter:image"[^>]*>\r?\n/m, '');
          }
          return html
            .replaceAll('%SITE_TITLE%', SITE_META.title)
            .replaceAll('%SITE_DESCRIPTION%', SITE_META.description)
            .replaceAll('%SITE_THEME_COLOR%', SITE_META.themeColor)
            .replaceAll('%SITE_FAVICON%', faviconHref)
            .replaceAll('%SITE_OG_IMAGE%', ogImageUrl)
            .replaceAll('%SITE_URL%', siteUrl);
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'gsap', 'gsap/ScrollTrigger', 'lenis'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
