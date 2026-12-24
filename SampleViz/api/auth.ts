import { getAuth } from "./_lib/auth.js";
import { serverError } from "./_lib/http.js";

// Everything under /api/auth/ (login, Google's callback, session, logout). vercel.json sends it all here.
async function handle(request: Request) {
  try {
    return await getAuth().handler(request);
  } catch (error) {
    return serverError(error);
  }
}

export { handle as GET, handle as POST };
