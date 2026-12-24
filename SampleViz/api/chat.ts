import { createGoogleGenerativeAI, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import { streamText, convertToModelMessages, type UIMessage } from "ai";
import { z } from "zod";
import { clientFrom, secondsUntilAllowed } from "./_lib/rate-limit.js";

const MAX_BODY_CHARS = 200_000;
const MAX_HISTORY = 20;

const song = z.object({ songTitle: z.string().max(300), artistName: z.string().max(300), releaseYear: z.string().max(10).optional() });

const verbs = { sample: "samples", interpolation: "interpolates", parody: "parodies" };
const nameOf = (s: z.infer<typeof song>) => `"${s.songTitle}" by ${s.artistName}${s.releaseYear ? ` (${s.releaseYear})` : ""}`;

const chatInput = z.object({
  // Only the visitor's and the historian's turns: a caller must not be able to add system messages.
  messages: z
    .array(z.looseObject({ role: z.enum(["user", "assistant"]), parts: z.array(z.looseObject({ type: z.string() })) }))
    .min(1),
  songData: z.object({
    original: song,
    connectedSongs: z
      .array(
        song.extend({
          id: z.string().max(100).optional(),
          parentId: z.string().max(100).optional(),
          relationshipType: z.enum(["sample", "interpolation", "parody"]),
        }),
      )
      .max(50),
  }),
});

// The chat shows an error response's body to the visitor as is, so errors are plain sentences.
const failure = (message: string, status: number, headers: Record<string, string> = {}) =>
  new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", ...headers } });

export async function POST(request: Request) {
  const wait = secondsUntilAllowed(clientFrom(request));
  if (wait > 0) {
    const minutes = Math.ceil(wait / 60);
    return failure(
      `You've asked a lot of questions. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      429,
      { "Retry-After": String(wait) },
    );
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) return failure("This conversation is too long. Close the graph and open it again to start a new one.", 413);
    body = JSON.parse(raw);
  } catch {
    return failure("Request body must be JSON.", 400);
  }

  const parsed = chatInput.safeParse(body);
  if (!parsed.success) return failure("Invalid chat request.", 400);
  const { songData } = parsed.data;
  const messages = parsed.data.messages.slice(-MAX_HISTORY) as unknown as UIMessage[];

  // One line per connection, naming both songs, so the historian can follow a sound across generations.
  const connections = songData.connectedSongs
    .map((s) => {
      const parent = s.parentId && songData.connectedSongs.find((other) => other.id === s.parentId);
      return `- ${nameOf(s)} ${verbs[s.relationshipType]} ${nameOf(parent || songData.original)}`;
    })
    .join("\n");

  const systemPrompt = `You are an expert music historian. You are analyzing sample relationships between songs.
The user is viewing a family tree of songs. A song can be built on another connected song, not only on the original.
Original Song: ${nameOf(songData.original)}
Connections:
${connections || "None"}
The years come from Spotify albums and can be those of a reissue.

Please explain:
1. What this relationship means (how the songs are connected, e.g., sampling, interpolation, parody).
2. How the newer song used/sampled/interpolated the original.
3. The historical significance of this connection.
4. When a song is several generations away from the original, how the sound traveled there step by step.
5. Any interesting facts or trivia about the tracks, artists, or sample itself.

Rules:
- If the relationship is not well-documented, clearly state so instead of making things up.
- Format your response using clean Markdown.
- Write in a highly informative, engaging, and professional tone.`;

  try {
    const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY });
    const result = streamText({
      model: google("gemini-3.5-flash"),
      system: systemPrompt,
      messages: await convertToModelMessages(messages),
      // Less thinking before answering: the first words arrive noticeably sooner than on the default level.
      providerOptions: {
        google: { thinkingConfig: { thinkingLevel: "low" } } satisfies GoogleLanguageModelOptions,
      },
    });

    // useChat on the client reads UI message parts (message.parts), which
    // requires the UI message stream protocol, not a plain text stream.
    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("Chat API error:", error);
    return failure("Something went wrong on the server.", 500);
  }
}
