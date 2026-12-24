import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getUserId } from "../_lib/auth.js";
import { json, loginRequired, serverError } from "../_lib/http.js";
import { getVisualizations } from "../_lib/mongodb.js";

const shareInput = z.object({ id: z.string().min(1).max(100), shared: z.boolean() });

// POST /api/visualizations/share: turn the public link of one of the caller's graphs on or off. Turning it off
// and on again gives a new link, so the old one stays dead.
export async function POST(request: Request) {
  try {
    const ownerId = await getUserId(request);
    if (!ownerId) return loginRequired();

    const parsed = shareInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid share request." }, 400);
    const { id, shared } = parsed.data;

    const collection = await getVisualizations();
    if (shared) {
      // Only when there is no link yet, so sharing twice keeps the first link working.
      await collection.updateOne(
        { _id: id, ownerId, shareId: { $exists: false } },
        { $set: { shareId: randomBytes(16).toString("base64url") } },
      );
    } else {
      await collection.updateOne({ _id: id, ownerId }, { $unset: { shareId: "" } });
    }
    const doc = await collection.findOne({ _id: id, ownerId }, { projection: { shareId: 1 } });
    return doc ? json({ shareId: doc.shareId ?? null }) : json({ error: "Not found." }, 404);
  } catch (error) {
    return serverError(error);
  }
}
