import { ImageResponse } from "@vercel/og";
import type { VisualizationDoc } from "../_lib/mongodb.js";
import { serverError } from "../_lib/http.js";
import { findShared } from "../_lib/shared.js";

const COLORS = { sample: "#22d3ee", interpolation: "#a78bfa", parody: "#fbbf24" };
const MAX_ROWS = 4;

// ImageResponse takes React-like elements; this builds them without needing JSX in the API folder.
type Child = Element | string | false | null;
interface Element { type: string; props: Record<string, unknown>; key: null }
const h = (type: string, props: Record<string, unknown>, ...children: Child[]): Element => ({
  type,
  key: null,
  props: children.length ? { ...props, children: children.length === 1 ? children[0] : children } : props,
});
const box = (style: Record<string, unknown>, ...children: Child[]) => h("div", { style: { display: "flex", ...style } }, ...children);
const line = (value: string, max: number, style: Record<string, unknown>) =>
  box({ ...style, whiteSpace: "nowrap" }, value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);

// The cover address comes from whoever made the graph, so the server only ever fetches it from Spotify's image host.
async function loadCover(address?: string) {
  if (!address || !URL.canParse(address)) return null;
  const url = new URL(address);
  if (url.protocol !== "https:" || url.port || !url.hostname.endsWith(".scdn.co")) return null;
  try {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(3000) });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

async function draw({ original, connectedSongs }: VisualizationDoc) {
  const cover = await loadCover(original.albumArtUrl);
  const rows = connectedSongs.filter((song) => !song.parentId).slice(0, MAX_ROWS);
  const gap = 110;
  const rowY = (i: number) => 240 + (i - (rows.length - 1) / 2) * gap;
  const more = connectedSongs.length - rows.length;

  return box(
    { width: 1200, height: 630, position: "relative", background: "#020617", color: "#f1f5f9" },
    h(
      "svg",
      { width: 1200, height: 630, viewBox: "0 0 1200 630", style: { position: "absolute", left: 0, top: 0 } },
      ...rows.map((song, i) =>
        h("path", {
          d: `M300 240 C 480 240, 480 ${rowY(i)}, 640 ${rowY(i)}`,
          fill: "none",
          stroke: COLORS[song.relationshipType],
          "stroke-width": 5,
        }),
      ),
      ...rows.map((song, i) => h("circle", { cx: 640, cy: rowY(i), r: 14, fill: COLORS[song.relationshipType] })),
    ),
    box(
      { position: "absolute", left: 80, top: 120, width: 240, height: 240, borderRadius: 126, border: "6px solid #22d3ee", background: "#0f172a", alignItems: "center", justifyContent: "center", overflow: "hidden" },
      cover ? h("img", { src: cover, width: 240, height: 240, style: { objectFit: "cover" } }) : box({ width: 60, height: 60, borderRadius: 30, background: "#22d3ee" }),
    ),
    box(
      { position: "absolute", left: 80, top: 390, width: 520, flexDirection: "column", overflow: "hidden" },
      line(original.songTitle, 24, { fontSize: 42, fontWeight: 700 }),
      line(original.artistName + (original.releaseYear ? `, ${original.releaseYear}` : ""), 34, { fontSize: 28, color: "#94a3b8", marginTop: 8 }),
    ),
    ...rows.map((song, i) =>
      box(
        { position: "absolute", left: 680, top: rowY(i) - 38, width: 470, flexDirection: "column", overflow: "hidden" },
        line(song.songTitle, 25, { fontSize: 34, fontWeight: 700 }),
        line(song.artistName, 34, { fontSize: 24, color: "#94a3b8", marginTop: 2 }),
      ),
    ),
    box({ position: "absolute", left: 80, top: 545, fontSize: 30, fontWeight: 700 }, "SAMPLE", h("span", { style: { color: "#22c55e" } }, "VIZ")),
    more > 0 && box({ position: "absolute", left: 680, top: 548, fontSize: 26, color: "#94a3b8" }, `and ${more} more ${more === 1 ? "song" : "songs"}`),
  );
}

// GET /api/shared/image?id=<shareId>: the picture shown when a public link is posted somewhere.
export async function GET(request: Request) {
  try {
    const doc = await findShared(request);
    if (!doc) return new Response("Not found.", { status: 404 });
    const image = new ImageResponse((await draw(doc)) as never, { width: 1200, height: 630 });
    // Rendered here, so a failure is an error response instead of a broken picture that stays cached.
    return new Response(await image.arrayBuffer(), {
      // Short, so the picture of a link that was switched off doesn't linger.
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=0, s-maxage=300" },
    });
  } catch (error) {
    return serverError(error);
  }
}
