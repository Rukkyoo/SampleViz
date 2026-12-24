import type { SavedVizPayload } from "../types/song";
import { readSession, writeSession } from "./session-store";

// The one graph that has been created but isn't saved to an account yet.
const DRAFT_KEY = "sampleviz_draft";
const listeners = new Set<() => void>();
let draft = readSession<SavedVizPayload>(DRAFT_KEY);

export const getDraft = () => draft;

export function setDraft(next: SavedVizPayload | null) {
  draft = next;
  writeSession(DRAFT_KEY, next);
  listeners.forEach((listener) => listener());
}

export function subscribeToDraft(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
