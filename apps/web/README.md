# Cue — public website + Super Admin portal

Phase 3: a single Next.js app (App Router, TypeScript strict) serving two surfaces — the public
marketing site at `/` and the protected Super Admin portal at `/super-admin`. See
`docs/decisions.md`'s Phase 3 section (W1–W20) and `docs/phase-3-report.md` for the full record;
this file is filled in as each part of the app is built.

## Getting started

```bash
pnpm install                # from the repo root
pnpm --filter @cue/web dev
```

```bash
pnpm --filter @cue/web typecheck   # tsc --noEmit
pnpm --filter @cue/web lint        # eslint
pnpm --filter @cue/web test        # vitest (unit/component)
pnpm --filter @cue/web build       # next build
pnpm --filter @cue/web e2e         # playwright (builds + starts the app first)
```

## Stack notes

- Next.js 16.3.5 (App Router, Turbopack), React 19.2.8.
- TypeScript pinned to **5.9.3**, not the current `latest` (7.0.2) — `typescript-eslint`'s
  published peer range caps at `<6.1.0`, so TS7 would silently disable type-aware linting. Revisit
  once the ecosystem catches up.
- Design tokens ported verbatim from the design bundle's CSS custom properties
  (`src/styles/tokens/`), imported once in `src/app/globals.css`. Fonts (Bitter, Albert Sans,
  Caacupe One) are self-hosted via `next/font/local` (`src/theme/fonts.ts`) rather than the
  bundle's own `@font-face` rules, for preloading and `font-display: swap` — `typography.css` is
  the one token file adapted to reference `next/font`'s generated CSS variables instead of bare
  family-name strings.
- No Tailwind, UI kit, CSS-in-JS, or charting library — CSS Modules over the token variables.
- Vitest + React Testing Library for unit/component tests; Playwright + `@axe-core/playwright` for
  E2E and accessibility. Playwright is pinned to this sandbox's pre-installed Chromium revision
  (resolved by directory name in `playwright.config.ts`) rather than downloading its own.
- Built host-agnostic (no host-specific APIs); Netlify is the target once a deploy is approved.
