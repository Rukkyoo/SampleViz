import { idFrom } from "./http.js";
import { getVisualizations } from "./mongodb.js";

// The graph behind a public link, or null when there is none (or it was switched off).
export async function findShared(request: Request) {
  const shareId = idFrom(request);
  if (!/^[\w-]{22}$/.test(shareId)) return null;
  const collection = await getVisualizations();
  return collection.findOne({ shareId });
}
