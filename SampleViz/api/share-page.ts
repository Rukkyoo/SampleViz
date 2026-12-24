import { findShared } from "./_lib/shared.js";
import { withShareMeta } from "./_lib/share-meta.js";

// GET /g/:shareId (see vercel.json): the normal app page, plus the tags that give the link its preview.
export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  // The cookie lets this through on preview deployments, which are behind a Vercel login.
  const [page, doc] = await Promise.all([
    fetch(`${origin}/index.html`, { headers: { cookie: request.headers.get("cookie") ?? "" } }),
    // Without the database the app still opens, and says itself that the graph can't be loaded.
    findShared(request).catch((error) => {
      console.error("Share page error:", error);
      return undefined;
    }),
  ]);
  if (!page.ok) return new Response("This page couldn't be loaded. Try again.", { status: 502 });

  const html = await page.text();
  return new Response(doc ? withShareMeta(html, doc, origin, doc.shareId!) : html, {
    status: doc === null ? 404 : 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
