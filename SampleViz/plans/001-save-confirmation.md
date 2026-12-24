# 001 — Confirm the save on "Create Visualization"

- **Status**: DONE (2026-10-26, verified in browser)
- **Commit**: 9f652b6 (working tree has uncommitted edits to `src/pages/create.tsx`; excerpts below are from the working tree)
- **Severity**: HIGH
- **Category**: Missed opportunities (state indication / feedback)
- **Estimated scope**: 1 file, ~30 lines

## Problem

Submitting the Create form saves the graph to `localStorage`, then clears every field in the same frame. There is no confirmation, so a successful save looks exactly like losing your work.

```tsx
// src/pages/create.tsx:139 and :164-173 — current
const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // ...builds payload, pushes it to the "musicPayload" list...
    list.push(payload);
    localStorage.setItem("musicPayload", JSON.stringify(list));

    setOriginalUrl("");
    setOriginalArtist("");
    setOriginalTitle("");
    setOriginalMetadata({});
    setConnectedSongs([createSongEntry()]);
};
```

```tsx
// src/pages/create.tsx:436-444 — current submit button
<Button
  type="submit"
  variant="custom"
  size="lg"
  className="rounded-full bg-cyan-500 px-8 py-3 font-semibold text-slate-950 cursor-pointer hover:bg-cyan-300 transition duration-300"
>
  Create Visualization
</Button>
```

## Target

After a save, the submit button's label crossfades from **"Create Visualization"** to **"Saved to My Viz ✓"**, holds for 1600ms, then crossfades back. The form still clears immediately, as it does today.

- Crossfade: `opacity` plus `filter: blur(2px)` on the outgoing label. Duration **200ms**, easing **`cubic-bezier(0.23, 1, 0.32, 1)`** (strong ease-out). The blur stops the two labels from reading as two overlapping objects.
- Both labels sit in the same grid cell (`grid-area: 1 / 1`), so the button keeps the width of the longer label and never jumps.
- The visible label change is announced to screen readers through `aria-live="polite"` on the label wrapper.
- Reduced motion: keep the opacity crossfade and drop the blur.
- The press scale on this button is handled by plan 002. Do not add it here.

## Repo conventions to follow

- The page is styled with Tailwind utility classes inline. There is no page stylesheet, so keep it that way and use Tailwind v4 arbitrary values.
- The strong ease-out curve is already used on the landing page: `--sv-ease: cubic-bezier(0.23, 1, 0.32, 1)` in `src/landing.css:15`. Here, write it inline as `ease-[cubic-bezier(0.23,1,0.32,1)]`.
- React state and hooks come from `import { useState } from "react";` at `src/pages/create.tsx:1`.

## Steps

1. In `src/pages/create.tsx:1`, change the React import to:
   ```tsx
   import { useEffect, useState } from "react";
   ```
2. Next to the other `useState` calls at the top of `CreatePage`, add:
   ```tsx
   const [justSaved, setJustSaved] = useState(false);

   // Show the "Saved" label briefly after a save, then return to the normal label.
   useEffect(() => {
     if (!justSaved) return;
     const timer = window.setTimeout(() => setJustSaved(false), 1600);
     return () => window.clearTimeout(timer);
   }, [justSaved]);
   ```
3. At the end of `handleSubmit`, after `setConnectedSongs([createSongEntry()]);`, add:
   ```tsx
   setJustSaved(true);
   ```
4. Replace the children of the submit `<Button>` (currently the text `Create Visualization`) with this. Leave the button's own props unchanged.
   ```tsx
   <span className="grid" aria-live="polite">
     <span
       className={`[grid-area:1/1] transition-[opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:blur-none ${justSaved ? "opacity-0 blur-[2px]" : "opacity-100 blur-0"}`}
       aria-hidden={justSaved}
     >
       Create Visualization
     </span>
     <span
       className={`[grid-area:1/1] transition-[opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:blur-none ${justSaved ? "opacity-100 blur-0" : "opacity-0 blur-[2px]"}`}
       aria-hidden={!justSaved}
     >
       Saved to My Viz ✓
     </span>
   </span>
   ```

## Boundaries

- Do NOT touch any other button, the save logic, or the `localStorage` format.
- Do NOT add a toast. One confirmation, placed on the button the user pressed, is the decision.
- Do NOT add new dependencies.
- If the code at the cited lines doesn't match the excerpts (drift since the commit stamp), STOP and report instead of improvising.

## Verification

- **Mechanical**: `npm run build` exits 0 with no TypeScript errors.
- **Feel check**: run `npm run dev`, open `/create`, fill the original song and one connected song, then press "Create Visualization":
  - The label turns into "Saved to My Viz ✓" with a soft blurred crossfade, not a hard swap. It returns after about 1.6s.
  - The button's width doesn't change at any point.
  - Press submit again within the 1.6s window. The label stays on "Saved" and the timer restarts, with no flicker.
  - In DevTools, set the Animations panel to 10% speed and confirm you never see both labels sharp at the same time.
  - In the Rendering panel, emulate `prefers-reduced-motion: reduce` and confirm the swap still fades, without blur.
- **Done when**: every save shows the confirmation label, the build passes, and the reduced-motion check passes.
