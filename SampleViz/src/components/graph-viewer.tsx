import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { GitFork, Pencil, Plus, Trash2 } from "lucide-react";
import {
    ReactFlow,
    applyNodeChanges,
    Background,
    Controls,
    Handle,
    Position,
    useUpdateNodeInternals,
    type Edge,
    type Node,
    type NodeProps,
    type OnNodesChange,
    type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { RelationshipType, SavedVizPayload, SongEntry } from "../types/song";
import { useConfirm } from "../hooks/use-confirm";
import { useReducedMotion } from "../hooks/use-reduced-motion";
import { toast } from "../hooks/use-toast";
import { MAX_CONNECTED_SONGS, layOutTimeline, layOutTree, withDescendants, type GraphView } from "../lib/family-tree";
import { getSpotifyTrackId } from "../lib/spotify";
import { relationshipCopy } from "../data/landing";
import { HistorianChat } from "./historian-chat";
import { SongDialog } from "./song-dialog";

type AnySong = Omit<SongEntry, "relationshipType"> & { relationshipType?: RelationshipType };
type SongNodeType = Node<{ song: AnySong; view: GraphView }, "song">;
type YearNodeType = Node<{ label: string }, "year">;
type GraphNode = SongNodeType | YearNodeType;

interface SongActions {
    onAdd: (song: AnySong) => void;
    onEdit: (song: AnySong) => void;
    onRemove: (song: AnySong) => void;
    isFull: boolean;
}
// Absent when the graph is only being viewed.
const SongActionsContext = createContext<SongActions | null>(null);

const lineColors: Record<RelationshipType, string> = { sample: '#06b6d4', interpolation: '#8b5cf6', parody: '#f59e0b' };
const textColors: Record<RelationshipType, string> = { sample: 'text-cyan-300', interpolation: 'text-violet-300', parody: 'text-amber-300' };
const iconButton = "nodrag nopan cursor-pointer rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-cyan-400";

// A song with its Spotify player, and the buttons that grow or change the tree
function SongNode({ id, data: { song, view } }: NodeProps<SongNodeType>) {
    const actions = useContext(SongActionsContext);
    const spotifyId = getSpotifyTrackId(song.spotifyUrl);
    const label = `${song.artistName} — ${song.songTitle}`;
    const isTimeline = view === "timeline";

    // The connection points move to the sides on the timeline; React Flow has to be told to look for them again.
    const updateNodeInternals = useUpdateNodeInternals();
    useEffect(() => updateNodeInternals(id), [id, isTimeline, updateNodeInternals]);

    return (
        <div className="bg-slate-900/95 border border-slate-800 p-4 rounded-2xl shadow-2xl w-60 text-center text-slate-200 backdrop-blur-sm">
            <Handle type="target" position={isTimeline ? Position.Left : Position.Top} className="!bg-cyan-400 !w-2.5 !h-2.5" />

            <div className="text-[11px] font-bold text-slate-200 truncate leading-tight select-none px-1" title={label}>
                {label}
            </div>
            <div className="mt-1 mb-2 text-[11px] leading-tight text-slate-400 select-none">
                <span className={song.relationshipType && textColors[song.relationshipType]}>
                    {song.relationshipType ? relationshipCopy[song.relationshipType].name : "Original"}
                </span>
                {song.releaseYear && <span className="tabular-nums">, {song.releaseYear}</span>}
            </div>

            {spotifyId ? (
                <div className="rounded-xl overflow-hidden border border-slate-950 bg-black h-[80px]">
                    <iframe
                        src={`https://open.spotify.com/embed/track/${spotifyId}?utm_source=generator&theme=0`}
                        title={`Spotify player: ${song.songTitle}`}
                        width="100%"
                        height="80"
                        frameBorder="0"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        loading="lazy"
                    ></iframe>
                </div>
            ) : (
                <div className="text-[11px] text-slate-400 p-4 border border-dashed border-slate-800 rounded-xl bg-slate-950/40 select-none">
                    No Spotify link
                </div>
            )}

            {actions && (
                <div className="mt-2 flex items-center justify-between">
                    <button
                        type="button"
                        onClick={() => actions.onAdd(song)}
                        disabled={actions.isFull}
                        title={actions.isFull ? `A graph can hold ${MAX_CONNECTED_SONGS} connected songs` : `Add a song built on ${song.songTitle}`}
                        aria-label={`Add song built on ${song.songTitle}`}
                        className="nodrag nopan flex cursor-pointer items-center gap-1 rounded-full bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:cursor-default disabled:opacity-50"
                    >
                        <Plus size={14} aria-hidden="true" />
                        Add song
                    </button>
                    <span className="flex">
                        <button type="button" onClick={() => actions.onEdit(song)} title="Edit song" aria-label={`Edit ${song.songTitle}`} className={iconButton}>
                            <Pencil size={14} aria-hidden="true" />
                        </button>
                        {song.relationshipType && (
                            <button type="button" onClick={() => actions.onRemove(song)} title="Remove song" aria-label={`Remove ${song.songTitle}`} className={iconButton}>
                                <Trash2 size={14} aria-hidden="true" />
                            </button>
                        )}
                    </span>
                </div>
            )}

            <Handle type="source" position={isTimeline ? Position.Right : Position.Bottom} className="!bg-cyan-400 !w-2.5 !h-2.5" />
        </div>
    );
}

function YearNode({ data }: NodeProps<YearNodeType>) {
    return (
        <div className="w-60 border-b border-slate-700 pb-2 text-center text-2xl font-semibold text-slate-300 tabular-nums space-grotesk select-none">
            {data.label}
        </div>
    );
}

// Leaves room at the top for the Tree and Timeline buttons.
const fitOptions = { padding: { top: "64px", right: "24px", bottom: "24px", left: "24px" } } as const;

const nodeTypes = { song: SongNode, year: YearNode };

function buildNodes(payload: SavedVizPayload, view: GraphView): GraphNode[] {
    const { positions, columns } = view === "timeline" ? layOutTimeline(payload) : layOutTree(payload);
    return [
        ...columns.map(({ label, x }): YearNodeType => ({
            id: `year-${label}`, type: "year", data: { label }, position: { x, y: -90 }, draggable: false, selectable: false, focusable: false,
        })),
        ...[payload.original, ...payload.connectedSongs].flatMap((song: AnySong): SongNodeType[] => {
            const position = positions.get(song.id);
            return position ? [{ id: song.id, type: "song", data: { song, view }, position }] : [];
        }),
    ];
}

function buildEdges({ original, connectedSongs }: SavedVizPayload): Edge[] {
    return connectedSongs.map((song) => ({
        id: `e-${song.id}`,
        source: song.parentId ?? original.id,
        target: song.id,
        style: { stroke: lineColors[song.relationshipType], strokeWidth: 2 },
    }));
}

type OpenDialog = { mode: "add" | "edit"; song: AnySong };

// The graph and the historian side by side. With `onChange` the visitor can add, edit and remove songs; it
// rejects when the change couldn't be saved.
export function GraphViewer({ payload, onChange }: { payload: SavedVizPayload; onChange?: (payload: SavedVizPayload) => Promise<void> }) {
    const [view, setView] = useState<GraphView>("tree");
    const layout = useMemo(() => buildNodes(payload, view), [payload, view]);
    const edges = useMemo(() => buildEdges(payload), [payload]);
    const [nodes, setNodes] = useState<GraphNode[]>(layout);
    const [shownLayout, setShownLayout] = useState(layout);
    if (layout !== shownLayout) {
        // Songs that were already on screen keep their measured size, so they don't flicker while the graph moves.
        const measured = new Map(nodes.map((node) => [node.id, node.measured]));
        setShownLayout(layout);
        setNodes(layout.map((node) => ({ ...node, measured: measured.get(node.id) })));
    }
    const onNodesChange: OnNodesChange<GraphNode> = useCallback((changes) => setNodes((nds) => applyNodeChanges(changes, nds)), []);

    const flow = useRef<ReactFlowInstance<GraphNode, Edge> | null>(null);
    const reducedMotion = useReducedMotion();
    const firstLayout = useRef(layout);
    useEffect(() => {
        if (layout === firstLayout.current) return;
        flow.current?.fitView({ ...fitOptions, duration: reducedMotion ? 0 : 300 });
    }, [layout, reducedMotion]);

    const [graphExpanded, setGraphExpanded] = useState(false);
    const [dialog, setDialog] = useState<OpenDialog | null>(null);
    const confirm = useConfirm();

    const actions = useMemo<SongActions | null>(() => onChange ? {
        isFull: payload.connectedSongs.length >= MAX_CONNECTED_SONGS,
        onAdd: (song) => setDialog({ mode: "add", song }),
        onEdit: (song) => setDialog({ mode: "edit", song }),
        onRemove: async (song) => {
            const removed = withDescendants(payload, song.id);
            if (removed.size === payload.connectedSongs.length) {
                toast({ title: "A graph needs at least one connected song", description: "Add another one before you remove this." });
                return;
            }
            const others = removed.size - 1;
            const confirmed = await confirm({
                title: `Remove "${song.songTitle}"?`,
                description: others === 0
                    ? "This takes the song out of the graph."
                    : `This also removes the ${others === 1 ? "song" : `${others} songs`} built on it.`,
                confirmLabel: others === 0 ? "Remove song" : `Remove ${removed.size} songs`,
            });
            if (!confirmed) return;
            try {
                await onChange({ ...payload, connectedSongs: payload.connectedSongs.filter((entry) => !removed.has(entry.id)) });
            } catch (error) {
                toast.destructive({
                    title: "Couldn't remove that song",
                    description: error instanceof Error ? error.message : "Check your connection and try again.",
                });
            }
        },
    } : null, [onChange, payload, confirm]);

    const parentOf = (song: AnySong) => payload.connectedSongs.find((entry) => entry.id === song.parentId) ?? payload.original;

    const saveSong = async (song: SongEntry) => {
        if (!onChange) return;
        if (song.id === payload.original.id) return onChange({ ...payload, original: song });
        const exists = payload.connectedSongs.some((entry) => entry.id === song.id);
        await onChange({
            ...payload,
            connectedSongs: exists
                ? payload.connectedSongs.map((entry) => (entry.id === song.id ? song : entry))
                : [...payload.connectedSongs, song],
        });
    };

    return (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
            <div
                className={`relative border-r border-slate-800/50 bg-slate-950/20 shrink-0 transition-[height] duration-200 ${graphExpanded ? "h-[65vh]" : "h-[40vh]"
                    } lg:h-auto lg:flex-1 min-w-0`}
            >
                <SongActionsContext value={actions}>
                    <ReactFlow
                        colorMode="dark"
                        nodes={nodes}
                        edges={edges}
                        onNodesChange={onNodesChange}
                        onInit={(instance) => { flow.current = instance; }}
                        nodeTypes={nodeTypes}
                        nodesConnectable={false}
                        // Songs are removed with their own button, which asks first.
                        deleteKeyCode={null}
                        minZoom={0.1}
                        fitView
                        fitViewOptions={fitOptions}
                    >
                        <Background />
                        <Controls showInteractive={false} fitViewOptions={fitOptions} />
                    </ReactFlow>
                </SongActionsContext>

                <div role="group" aria-label="Graph layout" className="absolute left-3 top-3 z-10 flex rounded-full border border-slate-700 bg-slate-900/90 p-1">
                    {([["tree", "Tree"], ["timeline", "Timeline"]] as const).map(([value, name]) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={view === value}
                            onClick={() => setView(value)}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${view === value ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:text-slate-50"}`}
                        >
                            {value === "tree" && <GitFork size={14} className="rotate-180" aria-hidden="true" />}
                            {name}
                        </button>
                    ))}
                </div>

                {/* Mobile-only expand/collapse toggle for the graph area */}
                <button
                    type="button"
                    onClick={() => setGraphExpanded((v) => !v)}
                    className="lg:hidden absolute bottom-2 right-2 z-10 rounded-full border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 transition"
                >
                    {graphExpanded ? "Shrink graph" : "Expand graph"}
                </button>
            </div>

            <HistorianChat payload={payload} />

            {dialog?.mode === "add" && (
                <SongDialog
                    title={`Add a song built on “${dialog.song.songTitle}”`}
                    builtOn={dialog.song.songTitle}
                    song={{
                        id: crypto.randomUUID(),
                        parentId: dialog.song.id === payload.original.id ? undefined : dialog.song.id,
                        relationshipType: "sample",
                        spotifyUrl: "",
                        songTitle: "",
                        artistName: "",
                    }}
                    onSave={saveSong}
                    onClose={() => setDialog(null)}
                />
            )}
            {dialog?.mode === "edit" && (
                <SongDialog
                    title={`Edit “${dialog.song.songTitle}”`}
                    builtOn={parentOf(dialog.song).songTitle}
                    song={dialog.song}
                    onSave={saveSong}
                    onClose={() => setDialog(null)}
                />
            )}
        </div>
    );
}
