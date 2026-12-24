# 004 — Slow the preview's disc icon to the intended 10s spin

- **Status**: DONE (2026-10-26, verified in diff and built CSS)
- **Commit**: 9f652b6 (working tree has uncommitted edits to `src/pages/create.tsx`; excerpts below are from the working tree)
- **Severity**: MEDIUM
- **Category**: Easing & duration / Accessibility
- **Estimated scope**: 1 file, 2 className edits

## Problem

The small disc icon on each Spotify preview is meant to turn slowly. The author wrote `duration-10000`, but that utility only sets `transition-duration`. `animate-spin` keeps its default of **1 full turn per second**, so a fast-spinning icon sits right next to the song details people are reading. It also keeps spinning for users who prefer reduced motion.

```tsx
// src/pages/create.tsx:263 — original song preview, current
<FaCompactDisc className="absolute -bottom-1 -right-1 text-slate-400 bg-slate-950 rounded-full text-base p-0.5 animate-spin duration-10000" />

// src/pages/create.tsx:416 — connected song preview, current
<FaCompactDisc className="absolute -bottom-1 -right-1 text-slate-400 bg-slate-950 rounded-full text-sm p-0.5 animate-spin duration-10000" />
```

## Target

- The disc turns once every **10s**, `linear`, forever. Constant motion uses `linear`, which matches the author's intent.
- Under reduced motion it doesn't spin at all (`motion-reduce:animate-none`). It's purely decorative, so stopping it loses nothing.

## Repo conventions to follow

- Tailwind utilities inline. Tailwind v4 arbitrary animations use the form `animate-[name_duration_easing_iteration]`. The built-in `spin` keyframes already exist.

## Steps

1. `src/pages/create.tsx:263`: replace `animate-spin duration-10000` with:
   ```
   animate-[spin_10s_linear_infinite] motion-reduce:animate-none
   ```
2. `src/pages/create.tsx:416`: make the same replacement.

## Boundaries

- Only these two className changes. Do NOT touch the `FaSpinner` loading spinners (`animate-spin` next to "Spotify URL"). Their fast spin is correct: a fast spinner makes loading feel shorter.
- If the excerpts don't match (drift), STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0.
- **Feel check** on `/create`: paste a Spotify link so the preview appears.
  - The disc icon turns slowly, about one turn per 10 seconds, instead of whirling.
  - The loading spinner next to "Spotify URL" still spins fast while a link loads.
  - With `prefers-reduced-motion: reduce` emulated, the disc is still.
- **Done when**: both discs spin at 10s per turn, stop under reduced motion, and the build passes.
