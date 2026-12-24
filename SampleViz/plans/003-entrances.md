# 003 — Ease in the Spotify preview and new song cards

- **Status**: DONE (2026-10-26; card entrance measured in browser, preview verified via built CSS since it needs a live Spotify token)
- **Commit**: 9f652b6 (working tree has uncommitted edits to `src/pages/create.tsx`; excerpts below are from the working tree)
- **Severity**: MEDIUM
- **Category**: Missed opportunities (preventing a jarring change)
- **Estimated scope**: 1 file, 3 className edits

## Problem

Two kinds of content pop into the page with no transition.

**A. The Spotify preview** (cover, album, year) appears the moment a pasted link finishes loading. Its `animate duration-300` classes do nothing: `animate` isn't a Tailwind class, and `duration-*` only affects transitions.

```tsx
// src/pages/create.tsx:255-256 — original song preview, current
{originalMetadata.albumArtUrl && (
  <div className="flex items-center gap-4 rounded-2xl bg-slate-950/70 border border-slate-800/70 p-3.5 animate duration-300">

// src/pages/create.tsx:408-409 — connected song preview, current
{song.albumArtUrl && (
  <div className="flex items-center gap-4 rounded-2xl bg-slate-950/70 border border-slate-800/70 p-3.5 animate duration-300">
```

**B. A new song card** appears instantly at the bottom when "+ Add Another Song" is pressed, so the eye has to hunt for it.

```tsx
// src/pages/create.tsx:306 — current
<Card key={song.id} className="border border-slate-800/80 bg-slate-900/80 shadow-xl">
```

## Target

Both use CSS `@starting-style`, through Tailwind v4's `starting:` variant. This needs no JavaScript and no mount-state hook. Because these are transitions rather than keyframes, adding cards quickly retargets smoothly.

- **Preview:** from `opacity: 0; scale: 0.97` to settled, over **200ms**.
- **Song card:** from `opacity: 0; translate: 0 8px` to settled, over **250ms**.
- Easing for both: **`cubic-bezier(0.23, 1, 0.32, 1)`** (strong ease-out). Never start from `scale(0)`.
- Removing a card stays instant. Exits are out of scope.
- Under reduced motion, keep the fade and drop the movement (`motion-reduce:starting:scale-100`, `motion-reduce:starting:translate-y-0`).
- Browsers without `@starting-style` (older Safari and Firefox) show the content instantly, exactly as today. That is acceptable.

## Repo conventions to follow

- Tailwind utilities inline. The project uses Tailwind v4 (`@tailwindcss/vite` in `package.json`), which supports the `starting:` and `motion-reduce:` variants.
- The same curve is used on the landing page (`--sv-ease` in `src/landing.css:15`); write it inline as `ease-[cubic-bezier(0.23,1,0.32,1)]`.

## Steps

1. **Original song preview** (`src/pages/create.tsx:256`): replace `animate duration-300` with:
   ```
   transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 starting:scale-[0.97] motion-reduce:starting:scale-100
   ```
2. **Connected song preview** (`src/pages/create.tsx:409`): make the same replacement as step 1.
3. **Song card** (`src/pages/create.tsx:306`): append to the `Card` className:
   ```
   transition-[opacity,translate] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 starting:translate-y-2 motion-reduce:starting:translate-y-0
   ```
   The result is `className="border border-slate-800/80 bg-slate-900/80 shadow-xl transition-[opacity,translate] duration-250 ..."`.

## Boundaries

- Do NOT add exit animations, `AnimatePresence`, or framer-motion. CSS only.
- Do NOT touch the spinning disc icon inside the preview. Plan 004 handles it.
- Do NOT change the preview's layout, content or colors.
- If the excerpts don't match (drift), STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0. In the built CSS (`dist/assets/*.css`), confirm an `@starting-style` rule exists.
- **Feel check** on `/create` in a current Chrome:
  - Paste a Spotify track link (for example `https://open.spotify.com/track/...`). The preview fades and grows in slightly instead of popping.
  - Press "+ Add Another Song" several times quickly. Each new card fades up 8px into place, and nothing jumps or restarts.
  - Removing a card is still instant.
  - At 10% speed in the Animations panel, the preview grows from 97% size, never from a point.
  - With `prefers-reduced-motion: reduce` emulated, both still fade in but don't move or scale.
- **Done when**: both entrances transition as described and the build passes.
