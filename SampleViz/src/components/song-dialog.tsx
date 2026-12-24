import { useRef, useState, type FormEvent } from "react";
import type { RelationshipType, SongEntry } from "../types/song";
import { getSongDetails, getSpotifyTrackId, noTrackMetadata } from "../lib/spotify";
import { primaryButton, quietButton } from "../lib/button-styles";
import { relationshipCopy } from "../data/landing";
import { ModalDialog } from "./modal-dialog";

const inputStyle =
    "w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-cyan-400 aria-invalid:border-red-400";
const types = Object.keys(relationshipCopy) as RelationshipType[];

// Adds or edits one song. Without a relationship type it is the original, which has none to choose.
export function SongDialog({ title, song: initial, builtOn, onSave, onClose }: {
    title: string;
    song: SongEntry | Omit<SongEntry, "relationshipType">;
    builtOn?: string;
    onSave: (song: SongEntry) => Promise<void>;
    onClose: () => void;
}) {
    const [song, setSong] = useState(initial as SongEntry);
    const [isLookingUp, setIsLookingUp] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [linkError, setLinkError] = useState("");
    const [saveError, setSaveError] = useState("");
    const latestUrl = useRef(initial.spotifyUrl);
    const update = (changes: Partial<SongEntry>) => setSong((current) => ({ ...current, ...changes }));

    const handleUrl = async (spotifyUrl: string) => {
        latestUrl.current = spotifyUrl;
        setLinkError("");
        // The old track's cover and album don't belong to the new link.
        update({ ...noTrackMetadata, spotifyUrl });
        const trackId = getSpotifyTrackId(spotifyUrl);
        setIsLookingUp(trackId !== null);
        if (!trackId) return;
        // The link may change again while a lookup is running; only the latest one counts.
        const isCurrent = () => latestUrl.current === spotifyUrl;
        try {
            const details = await getSongDetails(trackId);
            if (isCurrent()) update(details);
        } catch {
            if (isCurrent()) setLinkError("Couldn't load that track from Spotify. Check the link, or fill in the details yourself.");
        } finally {
            if (isCurrent()) setIsLookingUp(false);
        }
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (song.spotifyUrl.trim() && !getSpotifyTrackId(song.spotifyUrl)) {
            setLinkError("That isn't a Spotify track link. It should look like https://open.spotify.com/track/...");
            return;
        }
        setIsSaving(true);
        setSaveError("");
        try {
            await onSave({
                ...song,
                songTitle: song.songTitle.trim(),
                artistName: song.artistName.trim(),
                releaseYear: song.releaseYear?.trim() || undefined,
            });
            onClose();
        } catch (error) {
            setSaveError(error instanceof Error ? error.message : "Check your connection and try again.");
            setIsSaving(false);
        }
    };

    return (
        <ModalDialog title={title} onClose={() => !isSaving && onClose()}>
            <form onSubmit={handleSubmit} className="space-y-5">
                {song.relationshipType && (
                    <fieldset>
                        <legend className="text-sm font-medium text-slate-200 wrap-anywhere">How does it use “{builtOn}”?</legend>
                        <div className="mt-2 grid gap-2 sm:grid-cols-3">
                            {types.map((type) => (
                                <label key={type} className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 px-3 py-2.5 text-sm text-slate-200 hover:border-slate-500 has-checked:border-cyan-400 has-checked:bg-cyan-500/10 has-focus-visible:outline-2 has-focus-visible:outline-cyan-400">
                                    <input
                                        type="radio"
                                        name="relationship"
                                        checked={song.relationshipType === type}
                                        onChange={() => update({ relationshipType: type })}
                                        className="accent-cyan-400"
                                    />
                                    {relationshipCopy[type].name}
                                </label>
                            ))}
                        </div>
                        <p className="mt-2 text-xs text-slate-400">{relationshipCopy[song.relationshipType].definition}</p>
                    </fieldset>
                )}

                <div className="grid gap-2">
                    <label htmlFor="song-url" className="text-sm font-medium text-slate-200">Spotify link</label>
                    <input
                        className={inputStyle}
                        id="song-url"
                        value={song.spotifyUrl}
                        onChange={(event) => handleUrl(event.target.value)}
                        placeholder="https://open.spotify.com/track/..."
                        maxLength={500}
                        autoComplete="off"
                        aria-invalid={Boolean(linkError)}
                        aria-describedby="song-url-help"
                    />
                    <p id="song-url-help" role="status" className={`text-xs ${linkError ? "text-red-300" : "text-slate-400"}`}>
                        {linkError || (isLookingUp ? "Looking up the track…" : "Paste a link to fill in the rest.")}
                    </p>
                </div>

                <div className="grid gap-2">
                    <label htmlFor="song-title" className="text-sm font-medium text-slate-200">Song title</label>
                    <input className={inputStyle} id="song-title" value={song.songTitle} onChange={(event) => update({ songTitle: event.target.value })} maxLength={300} pattern=".*\S.*" autoComplete="off" required />
                </div>

                <div className="grid gap-5 sm:grid-cols-[1fr_7rem]">
                    <div className="grid gap-2">
                        <label htmlFor="song-artist" className="text-sm font-medium text-slate-200">Artist</label>
                        <input className={inputStyle} id="song-artist" value={song.artistName} onChange={(event) => update({ artistName: event.target.value })} maxLength={300} pattern=".*\S.*" autoComplete="off" required />
                    </div>
                    <div className="grid gap-2">
                        <label htmlFor="song-year" className="text-sm font-medium text-slate-200">Year</label>
                        <input className={inputStyle} id="song-year" value={song.releaseYear ?? ""} onChange={(event) => update({ releaseYear: event.target.value })} inputMode="numeric" pattern="\d{4}" title="Four digits, such as 1969" maxLength={4} autoComplete="off" aria-describedby="song-year-help" />
                    </div>
                </div>
                <p id="song-year-help" className="text-xs text-slate-400">
                    Places the song on the timeline. Spotify sometimes gives the year of a reissue, so check it.
                </p>

                <p role="alert" className="text-sm text-red-300 empty:hidden">{saveError && `Couldn't save the song. ${saveError}`}</p>
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button type="button" onClick={onClose} disabled={isSaving} className={quietButton}>Cancel</button>
                    <button type="submit" disabled={isSaving || isLookingUp} className={primaryButton}>{isSaving ? "Saving…" : "Save song"}</button>
                </div>
            </form>
        </ModalDialog>
    );
}
