import type { VisualizationDoc } from "./mongodb.js";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const shorten = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);

// Puts one graph's title, description and preview image into the app's index.html. Chat apps and social sites
// read these tags without running the app's JavaScript.
export function withShareMeta(html: string, doc: VisualizationDoc, origin: string, shareId: string) {
  const { original, connectedSongs } = doc;
  const title = `${shorten(original.songTitle, 80)} by ${shorten(original.artistName, 60)}: sample family tree`;
  const names = connectedSongs.slice(0, 3).map((song) => shorten(song.songTitle, 60)).join(", ");
  const more = connectedSongs.length - 3;
  const description = `See how it lives on in ${names}${more > 0 ? ` and ${more} more` : ""}.`;
  // The version makes apps fetch a fresh image after the graph changes.
  const image = `${origin}/api/shared/image?id=${shareId}&v=${doc.updatedAt.getTime()}`;

  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    ...[
      ["name", "description", description],
      ["name", "robots", "noindex"],
      ["property", "og:type", "website"],
      ["property", "og:site_name", "SampleViz"],
      ["property", "og:title", title],
      ["property", "og:description", description],
      ["property", "og:url", `${origin}/g/${shareId}`],
      ["property", "og:image", image],
      ["property", "og:image:width", "1200"],
      ["property", "og:image:height", "630"],
      ["property", "og:image:alt", `Family tree of ${original.songTitle}`],
      ["name", "twitter:card", "summary_large_image"],
    ].map(([kind, name, content]) => `<meta ${kind}="${name}" content="${escapeHtml(content)}" />`),
  ].join("\n    ");

  return html
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replace(/<meta\s+(?:name="(?:description|robots|twitter:[^"]*)"|property="og:[^"]*")[^>]*>/g, "")
    // A function, because a "$" in a song title is special in a replacement string.
    .replace("</head>", () => `  ${tags}\n  </head>`);
}
