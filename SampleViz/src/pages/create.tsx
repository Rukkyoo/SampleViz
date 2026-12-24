import { useEffect, useRef, useState } from "react";
import { useBlocker, useNavigate, useSearchParams } from "react-router";
import { useDocumentTitle } from "../hooks/use-document-title";
import { Button } from "../components/lightswind/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/lightswind/card";
import { Input } from "../components/lightswind/input";
import type { SongEntry, RelationshipType, SavedVizPayload } from "../types/song";
import { MAX_CONNECTED_SONGS } from "../lib/family-tree";
import { getSongDetails, getSpotifyTrackId, noTrackMetadata, type TrackMetadata } from "../lib/spotify";
import { ApiError, saveVisualization } from "../lib/visualizations";
import { authClient } from "../lib/auth-client";
import { getDraft, setDraft } from "../lib/draft";
import { readSession, writeSession } from "../lib/session-store";
import { useConfirm } from "../hooks/use-confirm";
import { toast } from "../hooks/use-toast";
import { FaSpinner, FaCompactDisc } from "react-icons/fa";

const ORIGINAL = "original";

const createSongEntry = (): SongEntry => ({
  id: crypto.randomUUID(),
  relationshipType: "sample",
  spotifyUrl: "",
  artistName: "",
  songTitle: "",
});

const FORM_KEY = "sampleviz_create_form";

interface StoredForm {
  originalUrl: string;
  originalArtist: string;
  originalTitle: string;
  originalMetadata: TrackMetadata;
  connectedSongs: SongEntry[];
}

const hasDetails = (song: SongEntry) => Boolean(song.spotifyUrl.trim() || song.songTitle.trim() || song.artistName.trim() || song.releaseYear);

export default function CreatePage() {
  // Left over from before a reload or a login, so nothing has to be typed again.
  const [restored] = useState(() => readSession<StoredForm>(FORM_KEY));
  const [originalUrl, setOriginalUrl] = useState(restored?.originalUrl ?? "");
  const [originalArtist, setOriginalArtist] = useState(restored?.originalArtist ?? "");
  useDocumentTitle("Create a graph: SampleViz");
  const [searchParams] = useSearchParams();
  // Landing page examples prefill the original song title via ?q=
  const [originalTitle, setOriginalTitle] = useState(() => restored?.originalTitle ?? searchParams.get("q") ?? "");
  const [originalMetadata, setOriginalMetadata] = useState<TrackMetadata>(restored?.originalMetadata ?? {});

  const [connectedSongs, setConnectedSongs] = useState<SongEntry[]>(() => restored?.connectedSongs ?? [createSongEntry()]);
  // Both are keyed by connected song id, or ORIGINAL for the original song.
  const [lookupLoading, setLookupLoading] = useState<Record<string, boolean>>({});
  const [linkErrors, setLinkErrors] = useState<Record<string, string>>({});
  const latestUrl = useRef<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { data: session, isPending: isSessionPending } = authClient.useSession();

  // A title that only came from a landing page example isn't the visitor's own work.
  const isDirty =
    Boolean(originalUrl.trim() || originalArtist.trim() || originalMetadata.releaseYear) ||
    originalTitle.trim() !== (searchParams.get("q") ?? "").trim() ||
    connectedSongs.length > 1 ||
    connectedSongs.some(hasDetails);

  useEffect(() => {
    const form: StoredForm = { originalUrl, originalArtist, originalTitle, originalMetadata, connectedSongs };
    writeSession(FORM_KEY, isDirty ? form : null);
  }, [isDirty, originalUrl, originalArtist, originalTitle, originalMetadata, connectedSongs]);

  // Ask before another page replaces a half-filled form, unless it was just turned into a graph.
  const isSubmitted = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && !isSubmitted.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    confirm({
      title: "Leave without creating your graph?",
      description: "The songs you've filled in will be lost.",
      confirmLabel: "Leave page",
      cancelLabel: "Keep editing",
    }).then((confirmed) => {
      if (!confirmed) return blocker.reset();
      writeSession(FORM_KEY, null);
      blocker.proceed();
    });
  }, [blocker, confirm]);

  const totalCounts = connectedSongs.reduce(
    (counts, song) => {
      counts[song.relationshipType] += 1;
      return counts;
    },
    { sample: 0, interpolation: 0, parody: 0 } as Record<RelationshipType, number>,
  );

  // Fill in a song's details from its Spotify link. `apply` gets the metadata that belongs to the current
  // link (cleared while there is none), plus the title and artist once the track is found.
  const lookUpTrack = async (
    key: string,
    url: string,
    apply: (details: TrackMetadata & { artistName?: string; songTitle?: string }) => void,
  ) => {
    latestUrl.current[key] = url;
    setLinkErrors((prev) => ({ ...prev, [key]: "" }));
    apply(noTrackMetadata);

    const trackId = getSpotifyTrackId(url);
    setLookupLoading((prev) => ({ ...prev, [key]: trackId !== null }));
    if (!trackId) return;

    // The link may change again while a lookup is running; only the latest one counts.
    const isCurrent = () => latestUrl.current[key] === url;
    try {
      const details = await getSongDetails(trackId);
      if (isCurrent()) apply(details);
    } catch (err) {
      console.error("Error fetching track details:", err);
      if (!isCurrent()) return;
      setLinkErrors((prev) => ({
        ...prev,
        [key]: "Couldn't load that track from Spotify. Check the link, or type the title and artist yourself.",
      }));
    } finally {
      if (isCurrent()) setLookupLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleOriginalUrl = (url: string) => {
    setOriginalUrl(url);
    lookUpTrack(ORIGINAL, url, ({ artistName, songTitle, ...metadata }) => {
      if (artistName !== undefined) setOriginalArtist(artistName);
      if (songTitle !== undefined) setOriginalTitle(songTitle);
      setOriginalMetadata((current) => ({ ...current, ...metadata }));
    });
  };

  const handleConnectedUrl = (id: string, url: string) => {
    handleSongChange(id, "spotifyUrl", url);
    lookUpTrack(id, url, (details) =>
      setConnectedSongs((current) => current.map((song) => (song.id === id ? { ...song, ...details } : song))),
    );
  };

  // Checked when leaving the field, so nobody is told off halfway through typing.
  const checkLink = (key: string, url: string) => {
    if (!url.trim() || getSpotifyTrackId(url)) return;
    setLinkErrors((prev) => ({
      ...prev,
      [key]: "That isn't a Spotify track link. It should look like https://open.spotify.com/track/...",
    }));
  };

  const handleSongChange = (id: string, field: keyof SongEntry, value: string) => {
    setConnectedSongs((current) =>
      current.map((song) => (song.id === id ? { ...song, [field]: value } : song)),
    );
  };

  const handleRelationshipType = (id: string, type: RelationshipType) => {
    setConnectedSongs((current) =>
      current.map((song) => (song.id === id ? { ...song, relationshipType: type } : song)),
    );
  };

  const addSong = () => {
    setConnectedSongs((current) => [...current, createSongEntry()]);
  };

  const removeSong = async (id: string) => {
    const song = connectedSongs.find((entry) => entry.id === id);
    if (song && hasDetails(song)) {
      const confirmed = await confirm({
        title: `Remove ${song.songTitle.trim() ? `"${song.songTitle.trim()}"` : "this song"}?`,
        description: "The details you filled in for it will be lost.",
        confirmLabel: "Remove song",
      });
      if (!confirmed) return;
    }
    setConnectedSongs((current) => current.filter((song) => song.id !== id));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    const payload: SavedVizPayload = {
      original: {
        id: crypto.randomUUID(),
        spotifyUrl: originalUrl,
        artistName: originalArtist,
        songTitle: originalTitle,
        ...originalMetadata,
        releaseYear: originalMetadata.releaseYear || undefined,
      },
      connectedSongs: connectedSongs.map((song) => ({ ...song, releaseYear: song.releaseYear || undefined })),
    };

    const finish = (openId?: string) => {
      isSubmitted.current = true;
      writeSession(FORM_KEY, null);
      navigate(openId ? `/my-viz?open=${encodeURIComponent(openId)}` : "/my-viz");
    };

    // Without an account the graph opens unsaved, and My Viz offers to log in and save it.
    const openUnsaved = async () => {
      if (getDraft()) {
        const confirmed = await confirm({
          title: "Replace your unsaved graph?",
          description: "You already have a graph that isn't saved. Creating this one deletes it. Log in first to keep both.",
          confirmLabel: "Replace it",
        });
        if (!confirmed) return;
      }
      setDraft(payload);
      finish();
    };

    // Keep the form filled in if the save fails, so nothing has to be typed again.
    setIsSaving(true);
    try {
      if (!session && !isSessionPending) return await openUnsaved();
      const saved = await saveVisualization(payload);
      finish(saved.original.id);
    } catch (error) {
      // The login ended since this page was opened.
      if (error instanceof ApiError && error.status === 401) return await openUnsaved();
      toast.destructive({
        title: "Couldn't save your visualization",
        description: error instanceof Error ? error.message : "Check your connection and try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 xl:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-8">
            <div className="max-w-3xl space-y-4">
              <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">Create Your Sample Visualizer here</p>
              <h1 className="text-4xl font-semibold tracking-tight text-slate-50 sm:text-5xl space-grotesk">
                Start with the original song, then add the songs that either <a className="underline text-blue-200 cursor-pointer" href="https://en.wikipedia.org/wiki/Sampling_(music)" target="_blank" rel="noopener noreferrer">sampled,</a> <a className="underline text-blue-200 cursor-pointer" href="https://en.wikipedia.org/wiki/Interpolation_(popular_music)" target="_blank" rel="noopener noreferrer">interpolated,</a> or <a className="underline text-blue-200 cursor-pointer" href="https://en.wikipedia.org/wiki/Parody_music" target="_blank" rel="noopener noreferrer">parodied</a> it.
              </h1>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
              <section aria-labelledby="original-song-heading" className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p id="original-song-heading" className="text-sm font-semibold uppercase tracking-[0.28em] text-slate-300">
                      1. Original Song
                    </p>
                    <p className="mt-2 max-w-2xl text-sm text-slate-400">
                      The source — the song that was sampled, interpolated, or parodied.
                    </p>
                  </div>
                </div>

                <Card className="border border-slate-800/80 py-5 bg-slate-900/80 shadow-xl">
                  <CardContent className="space-y-6">
                    <div className="grid gap-4">
                      <div className="grid gap-2">
                        <label htmlFor="original-spotify-url" className="text-sm font-medium text-slate-200 flex items-center gap-2">
                          Spotify URL {lookupLoading[ORIGINAL] && <FaSpinner className="animate-spin text-cyan-400 text-xs" />}
                        </label>
                        <div className="relative" onBlur={() => checkLink(ORIGINAL, originalUrl)}>
                          <Input
                            id="original-spotify-url"
                            value={originalUrl}
                            onChange={(event) => handleOriginalUrl(event.target.value)}
                            aria-invalid={Boolean(linkErrors[ORIGINAL])}
                            aria-describedby="original-spotify-url-error"
                            placeholder="https://open.spotify.com/track/..."
                            autoComplete="off"
                            required
                          />
                        </div>
                        <p id="original-spotify-url-error" role="status" className="text-sm text-red-300 empty:hidden">{linkErrors[ORIGINAL]}</p>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_7rem]">
                        <div className="grid gap-2">
                          <label htmlFor="original-song-title" className="text-sm font-medium text-slate-200">
                            Song Title
                          </label>
                          <Input
                            id="original-song-title"
                            value={originalTitle}
                            onChange={(event) => setOriginalTitle(event.target.value)}
                            placeholder="e.g. Distant Lover"
                            autoComplete="off"
                            required
                          />
                        </div>

                        <div className="grid gap-2">
                          <label htmlFor="original-artist-name" className="text-sm font-medium text-slate-200">
                            Artist Name
                          </label>
                          <Input
                            id="original-artist-name"
                            value={originalArtist}
                            onChange={(event) => setOriginalArtist(event.target.value)}
                            placeholder="e.g. Marvin Gaye"
                            autoComplete="off"
                            required
                          />
                        </div>

                        <div className="grid gap-2">
                          <label htmlFor="original-year" className="text-sm font-medium text-slate-200">
                            Year
                          </label>
                          <Input
                            id="original-year"
                            value={originalMetadata.releaseYear ?? ""}
                            onChange={(event) => setOriginalMetadata((current) => ({ ...current, releaseYear: event.target.value }))}
                            placeholder="e.g. 1973"
                            inputMode="numeric"
                            pattern="\d{4}"
                            maxLength={4}
                            title="Four digits, such as 1973"
                            autoComplete="off"
                          />
                        </div>
                      </div>
                      <p className="text-sm text-slate-400">
                        The year is optional and places the song on the timeline. Spotify sometimes gives the year of a reissue, so check it.
                      </p>
                    </div>

                    {/* Metadata Visualizer */}
                    {originalMetadata.albumArtUrl && (
                      <div className="flex items-center gap-4 rounded-2xl bg-slate-950/70 border border-slate-800/70 p-3.5 transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 starting:scale-[0.97] motion-reduce:starting:scale-100">
                        <div className="relative group shrink-0">
                          <img
                            src={originalMetadata.albumArtUrl}
                            alt={originalMetadata.albumName}
                            className="h-16 w-16 rounded-xl object-cover shadow-lg border border-slate-850"
                          />
                          <FaCompactDisc className="absolute -bottom-1 -right-1 text-slate-400 bg-slate-950 rounded-full text-base p-0.5 animate-[spin_10s_linear_infinite] motion-reduce:animate-none" />
                        </div>
                        <div className="overflow-hidden leading-tight flex-1">
                          <p className="text-xs uppercase tracking-wider text-slate-400">Spotify Metadata</p>
                          <p className="font-semibold text-slate-100 truncate text-sm mt-0.5">{originalTitle}</p>
                          <p className="text-xs text-slate-300 truncate mt-0.5">
                            Album: <span className="font-medium text-slate-200">{originalMetadata.albumName}</span> • Release: <span className="font-medium text-slate-200">{originalMetadata.releaseYear}</span>
                          </p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </section>

              <section aria-labelledby="connected-songs-heading" className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p id="connected-songs-heading" className="text-sm font-semibold uppercase tracking-[0.28em] text-slate-300">
                      2. Connected Songs
                    </p>
                    <p className="mt-2 max-w-2xl text-sm text-slate-400">
                      Add each song that samples, interpolates, or parodies the original. Once the graph opens, you can add the songs built on these too.
                    </p>
                  </div>
                </div>

                <div className="space-y-5">
                  {connectedSongs.map((song, index) => {
                    const isLoading = lookupLoading[song.id] || false;
                    return (
                      <Card key={song.id} className="border border-slate-800/80 bg-slate-900/80 shadow-xl transition-[opacity,translate] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 starting:translate-y-2 motion-reduce:starting:translate-y-0">
                        <CardHeader className="flex flex-col gap-4 border-b border-slate-800/70 pb-4 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-300">
                              Song {index + 1}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-white bg-red-500 hover:bg-red-800 hover:text-white cursor-pointer border-slate-700 hover:border-slate-500 transition-[background-color,border-color,color,scale] duration-150 ease-out active:scale-[0.97] active:transform-none! motion-reduce:active:scale-100"
                            onClick={() => removeSong(song.id)}
                            disabled={connectedSongs.length === 1}
                            title={connectedSongs.length === 1 ? "A graph needs at least one connected song" : undefined}
                          >
                            Remove
                          </Button>
                        </CardHeader>

                        <CardContent className="space-y-5">
                          <fieldset className="space-y-4">
                            <legend className="sr-only">Relationship type for song {index + 1}</legend>
                            <div className="grid grid-cols-3 gap-3 mt-5 w-fit">
                              {(["sample", "interpolation", "parody"] as RelationshipType[]).map((type) => {
                                const labelText =
                                  type === "sample"
                                    ? "Sample"
                                    : type === "interpolation"
                                      ? "Interpolation"
                                      : "Parody";
                                const isActive = song.relationshipType === type;
                                return (
                                  <button
                                    key={type}
                                    type="button"
                                    onClick={() => handleRelationshipType(song.id, type)}
                                    className={`rounded-full border px-3 py-2 text-sm font-semibold transition-[background-color,border-color,color,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100 ${isActive
                                      ? type === "sample"
                                        ? "border-cyan-400 bg-cyan-500/10 text-cyan-200"
                                        : type === "interpolation"
                                          ? "border-violet-400 bg-violet-500/10 text-violet-200"
                                          : "border-amber-400 bg-amber-500/10 text-amber-200"
                                      : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500 hover:bg-slate-900"
                                      }`}
                                  >
                                    {labelText}
                                  </button>
                                );
                              })}
                            </div>
                          </fieldset>

                          <div className="grid gap-4">
                            <div className="grid gap-2" onBlur={() => checkLink(song.id, song.spotifyUrl)}>
                              <label htmlFor={`connected-url-${song.id}`} className="text-sm font-medium text-slate-200 flex items-center gap-2">
                                Spotify URL {isLoading && <FaSpinner className="animate-spin text-cyan-400 text-xs" />}
                              </label>
                              <Input
                                id={`connected-url-${song.id}`}
                                value={song.spotifyUrl}
                                onChange={(event) => handleConnectedUrl(song.id, event.target.value)}
                                aria-invalid={Boolean(linkErrors[song.id])}
                                aria-describedby={`connected-url-error-${song.id}`}
                                placeholder="https://open.spotify.com/track/..."
                                autoComplete="off"
                                required
                              />
                              <p id={`connected-url-error-${song.id}`} role="status" className="text-sm text-red-300 empty:hidden">{linkErrors[song.id]}</p>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_7rem]">
                              <div className="grid gap-2">
                                <label htmlFor={`connected-title-${song.id}`} className="text-sm font-medium text-slate-200">
                                  Song Title
                                </label>
                                <Input
                                  id={`connected-title-${song.id}`}
                                  value={song.songTitle}
                                  onChange={(event) => handleSongChange(song.id, "songTitle", event.target.value)}
                                  placeholder="e.g. Spaceship"
                                  autoComplete="off"
                                  required
                                />
                              </div>

                              <div className="grid gap-2">
                                <label htmlFor={`connected-artist-${song.id}`} className="text-sm font-medium text-slate-200">
                                  Artist Name
                                </label>
                                <Input
                                  id={`connected-artist-${song.id}`}
                                  value={song.artistName}
                                  onChange={(event) => handleSongChange(song.id, "artistName", event.target.value)}
                                  placeholder="e.g. Kanye West"
                                  autoComplete="off"
                                  required
                                />
                              </div>

                              <div className="grid gap-2">
                                <label htmlFor={`connected-year-${song.id}`} className="text-sm font-medium text-slate-200">
                                  Year
                                </label>
                                <Input
                                  id={`connected-year-${song.id}`}
                                  value={song.releaseYear ?? ""}
                                  onChange={(event) => handleSongChange(song.id, "releaseYear", event.target.value)}
                                  placeholder="e.g. 2004"
                                  inputMode="numeric"
                                  pattern="\d{4}"
                                  maxLength={4}
                                  title="Four digits, such as 1973"
                                  autoComplete="off"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Metadata Visualizer */}
                          {song.albumArtUrl && (
                            <div className="flex items-center gap-4 rounded-2xl bg-slate-950/70 border border-slate-800/70 p-3.5 transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 starting:scale-[0.97] motion-reduce:starting:scale-100">
                              <div className="relative shrink-0">
                                <img
                                  src={song.albumArtUrl}
                                  alt={song.albumName}
                                  className="h-14 w-14 rounded-xl object-cover border border-slate-800"
                                />
                                <FaCompactDisc className="absolute -bottom-1 -right-1 text-slate-400 bg-slate-950 rounded-full text-sm p-0.5 animate-[spin_10s_linear_infinite] motion-reduce:animate-none" />
                              </div>
                              <div className="overflow-hidden leading-tight flex-1">
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Spotify Metadata</p>
                                <p className="font-semibold text-slate-100 truncate text-xs mt-0.5">{song.songTitle}</p>
                                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                  Album: <span className="font-medium text-slate-200">{song.albumName}</span> • Release: <span className="font-medium text-slate-200">{song.releaseYear}</span>
                                </p>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
                <div className="flex justify-between flex-col gap-4 sm:flex-row">
                  <Button type="button" variant="secondary" size="lg" className="w-80 rounded-full cursor-pointer justify-center bg-cyan-500 text-slate-950 hover:bg-cyan-800 transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97] active:transform-none! motion-reduce:active:scale-100" onClick={addSong} disabled={connectedSongs.length >= MAX_CONNECTED_SONGS}>
                    + Add Another Song
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSaving}
                    variant="custom"
                    size="lg"
                    className="rounded-full bg-cyan-500 px-8 py-3 font-semibold text-slate-950 cursor-pointer hover:bg-cyan-300 transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97] active:transform-none! motion-reduce:active:scale-100"
                  >
                    <span className="grid" aria-live="polite">
                      <span
                        className={`[grid-area:1/1] transition-[opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:blur-none ${isSaving ? "opacity-0 blur-[2px]" : "opacity-100 blur-0"}`}
                        aria-hidden={isSaving}
                      >
                        Create Visualization
                      </span>
                      <span
                        className={`[grid-area:1/1] transition-[opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:blur-none ${isSaving ? "opacity-100 blur-0" : "opacity-0 blur-[2px]"}`}
                        aria-hidden={!isSaving}
                      >
                        Saving…
                      </span>
                    </span>
                  </Button>
                </div>
              </section>

              <section aria-labelledby="visualize-heading" className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p id="visualize-heading" className="text-sm font-semibold uppercase tracking-[0.28em] text-slate-300">
                      3. Visualize
                    </p>
                    <p className="mt-2 max-w-2xl text-sm text-slate-400">
                      Generate your constellation graph.
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-slate-900 px-3 py-1 text-xs text-slate-300 ring-1 ring-slate-700">
                    Your graph will open in the interactive constellation viewer
                  </span>
                </div>

                <Card className="border border-slate-800/80 bg-slate-900/80 shadow-xl">
                  <CardContent className="space-y-4 py-5">
                    <div className="rounded-3xl border border-slate-800/70 bg-slate-950/90 px-4 py-4 text-sm text-slate-300">
                      <div className="font-medium text-slate-100 break-words">
                        {originalTitle.trim() || "Your original song"}
                        {originalArtist.trim() && ` — ${originalArtist.trim()}`}
                      </div>
                      <div className="mt-2 text-sm text-slate-400">
                        1 original · {totalCounts.sample} sample · {totalCounts.interpolation} interpolation · {totalCounts.parody} parody
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </section>
            </form>
          </div>

          <aside className="space-y-6">
            <Card className="border border-slate-800/80 bg-slate-900/80 shadow-xl">
              <CardHeader spacing="compact">
                <CardTitle as="h2" size="lg" className="space-grotesk text-white">
                  Relationship Legend
                </CardTitle>
                <CardDescription>
                  Choose how each connected song relates to the original.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-950/90 px-4 py-3">
                    <span className="inline-flex h-3 w-3 shrink-0 rounded-full bg-cyan-400" />
                    <p className="text-sm text-slate-300">Sample — uses a portion of the original recording.</p>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-950/90 px-4 py-3">
                    <span className="inline-flex h-3 w-3 shrink-0 rounded-full bg-violet-400" />
                    <p className="text-sm text-slate-300">Interpolation — re-records elements without using original audio.</p>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-950/90 px-4 py-3">
                    <span className="inline-flex h-3 w-3 shrink-0 rounded-full bg-amber-400" />
                    <p className="text-sm text-slate-300">Parody — imitates the work for comic or critical effect.</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-800/80 bg-slate-900/80 shadow-xl">
              <CardHeader spacing="compact">
                <CardTitle as="h2" size="lg" className="space-grotesk text-white">
                  Quick Example
                </CardTitle>
                <CardDescription>
                  Distant Lover is a classic source track. Add related songs to build your graph.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-3xl bg-slate-950/90 p-4 text-sm text-slate-300">
                  <p className="font-medium text-slate-100">Distant Lover — Marvin Gaye</p>
                  <p className="mt-2 text-slate-400">Sampled by Kanye West on this popular track from his College Dropout album — Spaceship.</p>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
      </section>
    </div>
  );
}