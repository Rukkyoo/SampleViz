# 002 — Add press feedback to the Create page buttons

- **Status**: DONE (2026-10-26, verified in browser; see Review addendum)
- **Commit**: 9f652b6 (working tree has uncommitted edits to `src/pages/create.tsx`; excerpts below are from the working tree)
- **Severity**: MEDIUM
- **Category**: Purpose & frequency (feedback) / Easing & duration
- **Estimated scope**: 1 file, 5 className edits

## Problem

None of the Create page's buttons respond when pressed, and their transitions use broad or slow settings:

```tsx
// src/pages/create.tsx:313-321 — Remove (per song card). `animate` is not a real class and does nothing.
className="text-white bg-red-500 hover:bg-red-800 hover:text-white cursor-pointer border-slate-700 hover:border-slate-500 animate duration-300"

// src/pages/create.tsx:341 — relationship pills (Sample / Interpolation / Parody). `transition` animates every property.
className={`rounded-full border px-3 py-2 text-sm font-semibold transition ${isActive ...

// src/pages/create.tsx:433 — "+ Add Another Song"
className="w-80 rounded-full cursor-pointer justify-center bg-cyan-500 text-slate-950 hover:bg-cyan-800 transition duration-300"

// src/pages/create.tsx:440 — "Create Visualization" (submit)
className="rounded-full bg-cyan-500 px-8 py-3 font-semibold text-slate-950 cursor-pointer hover:bg-cyan-300 transition duration-300"
```

Buttons that don't react on press feel unresponsive. A 300ms transition is also too slow for press feedback; the budget is 100–160ms.

## Target

Every pressable element listed above gets:

- `:active` → `scale: 0.97` (Tailwind v4 `active:scale-[0.97]`, which uses the individual `scale` property)
- A transition limited to the properties that actually change, at **150ms** with `ease-out`
- Under reduced motion, no scale: `motion-reduce:active:scale-100`. Color changes stay.

## Repo conventions to follow

- Tailwind utilities inline, as everywhere on this page.
- Exemplar already in the repo: the navbar links in `src/components/navbar.tsx:27` use `transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97]`. Match that pattern.

## Steps

1. **Remove** (`src/pages/create.tsx:317`): replace `animate duration-300` at the end of the className with:
   ```
   transition-[background-color,border-color,color,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100
   ```
2. **Relationship pills** (`src/pages/create.tsx:341`): in the template string, replace `font-semibold transition ${isActive` with:
   ```
   font-semibold transition-[background-color,border-color,color,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100 ${isActive
   ```
3. **+ Add Another Song** (`src/pages/create.tsx:433`): replace `transition duration-300` with:
   ```
   transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100
   ```
4. **Create Visualization** (`src/pages/create.tsx:440`): replace `transition duration-300` with:
   ```
   transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100
   ```

## Boundaries

- Only edit the className strings named above. Do NOT change colors, sizes, or the `Button` component in `src/components/lightswind/button.tsx`.
- Do NOT add hover movement. Press feedback only.
- If a className doesn't match the excerpt (drift), STOP and report.

## Verification

- **Mechanical**: `npm run build` exits 0.
- **Feel check** on `/create`:
  - Press and hold each button and pill. It visibly shrinks slightly and springs back on release, without delay.
  - Click the pills rapidly. The press never feels laggy, and the color change still reads clearly.
  - Search the file for `duration-300`; none should remain on these four elements.
  - With `prefers-reduced-motion: reduce` emulated, presses change color but don't scale.
- **Done when**: all four element types scale on press within 150ms and the build passes.

## Review addendum (2026-10-26)

Verification found that the lightswind `Button` (`btn-3d-*` classes from `lightswind/plugin`) has its own `:active` press: `transform: translateY(1.5px)` with `transition-duration: 0ms`. It applies even under reduced motion. On Remove, "+ Add Another Song" and "Create Visualization" this stacked a nudge on top of the new scale. The reviewer added `active:transform-none!` to those three classNames, so every pressable element on the page has one consistent press (scale 0.97, none under reduced motion). The library still forces 0ms while pressed, so the press-in is instant and the release eases over 150ms. That was judged acceptable and snappy.
