# vix2powered / slowframes

Personal site built with Vite, React, TypeScript, Tailwind CSS v4, GSAP, and Lenis.

## Run locally

```bash
npm ci
npm run dev
```

Available scripts:

- `npm run dev` — start the Vite dev server on port 3000
- `npm run typecheck` — run `tsc --noEmit`
- `npm run lint` — run `tsc --noEmit`
- `npm test` — run unit tests via `tsx --test`
- `npm run build` — build the static site into `dist/`
- `npm run preview` — preview `dist/` locally
- `npm run clean` — remove `dist/`

## Environment variables

- `VITE_SITE_URL` — absolute public URL of the deployed site (for example `https://username.github.io/repo/`). Used to generate absolute `canonical`, `og:url`, `og:image`, and `twitter:image` tags at build time. Falls back to `https://example.github.io/` in development only.
- `VITE_BASE_PATH` — base URL path for assets (defaults to `/`; set to `/repo-name/` for a GitHub Pages project site).
- `VITE_SUBMISSIONS_API_URL` — optional override for the Transmission form endpoint. Defaults to `https://spotify-preview.vix2powered.workers.dev/submissions`.
- Spotify preview Worker URL — configured in `src/config.ts` as `SPOTIFY_PREVIEW_API_URL` (`https://spotify-preview.vix2powered.workers.dev`).

## Deploy to GitHub Pages

1. In your GitHub repository, go to Settings > Pages and set Source to GitHub Actions.
2. Under Settings > Secrets and variables > Actions > Variables, add:
   - `VITE_SITE_URL` (for example `https://username.github.io/` or `https://username.github.io/repo/`)
   - `VITE_BASE_PATH` (`/` for a user/org site or custom domain, `/repo/` for a project site)
   - `VITE_SUBMISSIONS_API_URL` (optional)
3. Push to `main` (or trigger `.github/workflows/deploy.yml` manually). The workflow runs `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and deploys `dist/` to GitHub Pages.

## Assets

- `node scripts/generate-og-image.mjs` regenerates `public/og-image.png` (1200x630).
- `node scripts/generate-grain.mjs` regenerates `src/assets/grain-160.png`.
