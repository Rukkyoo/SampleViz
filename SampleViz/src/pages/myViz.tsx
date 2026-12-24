import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowRight, Plus, Share2 } from "lucide-react";
import type { SavedVizPayload } from "../types/song";
import { useDocumentTitle } from "../hooks/use-document-title";
import {
    claimBrowserVisualizations,
    deleteVisualization,
    importLocalVisualizations,
    listVisualizations,
    saveVisualization,
    setShared,
    type SavedViz,
} from "../lib/visualizations";
import { GraphViewer } from "../components/graph-viewer";
import { ShareDialog } from "../components/share-dialog";
import { VizCard, VizCardSkeleton } from "../components/viz-card";
import { MiniGraph } from "../components/landing/MiniGraph";
import { RelationshipLegend } from "../components/landing/Relationship";
import "../landing.css";
import { authClient, logIn } from "../lib/auth-client";
import { getDraft, setDraft } from "../lib/draft";
import { useConfirm } from "../hooks/use-confirm";
import { useDraft } from "../hooks/use-draft";
import { toast } from "../hooks/use-toast";

interface UnsavedState {
    isLoggedIn: boolean;
    isSaving: boolean;
    onSave: () => void;
}

function GraphWindow({ payload, onClose, unsaved, onChange, onShare }: {
    payload: SavedVizPayload;
    onClose: () => void;
    unsaved?: UnsavedState;
    onChange?: (payload: SavedVizPayload) => Promise<void>;
    onShare?: () => void;
}) {
    // Move focus into the window while it is open, and back to where it was afterwards.
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        const previouslyFocused = document.activeElement;
        closeButtonRef.current?.focus();
        return () => {
            if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
        };
    }, []);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            // A confirmation on top of this window handles its own Escape.
            if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
            // Otherwise the same key press would also close the confirmation that onClose may open.
            event.preventDefault();
            onClose();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [onClose]);

    return (
        <div role="dialog" aria-modal="true" aria-labelledby="connections-title" className="relative h-[100dvh] sm:h-[90vh] w-full max-w-6xl rounded-none sm:rounded-3xl border-0 sm:border border-slate-800 bg-slate-900/95 shadow-2xl flex flex-col overflow-hidden animate duration-300">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3 sm:px-6 sm:py-4 shrink-0 bg-slate-950/40">
                <div className="min-w-0">
                    <h3 id="connections-title" className="text-base sm:text-lg font-bold text-slate-100 space-grotesk truncate">Constellation Analysis</h3>
                    <p className={`${unsaved ? "hidden sm:block" : ""} text-[11px] sm:text-xs text-cyan-400`}>Interactive Connections &amp; Historian Chat</p>
                </div>
                {unsaved && (
                    <div className="ml-auto mr-2 flex items-center gap-2 sm:mr-4 sm:gap-3">
                        <span className="hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200 sm:inline">
                            Not saved
                        </span>
                        <button
                            type="button"
                            onClick={unsaved.onSave}
                            disabled={unsaved.isSaving}
                            className="cursor-pointer whitespace-nowrap rounded-full bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:cursor-default disabled:opacity-60 sm:text-sm"
                        >
                            {unsaved.isSaving ? "Saving…" : unsaved.isLoggedIn ? "Save graph" : "Log in to save"}
                        </button>
                    </div>
                )}
                {onShare && (
                    <button
                        type="button"
                        onClick={onShare}
                        className="ml-auto mr-2 flex cursor-pointer items-center gap-2 rounded-full border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 sm:mr-4 sm:text-sm"
                    >
                        <Share2 size={16} aria-hidden="true" />
                        Share
                    </button>
                )}
                <button
                    ref={closeButtonRef}
                    onClick={onClose}
                    className="rounded-full p-1 cursor-pointer text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition shrink-0"
                    aria-label="Close modal"
                >
                    <span className="text-2xl px-2 font-bold">×</span>
                </button>
            </div>

            <GraphViewer payload={payload} onChange={onChange} />
        </div>
    );
}

export default function MyVizPage() {
    useDocumentTitle("My visualizations: SampleViz");
    const { data: session, isPending: isSessionPending } = authClient.useSession();
    const userId = session?.user.id ?? null;
    // Remembers whose graphs these are, so they disappear on logout and never show for someone else.
    const [loaded, setLoaded] = useState<{ userId: string; payloads: SavedViz[]; error: string | null } | null>(null);
    const current = loaded && loaded.userId === userId ? loaded : null;
    const savedPayloads = current?.payloads ?? [];
    const loadError = current?.error ?? null;
    const isLoading = isSessionPending || (userId !== null && !current);
    const draft = useDraft();
    const [isSavingDraft, setIsSavingDraft] = useState(false);
    const confirm = useConfirm();
    // The open graph lives in the URL (?open=<id>), so the Create page can link straight to a new one.
    const [searchParams, setSearchParams] = useSearchParams();
    const openId = searchParams.get("open");
    const closeGraph = async () => {
        if (isDraftOpen) {
            // It is being saved to the account right now, so there is nothing to ask or delete.
            if (userId && (isLoading || isSavingDraft)) return;
            const confirmed = await confirm({
                title: "Close without saving?",
                description: "This graph isn't saved to an account, so closing it deletes it.",
                confirmLabel: "Delete graph",
                cancelLabel: "Keep it open",
            });
            if (!confirmed) return;
            setDraft(null);
        }
        setSearchParams({}, { replace: true });
    };

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        const load = async () => {
            // Bring in graphs made in this browser before there were accounts, then the one waiting to be saved.
            await claimBrowserVisualizations();
            await importLocalVisualizations();
            const pending = getDraft();
            let saveError: unknown = null;
            if (pending) await saveVisualization(pending).catch((error) => (saveError = error));

            const payloads = await listVisualizations();
            if (cancelled) return;
            setLoaded({ userId, payloads, error: null });
            if (!pending) return;
            if (saveError) {
                toast.destructive({ title: "Couldn't save your graph", description: "It's still open. Press Save graph to try again." });
                return;
            }
            setDraft(null);
            // Keep showing the graph in the URL if the visitor came here for a different one.
            setSearchParams((params) => (params.has("open") ? params : { open: pending.original.id }), { replace: true });
            toast.success({ title: "Saved to your account" });
        };
        load().catch((error) => {
            if (cancelled) return;
            setLoaded({ userId, payloads: [], error: error instanceof Error ? error.message : "Couldn't load your visualizations." });
        });
        return () => {
            cancelled = true;
        };
    }, [userId, setSearchParams]);

    const saveDraft = async () => {
        if (!draft) return;
        setIsSavingDraft(true);
        try {
            if (!userId) return await logIn();
            const saved = await saveVisualization(draft);
            setLoaded((now) => now && { ...now, payloads: [saved, ...now.payloads.filter((p) => p.original.id !== saved.original.id)] });
            setDraft(null);
            setSearchParams({ open: saved.original.id }, { replace: true });
            toast.success({ title: "Saved to your account" });
        } catch (error) {
            toast.destructive({
                title: "Couldn't save your graph",
                description: error instanceof Error ? error.message : "Check your connection and try again.",
            });
        } finally {
            setIsSavingDraft(false);
        }
    };

    // The graph asked for in the URL comes first; otherwise the unsaved one, if there is one.
    const requestedPayload = savedPayloads.find((payload) => payload.original.id === openId) ?? null;
    const isRequestedLoading = isLoading && openId !== null && openId !== draft?.original.id;
    const isDraftOpen = draft !== null && !requestedPayload && !isRequestedLoading;
    const selectedPayload = isDraftOpen ? draft : requestedPayload;

    // Rejects when the change couldn't be saved, so whoever asked for it can say so and nothing on screen changes.
    const handleChange = async (next: SavedVizPayload) => {
        if (isDraftOpen) return setDraft(next);
        const saved = await saveVisualization(next);
        setLoaded((now) => now && { ...now, payloads: now.payloads.map((p) => (p.original.id === saved.original.id ? saved : p)) });
    };
    // While a new graph is on its way to the account, a change to it would be lost.
    const isBeingSaved = isDraftOpen && (isSavingDraft || (userId !== null && isLoading));

    // The graph whose share dialog is open.
    const [sharingId, setSharingId] = useState<string | null>(null);
    const handleShare = async (id: string, shared: boolean) => {
        const shareId = await setShared(id, shared);
        setLoaded((now) => now && { ...now, payloads: now.payloads.map((p) => (p.original.id === id ? { ...p, shareId } : p)) });
    };

    const handleDelete = async (payload: SavedViz) => {
        const confirmed = await confirm({
            title: `Delete "${payload.original.songTitle}"?`,
            description: payload.shareId
                ? "This deletes the graph for good, and its public link stops working."
                : "This deletes the graph and its connections for good.",
            confirmLabel: "Delete graph",
        });
        if (!confirmed) return;

        const id = payload.original.id;
        const setPayloads = (update: (payloads: SavedViz[]) => SavedViz[]) =>
            setLoaded((now) => now && { ...now, payloads: update(now.payloads) });
        const position = savedPayloads.indexOf(payload);
        setPayloads((payloads) => payloads.filter((p) => p.original.id !== id));
        // Remove it right away, and put it back if the server refuses.
        deleteVisualization(id).catch((error) => {
            setPayloads((payloads) => payloads.toSpliced(position, 0, payload));
            toast.destructive({
                title: "Couldn't delete that visualization",
                description: error instanceof Error ? error.message : "Check your connection and try again.",
            });
        });
    };

    const connectedCount = savedPayloads.reduce((sum, payload) => sum + payload.connectedSongs.length, 0);
    const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100">
            <section className="sv-container py-10 lg:py-16">
                <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-4">
                        <p className="sv-eyebrow">My Viz</p>
                        <h1 className="sv-display">Your saved graphs</h1>
                    </div>
                    {savedPayloads.length > 0 && (
                        <Link to="/create" className="sv-cta w-fit shrink-0">
                            <Plus size={18} aria-hidden="true" />
                            New graph
                        </Link>
                    )}
                </header>

                {isLoading ? (
                    <div className="mt-10">
                        <p role="status" className="sr-only">Loading your graphs</p>
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            <VizCardSkeleton />
                            <VizCardSkeleton />
                            <VizCardSkeleton />
                        </div>
                    </div>
                ) : savedPayloads.length > 0 ? (
                    <>
                        <div className="mt-8 flex flex-col gap-3 border-t border-slate-800/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-slate-400 tabular-nums">
                                {plural(savedPayloads.length, "graph")}, {plural(connectedCount, "connected song")}
                            </p>
                            <RelationshipLegend />
                        </div>
                        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {savedPayloads.map((payload) => (
                                <li key={payload.original.id} className="min-w-0">
                                    <VizCard
                                        payload={payload}
                                        onOpen={() => setSearchParams({ open: payload.original.id })}
                                        onDelete={() => handleDelete(payload)}
                                    />
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <div className="sv-card mt-10 grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
                        <div className="space-y-4">
                            <h2 className="sv-h2">
                                {loadError ? "Your graphs didn't load" : !userId ? "Log in to see your saved graphs" : "Draw your first family tree"}
                            </h2>
                            <p className="sv-lede">
                                {loadError
                                    ? loadError
                                    : !userId
                                        ? "Saved graphs live in your account, so you can open them on any device. You can also create and explore a graph without logging in."
                                        : "Add an original song and the tracks that sampled, interpolated or parodied it. Your graph is saved here."}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                {loadError ? (
                                    <button type="button" onClick={() => window.location.reload()} className="sv-cta cursor-pointer">
                                        Try again
                                    </button>
                                ) : !userId ? (
                                    <>
                                        <button type="button" onClick={logIn} className="sv-cta cursor-pointer">
                                            Log in with Google
                                        </button>
                                        <Link to="/create" className="sv-btn-secondary">
                                            Create a graph
                                        </Link>
                                    </>
                                ) : (
                                    <Link to="/create" className="sv-cta">
                                        Create a graph
                                        <ArrowRight className="sv-cta__arrow" aria-hidden="true" size={18} />
                                    </Link>
                                )}
                            </div>
                            {!userId && !loadError && (
                                <p className="sv-caption">Graphs you saved earlier in this browser move to your account when you log in.</p>
                            )}
                        </div>
                        <div className="sv-tile hidden p-8 lg:block">
                            <MiniGraph types={["sample", "interpolation", "parody"]} className="w-full" />
                        </div>
                    </div>
                )}

                {selectedPayload && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
                        <GraphWindow key={selectedPayload.original.id} payload={selectedPayload} onClose={closeGraph}
                            onChange={isBeingSaved ? undefined : handleChange}
                            onShare={requestedPayload ? () => setSharingId(requestedPayload.original.id) : undefined}
                            unsaved={isDraftOpen ? { isLoggedIn: Boolean(userId), isSaving: isSavingDraft || isLoading, onSave: saveDraft } : undefined}
                        />
                        {requestedPayload && sharingId === requestedPayload.original.id && (
                            <ShareDialog
                                shareId={requestedPayload.shareId}
                                onChange={(shared) => handleShare(requestedPayload.original.id, shared)}
                                onClose={() => setSharingId(null)}
                            />
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}