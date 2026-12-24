import { z } from "zod";
import { getUserId } from "../_lib/auth.js";
import { json, loginRequired, serverError } from "../_lib/http.js";
import { getVisualizations } from "../_lib/mongodb.js";

// Must stay a UUID: account ids are not UUIDs, so nobody can use this to take over another account's graphs.
const claimInput = z.object({ ownerId: z.uuid() });

// POST /api/visualizations/claim: before there were accounts, graphs belonged to a random id kept in the
// browser. Whoever holds that id can move its graphs into their account.
export async function POST(request: Request) {
  try {
    const userId = await getUserId(request);
    if (!userId) return loginRequired();

    const parsed = claimInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid browser id." }, 400);

    const collection = await getVisualizations();
    const result = await collection.updateMany({ ownerId: parsed.data.ownerId }, { $set: { ownerId: userId } });
    return json({ claimed: result.modifiedCount });
  } catch (error) {
    return serverError(error);
  }
}
