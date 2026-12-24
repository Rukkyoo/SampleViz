import { MongoClient, type Collection, type Db } from "mongodb";
import type { RelationshipType } from "../../src/types/song.js";

export interface StoredSong {
  id: string;
  parentId?: string;
  relationshipType: RelationshipType;
  spotifyUrl: string;
  artistName: string;
  songTitle: string;
  albumName?: string;
  albumArtUrl?: string;
  releaseYear?: string;
  durationMs?: number;
  popularity?: number;
  spotifyId?: string;
}

// One saved visualization. `_id` is the original song's client-generated id, so saving the same
// visualization twice (for example during the localStorage import) updates it instead of duplicating it.
export interface VisualizationDoc {
  _id: string;
  ownerId: string;
  original: Omit<StoredSong, "id" | "relationshipType">;
  connectedSongs: StoredSong[];
  // Set while the graph has a public link. It is random and separate from _id, so a link can be switched off.
  shareId?: string;
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  // Reused across hot reloads in dev and across invocations of a warm serverless instance.
  var _sampleVizMongo: MongoClient | undefined;
  var _sampleVizIndexes: Promise<string[]> | undefined;
}

// The driver connects on the first query, and tries again on the next one if that fails.
export function getClient(): MongoClient {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  return (globalThis._sampleVizMongo ??= new MongoClient(uri, { maxPoolSize: 10 }));
}

export function getDb(): Db {
  return getClient().db(process.env.MONGODB_DB || "sampleviz");
}

export async function getVisualizations(): Promise<Collection<VisualizationDoc>> {
  const collection = getDb().collection<VisualizationDoc>("visualizations");
  globalThis._sampleVizIndexes ??= collection.createIndexes([
    { key: { ownerId: 1, createdAt: -1 } },
    { key: { shareId: 1 }, unique: true, sparse: true },
  ]);
  await globalThis._sampleVizIndexes.catch((error) => {
    // Let the next request retry instead of remembering the failure forever.
    globalThis._sampleVizIndexes = undefined;
    throw error;
  });
  return collection;
}
