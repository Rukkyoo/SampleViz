# SampleViz landing page: design notes

## Brief

- **Subject:** SampleViz, a tool for *visualizing* sample connections. People enter the original song and the songs connected to it themselves; SampleViz draws, plays and explains the graph. It does not look up or discover samples (owner correction, 2026-10-26), so the page never promises search.
- **Audience:** producers, crate diggers, hip-hop and pop fans, music students.
- **Job:** get a visitor to open the Create flow and build a graph.
- **Fixed by the owner:** section order and content plan (hero with create buttons + live graph, three relationship cards, AI historian, example gallery, final CTA; the Spotify preview section was removed on request, 2026-10-26), the visual language of the Create and My Viz pages (originally a single green accent; changed on request), spring parallax on the hero graph, one-time ease-out scroll reveals, reduced motion respected, `scale(0.97)` press feedback, real song content.
- **Stack:** the existing Vite + React 19 + Tailwind v4 app. GSAP (already installed) drives the motion and ReactFlow (already installed) draws the graphs. No Lenis and no page-transition engine: the landing page is one route inside an app whose other pages are forms and tools.

## Concept card

The owner fixed the concept, so there was no three-way exploration.

```
Idea:        Every song has a family tree, and SampleViz draws it.
Metaphor:    A genealogy chart traced like a stylus in a groove.
Signature:   The hero graph of the Amen Break family. Edges trace out from the 1969 root one after another
             in their relationship color. Nodes drag, and the graph
             follows the pointer on a spring.
Emotion:     "Wait, that song came from that one?"
Motion verb: Trace. Lines draw from source to descendant in their relationship color; elements settle in from below.
Screenshot:  The hero: headline left, the glowing Amen Break tree right.
```

## Art direction

**Visual language: matches the Create and My Viz pages** (owner request, 2026-10-21). The home page reuses their values instead of its own:

| Role | Value | Source |
|---|---|---|
| page | slate-950 `#020617`, one flat background | app shell |
| cards | slate-900/80, slate-800/80 border, shadow-xl, `--radius-lg` | Create `Card` |
| inner tiles | slate-950/90, rounded-2xl | Create legend rows |
| eyebrow | uppercase, 0.3em tracking, cyan-300/80 | Create and My Viz headers |
| accent | cyan-500 buttons (hover cyan-300), cyan-400 focus ring | Create "Create Visualization", active nav pill |
| sample | cyan `#06b6d4` | My Viz edge colors, Create legend |
| interpolation | violet `#8b5cf6` | same |
| parody | amber `#f59e0b` | same |

Relationship type is shown by **color**, with solid lines, exactly as My Viz draws edges. Text labels (legend, pills, card headings) carry the same meaning so color is never the only cue. Definitions are copied from the Create page legend. Chat bubbles copy My Viz, and the search pill copies the My Viz chat input.

**Type:** Space Grotesk headings, tracking-tight, as on Create; Inter body in slate-400.

## Composition plan

```
HERO (split frame)
| h1 (2-3 lines)            |  [ live graph: Amen Break tree ]     |
| subhead                   |   root ── N.W.A                      |
| [ search........ ][Map ->]|        ── Mantronix   ...            |
| Try: chip chip chip       |                                      |

THREE WAYS (three cards: the owner's spec)
| sampled ─────  | interpolated ── ── | parodied · · · · |

FAMILY TREES (added with the feature: full-width timeline, a vertical chain on phones)
| 1979 ───── 2001 ───── 2007                                   |

HISTORIAN (asymmetric pair)
| chat transcript (7)                 | small graph (5)  |

SHARE (added with the feature: text left, a chat message with a link preview right)
| what a public link does             | message + preview   |

GALLERY (gallery wall, 4 x 2 on desktop, 1 column on phones)

FINAL CTA (card: three build steps + create buttons) / footer
```

Three equal cards is a template tell. Here it is the owner's spec, and each card carries its own edge drawing, so the three are not interchangeable.

## Genericness test

- A generic build would put a centered hero over a gradient blob. Here the hero is split, and the product itself is the image.
- A generic build would use stock icons on the three cards. Here each card draws its own relationship as a line.
- A generic build would make up stats ("10k songs mapped"). This page uses no numbers it can't stand behind.

## Idle state

The page is still at rest (owner request, 2026-10-26: no moving light along the edges). Motion comes from the one-time edge trace, the spring parallax and the hover and press states.
