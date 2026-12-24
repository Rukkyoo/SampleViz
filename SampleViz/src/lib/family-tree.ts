import type { SavedVizPayload, SongEntry } from "../types/song";

// The server accepts at most this many connected songs per graph.
export const MAX_CONNECTED_SONGS = 50;

export type GraphView = "tree" | "timeline";

// The songs built directly on each song, keyed by that song's id. The original's id holds the first generation.
export function songsByParent({ original, connectedSongs }: SavedVizPayload): Map<string, SongEntry[]> {
  const children = new Map<string, SongEntry[]>();
  for (const song of connectedSongs) {
    const parent = song.parentId ?? original.id;
    children.set(parent, [...(children.get(parent) ?? []), song]);
  }
  return children;
}

// The song and everything built on it, however many generations down.
export function withDescendants(payload: SavedVizPayload, id: string): Set<string> {
  const children = songsByParent(payload);
  const found = new Set([id]);
  for (const current of found) children.get(current)?.forEach((song) => found.add(song.id));
  return found;
}

interface Place {
  generation: number;
  // Position across the generation, in song widths. A song sits in the middle of the songs built on it.
  lane: number;
}

function placeSongs(payload: SavedVizPayload): Map<string, Place> {
  const children = songsByParent(payload);
  const places = new Map<string, Place>();
  let nextLane = 0;
  const visit = (id: string, generation: number): number => {
    const lanes = (children.get(id) ?? []).map((song) => visit(song.id, generation + 1));
    const lane = lanes.length ? (lanes[0] + lanes[lanes.length - 1]) / 2 : nextLane++;
    places.set(id, { generation, lane });
    return lane;
  };
  visit(payload.original.id, 0);
  return places;
}

// 1 for a graph where every song was built on the original.
export function countGenerations(payload: SavedVizPayload): number {
  return Math.max(...[...placeSongs(payload).values()].map((place) => place.generation));
}

export interface GraphLayout {
  positions: Map<string, { x: number; y: number }>;
  // The year headings of the timeline; empty for the tree.
  columns: { label: string; x: number }[];
}

const LANE_WIDTH = 280;
const GENERATION_HEIGHT = 300;

export function layOutTree(payload: SavedVizPayload): GraphLayout {
  const positions = new Map(
    [...placeSongs(payload)].map(([id, { generation, lane }]) => [
      id,
      { x: lane * LANE_WIDTH, y: generation * GENERATION_HEIGHT },
    ]),
  );
  return { positions, columns: [] };
}

const COLUMN_WIDTH = 320;
const ROW_HEIGHT = 240;
// Longer gaps between years look longer, up to a point: 40 empty years shouldn't push the graph off the screen.
const PER_YEAR = 14;
const MAX_EXTRA_GAP = 280;

// Songs from left to right by release year, with the ones without a year at the end.
export function layOutTimeline(payload: SavedVizPayload): GraphLayout {
  const places = placeSongs(payload);
  const byYear = new Map<number, string[]>();
  for (const song of [payload.original, ...payload.connectedSongs]) {
    if (!places.has(song.id)) continue;
    const year = /^\d{4}$/.test(song.releaseYear ?? "") ? Number(song.releaseYear) : Infinity;
    byYear.set(year, [...(byYear.get(year) ?? []), song.id]);
  }

  const positions: GraphLayout["positions"] = new Map();
  const columns: GraphLayout["columns"] = [];
  let x = 0;
  let previous: number | null = null;
  for (const year of [...byYear.keys()].sort((a, b) => (a === b ? 0 : a - b))) {
    if (previous !== null) {
      x += COLUMN_WIDTH + (year === Infinity ? 0 : Math.min((year - previous - 1) * PER_YEAR, MAX_EXTRA_GAP));
    }
    previous = year;
    columns.push({ label: year === Infinity ? "Year unknown" : String(year), x });

    // Each song keeps its lane from the tree, pushed down where two of the same year would overlap.
    let nextFree = 0;
    for (const id of byYear.get(year)!.sort((a, b) => places.get(a)!.lane - places.get(b)!.lane)) {
      const lane = Math.max(places.get(id)!.lane, nextFree);
      positions.set(id, { x, y: lane * ROW_HEIGHT });
      nextFree = lane + 1;
    }
  }
  return { positions, columns };
}
