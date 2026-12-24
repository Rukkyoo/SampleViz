# Animation plans

Written by `improve-animations` (plan mode) from the Create page review. Each plan is self-contained: an agent with no context can run it.

| # | Plan | Severity | Status |
|---|---|---|---|
| 001 | [Confirm the save on "Create Visualization"](001-save-confirmation.md) | HIGH | DONE |
| 002 | [Add press feedback to the Create page buttons](002-press-feedback.md) | MEDIUM | DONE |
| 003 | [Ease in the Spotify preview and new song cards](003-entrances.md) | MEDIUM | DONE |
| 004 | [Slow the preview's disc icon to the intended 10s spin](004-disc-spin.md) | MEDIUM | DONE |

## Recommended order

Run them **one at a time, in number order**. All four edit `src/pages/create.tsx`, so running them in parallel would cause conflicts, and each one shifts the line numbers for the next. Every plan locates its edits by code excerpt as well as line number, so later plans still apply after earlier ones.

- **001 before 002**: both touch the submit button. 001 changes its children and 002 changes its className, so they don't overlap, but in this order each plan's excerpt matches what the executor finds.
- **003 and 004** touch the same preview blocks, but 003 edits the preview container and 004 edits the disc icon inside it.

## Execute

`improve-animations execute plans/001-save-confirmation.md` (and so on), or hand any plan file to an agent.
