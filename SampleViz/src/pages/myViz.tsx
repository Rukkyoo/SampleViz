import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowRight, Plus } from "lucide-react";
import { FaPaperPlane, FaRobot, FaUser, FaInfoCircle } from "react-icons/fa";
import {
    ReactFlow,
    applyNodeChanges,
    applyEdgeChanges,
    type Node,
    type Edge,
    type OnNodesChange,
    type OnEdgesChange,
    Background,
    Controls,
    Handle,
    Position
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { SavedVizPayload } from "../types/song";
import { useDocumentTitle } from "../hooks/use-document-title";
import { getSpotifyTrackId } from "../lib/spotify";
import {
    claimBrowserVisualizations,
    deleteVisualization,
    importLocalVisualizations,
    listVisualizations,
    saveVisualization,
} from "../lib/visualizations";
import { VizCard, VizCardSkeleton } from "../components/viz-card";
import { MiniGraph } from "../components/landing/MiniGraph";
import { RelationshipLegend } from "../components/landing/Relationship";
import "../landing.css";
import { authClient, logIn } from "../lib/auth-client";
import { getDraft, setDraft } from "../lib/draft";
import { useConfirm } from "../hooks/use-confirm";
import { useDraft } from "../hooks/use-draft";
import { toast } from "../hooks/use-toast";
import { useChat, type UIMessage } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Custom ReactFlow node to render the Spotify player directly inside the graph
function SpotifyNode({ data }: { data: { label: string; spotifyUrl?: string } }) {
    const spotifyId = data.spotifyUrl ? getSpotifyTrackId(data.spotifyUrl) : null;

    return (
        <div className="bg-slate-900/95 border border-slate-800 p-4 rounded-2xl shadow-2xl w-60 text-center text-slate-200 backdrop-blur-sm">
            <Handle type="target" position={Position.Top} className="!bg-cyan-400 !w-2.5 !h-2.5" />

            <div className="text-[11px] font-bold text-slate-200 mb-2 truncate leading-tight select-none px-1" title={data.label}>
                {data.label}
            </div>

            {spotifyId ? (
                <div className="rounded-xl overflow-hidden border border-slate-950 bg-black h-[80px]">
                    <iframe
                        src={`https://open.spotify.com/embed/track/${spotifyId}?utm_source=generator&theme=0`}
                        width="100%"
                        height="80"
                        frameBorder="0"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        loading="lazy"
                    ></iframe>
                </div>
            ) : (
                <div className="text-[10px] text-slate-500 italic p-4 border border-dashed border-slate-800 rounded-xl bg-slate-950/40 select-none">
                    No Spotify Track URL
                </div>
            )}

            <Handle type="source" position={Position.Bottom} className="!bg-cyan-400 !w-2.5 !h-2.5" />
        </div>
    );
}

const nodeTypes = {
    spotifyNode: SpotifyNode,
};

function mapPayloadToFlow(payload: SavedVizPayload) {
    const centerX = 450;
    const originY = 60;
    const spreadY = 380;
    const radius = 280;
    const originalId = payload.original.id || `orig-${Math.random().toString(36).slice(2, 9)}`;

    const nodes: Node[] = [
        {
            id: originalId,
            type: 'spotifyNode',
            data: {
                label: `${payload.original.artistName} — ${payload.original.songTitle}`,
                spotifyUrl: payload.original.spotifyUrl
            },
            position: { x: centerX, y: originY },
        },
    ];

    const len = Math.max(1, payload.connectedSongs.length);
    payload.connectedSongs.forEach((song, i) => {
        const angle = (len === 1 ? Math.PI / 2 : (i / (len - 1)) * Math.PI);
        const x = Math.round(centerX + Math.cos(Math.PI - angle) * radius);
        const y = Math.round(spreadY + Math.sin(angle) * (radius * 0.5));
        nodes.push({
            id: song.id,
            type: 'spotifyNode',
            data: {
                label: `${song.artistName} — ${song.songTitle}`,
                spotifyUrl: song.spotifyUrl
            },
            position: { x, y }
        });
    });

    const colorFor = (type: string) =>
        type === 'sample' ? '#06b6d4' : type === 'interpolation' ? '#8b5cf6' : '#f59e0b';

    const edges: Edge[] = payload.connectedSongs.map((song) => ({
        id: `e-${originalId}-${song.id}`,
        source: originalId,
        target: song.id,
        style: { stroke: colorFor(song.relationshipType), strokeWidth: 2 },
    } as Edge));

    return { nodes, edges };
}

interface UnsavedState {
    isLoggedIn: boolean;
    isSaving: boolean;
    onSave: () => void;
}

function ConnectionsModalContent({ payload, onClose, unsaved }: { payload: SavedVizPayload; onClose: () => void; unsaved?: UnsavedState }) {
    const [initialGraph] = useState(() => mapPayloadToFlow(payload));
    const [nodes, setNodes] = useState<Node[]>(initialGraph.nodes);
    const [edges, setEdges] = useState<Edge[]>(initialGraph.edges);
    const onNodesChange: OnNodesChange = useCallback((changes) => setNodes((nds) => applyNodeChanges(changes, nds)), []);
    const onEdgesChange: OnEdgesChange = useCallback((changes) => setEdges((eds) => applyEdgeChanges(changes, eds)), []);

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

    const chatContainerRef = useRef<HTMLDivElement>(null);
    const [input, setInput] = useState('');
    const [graphExpanded, setGraphExpanded] = useState(false);

    const { messages, sendMessage, error, status } = useChat({
        transport: useMemo(() => new DefaultChatTransport({
            api: '/api/chat',
            body: {
                songData: payload,
            }
        }), [payload]),
        messages: [
            {
                id: 'welcome',
                role: 'assistant',
                parts: [{
                    type: 'text',
                    text: `Hi! I'm your Music Historian. I've loaded the connection graph for **${payload.original.songTitle}** by **${payload.original.artistName}**. 

I can explain:
- What these relationships mean for these tracks.
- How the newer songs (like **${payload.connectedSongs.map(s => s.songTitle).join(', ')}**) sample or interpolate the original.
- The historical significance and trivia of these connections.

Ask me any questions about the samples!`
                }],
            },
        ],
    });

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setInput(e.target.value);
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!input.trim()) return;
        sendMessage({ text: input });
        setInput('');
    };

    const isLoading = status === 'streaming' || status === 'submitted';
    // The reply starts as an empty message, so wait for its first words before hiding the indicator.
    const hasText = (message?: UIMessage) => Boolean(message?.parts?.some((part) => part.type === 'text' && part.text.trim()));
    const lastMessage = messages[messages.length - 1];
    const isThinking = isLoading && !(lastMessage?.role === 'assistant' && hasText(lastMessage));

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [messages, isThinking]);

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
                <button
                    ref={closeButtonRef}
                    onClick={onClose}
                    className="rounded-full p-1 cursor-pointer text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition shrink-0"
                    aria-label="Close modal"
                >
                    <span className="text-2xl px-2 font-bold">×</span>
                </button>
            </div>

            {/* Split Screen Layout */}
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
                {/* Left Side: ReactFlow Connection Graph */}
                <div
                    className={`relative border-r border-slate-800/50 bg-slate-950/20 shrink-0 transition-[height] duration-200 ${graphExpanded ? "h-[65vh]" : "h-[34vh]"
                        } lg:h-auto lg:flex-1`}
                >
                    <ReactFlow
                        colorMode="dark"
                        nodes={nodes}
                        edges={edges}
                        onNodesChange={onNodesChange}
                        onEdgesChange={onEdgesChange}
                        nodeTypes={nodeTypes}
                        fitView
                    >
                        <Background />
                        <Controls />
                    </ReactFlow>
                    <span className="absolute bottom-2 left-4 text-[10px] text-slate-600 select-none hidden sm:inline">
                        Interactive Constellation Graph
                    </span>
                    {/* Mobile-only expand/collapse toggle for the graph area */}
                    <button
                        onClick={() => setGraphExpanded((v) => !v)}
                        className="lg:hidden absolute bottom-2 right-2 rounded-full border border-slate-700 bg-slate-900/90 px-3 py-1 text-[10px] font-semibold text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 transition"
                    >
                        {graphExpanded ? "Shrink graph" : "Expand graph"}
                    </button>
                </div>

                {/* Right Side: Chat Assistant Panel */}
                <div className="w-full lg:w-[400px] xl:w-[440px] flex-1 lg:flex-none flex flex-col bg-slate-950/50 backdrop-blur-sm overflow-hidden min-h-0 border-t lg:border-t-0 border-slate-800">
                    {/* Chat Messages */}
                    <div
                        ref={chatContainerRef}
                        className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-800 text-xs min-h-0"
                    >
                        {messages.filter(hasText).map((message: UIMessage) => {
                            const isAssistant = message.role === 'assistant';
                            return (
                                <div
                                    key={message.id}
                                    className={`flex gap-2.5 max-w-[85%] sm:max-w-[90%] ${isAssistant ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}
                                >
                                    <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] shrink-0 ${isAssistant ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'bg-violet-500/10 text-violet-400 border border-violet-500/20'
                                        }`}>
                                        {isAssistant ? <FaRobot /> : <FaUser />}
                                    </div>
                                    <div className={`rounded-2xl px-3.5 py-2.5 leading-relaxed overflow-hidden ${isAssistant
                                        ? 'bg-slate-900/90 border border-slate-800 text-slate-200'
                                        : 'bg-cyan-500 text-slate-950 font-medium'
                                        }`}>
                                        {message.parts?.map((part, i) => {
                                            if (part.type === 'text') {
                                                return (
                                                    <div
                                                        key={i}
                                                        className="prose prose-invert prose-sm max-w-none
                           prose-p:my-2 prose-ul:my-2 prose-ul:pl-4 prose-li:my-0.5
                           prose-strong:text-cyan-300 prose-headings:text-slate-100
                           prose-a:text-cyan-400"
                                                    >
                                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                            {part.text}
                                                        </ReactMarkdown>
                                                    </div>
                                                );
                                            }
                                            return null;
                                        })}
                                    </div>
                                </div>
                            );
                        })}

                        <div role="status">
                            {isThinking && (
                                <div className="flex gap-2.5 mr-auto">
                                    <div aria-hidden="true" className="h-7 w-7 rounded-full flex items-center justify-center text-[10px] shrink-0 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                        <FaRobot />
                                    </div>
                                    <div className="rounded-2xl px-3.5 py-2.5 bg-slate-900/90 border border-slate-800 text-slate-300">
                                        <span className="animate-pulse motion-reduce:animate-none">Thinking…</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        {error && (
                            <div className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 p-3">
                                <FaInfoCircle className="shrink-0" />
                                <span>Failed to generate: {error.message || "Quota exceeded or network issue."}</span>
                            </div>
                        )}
                    </div>

                    {/* Chat Input form */}
                    <form
                        onSubmit={handleSubmit}
                        className="border-t border-slate-800/80 p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4 bg-slate-950/80 shrink-0 flex items-center gap-2"
                    >
                        <input
                            type="text"
                            value={input}
                            onChange={handleInputChange}
                            placeholder="Ask the Music Historian about these samples..."
                            className="flex-1 min-w-0 rounded-full border border-slate-800 bg-slate-900 px-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
                            disabled={isLoading}
                            required
                        />
                        <button
                            type="submit"
                            disabled={isLoading || !input.trim()}
                            className="rounded-full bg-cyan-500 p-2 text-slate-950 hover:bg-cyan-400 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                        >
                            <FaPaperPlane className="text-[10px]" />
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}

export default function MyVizPage() {
    useDocumentTitle("My visualizations: SampleViz");
    const { data: session, isPending: isSessionPending } = authClient.useSession();
    const userId = session?.user.id ?? null;
    // Remembers whose graphs these are, so they disappear on logout and never show for someone else.
    const [loaded, setLoaded] = useState<{ userId: string; payloads: SavedVizPayload[]; error: string | null } | null>(null);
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

    const handleDelete = async (payload: SavedVizPayload) => {
        const confirmed = await confirm({
            title: `Delete "${payload.original.songTitle}"?`,
            description: "This deletes the graph and its connections for good.",
            confirmLabel: "Delete graph",
        });
        if (!confirmed) return;

        const id = payload.original.id;
        const setPayloads = (update: (payloads: SavedVizPayload[]) => SavedVizPayload[]) =>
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
                        <ConnectionsModalContent key={selectedPayload.original.id} payload={selectedPayload} onClose={closeGraph}
                            unsaved={isDraftOpen ? { isLoggedIn: Boolean(userId), isSaving: isSavingDraft || isLoading, onSave: saveDraft } : undefined}
                        />
                    </div>
                )}
            </section>
        </div>
    );
}