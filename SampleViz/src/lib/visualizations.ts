import type { SavedVizPayload } from "../types/song";

export type SavedViz = SavedVizPayload & { createdAt: string; shareId?: string };

const OWNER_KEY = "sampleviz_owner_id";
const LEGACY_KEY = "musicPayload";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.error ?? `Request failed (${response.status})`, response.status);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function listVisualizations(): Promise<SavedViz[]> {
  const { visualizations } = await request<{ visualizations: SavedViz[] }>("/api/visualizations");
  return visualizations;
}

export async function saveVisualization(payload: SavedVizPayload): Promise<SavedViz> {
  const { visualization } = await request<{ visualization: SavedViz }>("/api/visualizations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return visualization;
}

export async function deleteVisualization(id: string): Promise<void> {
  await request<void>(`/api/visualizations/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// Turns the public link on or off, and returns its id while it is on.
export async function setShared(id: string, shared: boolean): Promise<string | undefined> {
  const { shareId } = await request<{ shareId: string | null }>("/api/visualizations/share", {
    method: "POST",
    body: JSON.stringify({ id, shared }),
  });
  return shareId ?? undefined;
}

export async function getSharedVisualization(shareId: string): Promise<SavedVizPayload> {
  const { visualization } = await request<{ visualization: SavedVizPayload }>(`/api/shared/${encodeURIComponent(shareId)}`);
  return visualization;
}

// Before there were accounts, this browser had a random id that owned its graphs. Hand them to the account.
export async function claimBrowserVisualizations(): Promise<void> {
  let ownerId: string | null;
  try {
    ownerId = localStorage.getItem(OWNER_KEY);
  } catch {
    return;
  }
  if (!ownerId) return;
  await request("/api/visualizations/claim", { method: "POST", body: JSON.stringify({ ownerId }) });
  localStorage.removeItem(OWNER_KEY);
}

// Visualizations used to live only in this browser's localStorage. Copy any that are still there into
// the database once, then clear them. Saving is an upsert by id, so an interrupted import can safely re-run.
export async function importLocalVisualizations(): Promise<void> {
  let stored: string | null;
  try {
    stored = localStorage.getItem(LEGACY_KEY);
  } catch {
    return;
  }
  if (!stored) return;

  let items: SavedVizPayload[];
  try {
    const parsed = JSON.parse(stored);
    items = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" ? [parsed] : [];
  } catch {
    items = [];
  }

  // Items the server rejects stay in localStorage so nothing is silently lost; everything else moves.
  const failed: SavedVizPayload[] = [];
  for (const item of items) {
    if (!item?.original || !Array.isArray(item.connectedSongs) || item.connectedSongs.length === 0) continue;
    try {
      await saveVisualization({ ...item, original: { ...item.original, id: item.original.id || crypto.randomUUID() } });
    } catch {
      failed.push(item);
    }
  }
  if (failed.length) localStorage.setItem(LEGACY_KEY, JSON.stringify(failed));
  else localStorage.removeItem(LEGACY_KEY);
}
