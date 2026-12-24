import { ArrowRight, Trash2 } from "lucide-react";
import type { RelationshipType, SavedVizPayload } from "../types/song";
import { countGenerations, songsByParent } from "../lib/family-tree";
import { MiniGraph } from "./landing/MiniGraph";
import { RecordCover } from "./landing/RecordCover";
import { RelationshipPill } from "./landing/Relationship";
import "../landing.css";

// More lines than this turn the small drawing into a blur; the text below it has the full count.
const MAX_DRAWN = 6;
const MAX_NAMED = 2;
const types: RelationshipType[] = ["sample", "interpolation", "parody"];

// One saved graph, drawn like the gallery cards on the home page.
export function VizCard({ payload, onOpen, onDelete }: { payload: SavedVizPayload; onOpen: () => void; onDelete: () => void }) {
    const { original, connectedSongs } = payload;
    const more = connectedSongs.length - MAX_NAMED;
    const generations = countGenerations(payload);
    // The drawing has room for one generation: the songs built directly on the original.
    const firstGeneration = songsByParent(payload).get(original.id) ?? [];

    return (
        <article className="sv-card sv-link-card relative has-[.viz-delete:active]:scale-100!">
            <div className="sv-tile">
                <MiniGraph types={firstGeneration.slice(0, MAX_DRAWN).map((song) => song.relationshipType)} className="mx-auto block w-full max-w-60" />
            </div>

            <div className="mt-5 flex items-center gap-3">
                <RecordCover title={original.songTitle} original artUrl={original.albumArtUrl} size={52} />
                <div className="min-w-0 flex-1">
                    <h2 className="sv-h4">
                        {/* The button covers the whole card, so there is one large target and one tab stop. */}
                        <button
                            type="button"
                            onClick={onOpen}
                            title={original.songTitle}
                            aria-label={`Open the graph of ${original.songTitle} by ${original.artistName}`}
                            className="block w-full cursor-pointer truncate text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-cyan-400"
                        >
                            {original.songTitle}
                        </button>
                    </h2>
                    <p className="truncate text-sm text-slate-400">
                        {original.artistName}
                        {original.releaseYear && <span className="tabular-nums">, {original.releaseYear}</span>}
                    </p>
                </div>
            </div>

            <p className="mt-4 line-clamp-3 text-sm text-slate-300 wrap-anywhere">
                Lives on in {connectedSongs.slice(0, MAX_NAMED).map((song) => `“${song.songTitle}”`).join(more > 0 ? ", " : " and ")}
                {more > 0 && ` and ${more} more`}
                {generations > 1 && `, across ${generations} generations`}.
            </p>

            <ul className="flex flex-wrap gap-2 pt-4" aria-label="Connections">
                {types.map((type) => {
                    const count = connectedSongs.filter((song) => song.relationshipType === type).length;
                    return count > 0 && <li key={type}><RelationshipPill type={type} count={count} /></li>;
                })}
            </ul>

            <div className="mt-auto flex items-end justify-between">
                <span className="sv-more" aria-hidden="true">
                    Open graph
                    <ArrowRight size={16} className="sv-more__arrow" />
                </span>
                <button
                    type="button"
                    onClick={onDelete}
                    title="Delete graph"
                    aria-label={`Delete the graph of ${original.songTitle}`}
                    className="viz-delete relative z-10 -mb-2.5 -mr-2.5 cursor-pointer rounded-full p-3 text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-cyan-400"
                >
                    <Trash2 size={18} aria-hidden="true" />
                </button>
            </div>
        </article>
    );
}

// Holds the card's shape while the graphs load, so the page doesn't jump.
export function VizCardSkeleton() {
    return (
        <div className="sv-card p-6 animate-pulse motion-reduce:animate-none" aria-hidden="true">
            <div className="h-[154px] rounded-2xl bg-slate-800/60" />
            <div className="mt-5 flex items-center gap-3">
                <div className="h-[52px] w-[52px] rounded-full bg-slate-800/60" />
                <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-slate-800/60" />
                    <div className="h-3 w-1/2 rounded bg-slate-800/60" />
                </div>
            </div>
            <div className="mt-5 h-3 w-5/6 rounded bg-slate-800/60" />
            <div className="mt-5 h-8 w-24 rounded-full bg-slate-800/60" />
            <div className="mt-6 h-4 w-24 rounded bg-slate-800/60" />
        </div>
    );
}
