import { getVisualizations } from "../_lib/mongodb.js";
import { getUserId } from "../_lib/auth.js";
import { idFrom, json, loginRequired, serverError, toClient } from "../_lib/http.js";

// GET /api/visualizations/:id: one of the caller's visualizations.
export async function GET(request: Request) {
  try {
    const ownerId = await getUserId(request);
    if (!ownerId) return loginRequired();

    const collection = await getVisualizations();
    const doc = await collection.findOne({ _id: idFrom(request), ownerId });
    return doc ? json({ visualization: toClient(doc) }) : json({ error: "Not found." }, 404);
  } catch (error) {
    return serverError(error);
  }
}

// DELETE /api/visualizations/:id: remove one of the caller's visualizations.
export async function DELETE(request: Request) {
  try {
    const ownerId = await getUserId(request);
    if (!ownerId) return loginRequired();

    const collection = await getVisualizations();
    const result = await collection.deleteOne({ _id: idFrom(request), ownerId });
    return result.deletedCount ? new Response(null, { status: 204 }) : json({ error: "Not found." }, 404);
  } catch (error) {
    return serverError(error);
  }
}
