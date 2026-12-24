import { z } from "zod";
import type { VisualizationDoc } from "./mongodb.js";

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export function serverError(error: unknown) {
  console.error("Visualizations API error:", error);
  return json({ error: "Something went wrong on the server." }, 500);
}

export function loginRequired() {
  return json({ error: "Log in to save and see your graphs." }, 401);
}

const text = (max: number) => z.string().trim().max(max);

const songFields = {
  spotifyUrl: text(500),
  artistName: text(300).min(1),
  songTitle: text(300).min(1),
  albumName: text(300).optional(),
  albumArtUrl: z.url().max(1000).optional(),
  releaseYear: text(10).optional(),
  durationMs: z.number().int().nonnegative().optional(),
  popularity: z.number().min(0).max(100).optional(),
  spotifyId: text(100).optional(),
};

// Following parentId from any song must end at the original, never at a missing song or in a loop.
function isFamilyTree(songs: { id: string; parentId?: string }[]) {
  const parents = new Map(songs.map((song) => [song.id, song.parentId]));
  if (parents.size !== songs.length) return false;
  return songs.every((song) => {
    let parent = song.parentId;
    for (let steps = 0; parent !== undefined; steps++) {
      if (!parents.has(parent) || steps >= songs.length) return false;
      parent = parents.get(parent);
    }
    return true;
  });
}

// Mirrors SavedVizPayload in src/types/song.ts.
export const visualizationInput = z.object({
  original: z.object({ id: text(100).min(1), ...songFields }),
  connectedSongs: z
    .array(
      z.object({
        id: text(100).min(1),
        parentId: text(100).min(1).optional(),
        relationshipType: z.enum(["sample", "interpolation", "parody"]),
        ...songFields,
      }),
    )
    .min(1)
    .max(50)
    .refine(isFamilyTree, "Every song must lead back to the original."),
});

// The shape the frontend works with: SavedVizPayload plus when it was saved.
export function toClient(doc: VisualizationDoc) {
  return {
    original: { id: doc._id, ...doc.original },
    connectedSongs: doc.connectedSongs,
    createdAt: doc.createdAt.toISOString(),
    shareId: doc.shareId,
  };
}

// What anyone with the link may see: the songs, but not the graph's own id, its owner or its dates.
export function toPublic(doc: VisualizationDoc) {
  return { original: { id: "original", ...doc.original }, connectedSongs: doc.connectedSongs };
}

// Vercel passes a [segment] or a rewritten path as a query parameter; the local dev server only has the path.
export function idFrom(request: Request) {
  const url = new URL(request.url);
  return url.searchParams.get("id") ?? decodeURIComponent(url.pathname.split("/").pop() ?? "");
}
