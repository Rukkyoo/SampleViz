import { getVisualizations } from "../_lib/mongodb.js";
import { getUserId } from "../_lib/auth.js";
import { json, loginRequired, serverError, toClient, visualizationInput } from "../_lib/http.js";

// GET /api/visualizations: the caller's saved visualizations, newest first.
export async function GET(request: Request) {
  try {
    const ownerId = await getUserId(request);
    if (!ownerId) return loginRequired();

    const collection = await getVisualizations();
    const docs = await collection.find({ ownerId }).sort({ createdAt: -1 }).limit(200).toArray();
    return json({ visualizations: docs.map(toClient) });
  } catch (error) {
    return serverError(error);
  }
}

// POST /api/visualizations: save a visualization. Saving one that already exists (same original id,
// same owner) updates it, which keeps saving safe to retry.
export async function POST(request: Request) {
  try {
    const ownerId = await getUserId(request);
    if (!ownerId) return loginRequired();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Request body must be JSON." }, 400);
    }

    const parsed = visualizationInput.safeParse(body);
    if (!parsed.success) {
      return json({ error: "Invalid visualization.", issues: parsed.error.issues }, 400);
    }

    const { original, connectedSongs } = parsed.data;
    const { id, ...originalFields } = original;
    const now = new Date();

    const collection = await getVisualizations();
    const doc = await collection.findOneAndUpdate(
      { _id: id, ownerId },
      {
        $set: { original: originalFields, connectedSongs, updatedAt: now },
        $setOnInsert: { ownerId, createdAt: now },
      },
      { upsert: true, returnDocument: "after" },
    );
    return json({ visualization: toClient(doc!) }, 201);
  } catch (error) {
    // The same id saved by a different owner collides on _id; refuse it rather than overwrite.
    if ((error as { code?: number }).code === 11000) {
      return json({ error: "A visualization with this id already exists." }, 409);
    }
    return serverError(error);
  }
}
