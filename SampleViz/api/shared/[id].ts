import { json, serverError, toPublic } from "../_lib/http.js";
import { findShared } from "../_lib/shared.js";

// GET /api/shared/:shareId: a graph with a public link. No login needed.
export async function GET(request: Request) {
  try {
    const doc = await findShared(request);
    return doc ? json({ visualization: toPublic(doc) }) : json({ error: "Not found." }, 404);
  } catch (error) {
    return serverError(error);
  }
}
