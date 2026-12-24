import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
    ReactFlow,
    Handle,
    Position,
    getBezierPath,
    applyNodeChanges,
    useReactFlow,
    type Node,
    type Edge,
    type NodeProps,
    type EdgeProps,
    type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import gsap from "gsap";
import type { RelationshipType } from "../../types/song";
import { relationshipCopy, type GraphLink, type LayoutSong } from "../../data/landing";
import { useMediaQuery, useReducedMotion } from "../../hooks/use-reduced-motion";
import { RecordCover } from "./RecordCover";

type Direction = "horizontal" | "vertical";

// Shared by every node and edge in one graph: whether the trace has started.
const GraphState = createContext({ armed: false, reduced: false });

type SongNodeData = { song: LayoutSong; delay: number; direction: Direction; compact: boolean };
type GraphNode = Node<SongNodeData, "song"> | Node<{ year: number }, "year">;
type TraceEdgeData = { type: RelationshipType; delay: number };

const TRACE_DURATION = 0.9;

function SongNode({ data }: NodeProps<Node<SongNodeData, "song">>) {
    const { armed, reduced } = useContext(GraphState);
    const { song, delay, direction, compact } = data;
    const [target, source] = direction === "horizontal" ? [Position.Left, Position.Right] : [Position.Top, Position.Bottom];

    return (
        <div
            className={compact ? "sv-node sv-node--compact" : "sv-node"}
            data-shown={armed || reduced}
            data-original={song.original ? "" : undefined}
            style={{ transitionDelay: `${delay}ms` }}
        >
            <Handle type="target" position={target} className="!bg-cyan-400 !w-2.5 !h-2.5" isConnectable={false} />
            <RecordCover title={song.title} original={song.original} artUrl={song.albumArtUrl} size={compact ? 30 : 40} />
            <div className="min-w-0">
                <p className="sv-node__title">{song.title}</p>
                <p className="sv-node__meta">
                    <span className="truncate">{song.artist}</span>
                    <span className="sv-node__year">{song.year}</span>
                </p>
            </div>
            <Handle type="source" position={source} className="!bg-cyan-400 !w-2.5 !h-2.5" isConnectable={false} />
        </div>
    );
}

function TraceEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data }: EdgeProps<Edge<TraceEdgeData>>) {
    const { armed, reduced } = useContext(GraphState);
    const [path] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
    const maskRef = useRef<SVGPathElement>(null);
    const traced = useRef(false);
    const delay = (data?.delay ?? 0) / 1000;

    // Trace the edge from source to target, once.
    useEffect(() => {
        const mask = maskRef.current;
        if (!mask) return;
        if (reduced) {
            gsap.set(mask, { strokeDashoffset: 0 });
            return;
        }
        if (!armed || traced.current) return;
        traced.current = true;
        const tween = gsap.fromTo(mask, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: TRACE_DURATION, delay, ease: "power3.out" });
        return () => {
            tween.kill();
            traced.current = false;
        };
    }, [armed, reduced, delay]);

    const maskId = `trace-${id}`;
    return (
        <g className={`sv-edge sv-edge--${data?.type ?? "sample"}`}>
            <defs>
                <mask id={maskId} maskUnits="userSpaceOnUse" x={-5000} y={-5000} width={10000} height={10000}>
                    <path
                        ref={maskRef}
                        d={path}
                        fill="none"
                        stroke="#fff"
                        strokeWidth={14}
                        pathLength={1}
                        strokeDasharray="1 1"
                        strokeDashoffset={reduced ? 0 : 1}
                    />
                </mask>
            </defs>
            <path d={path} className="sv-edge__line" mask={`url(#${maskId})`} fill="none" />
        </g>
    );
}

function YearNode({ data }: NodeProps<Node<{ year: number }, "year">>) {
    return <p className="sv-year">{data.year}</p>;
}

const nodeTypes = { song: SongNode, year: YearNode };
const edgeTypes = { trace: TraceEdge };

function FitOnResize({ target }: { target: React.RefObject<HTMLDivElement | null> }) {
    const { fitView } = useReactFlow();
    useEffect(() => {
        const el = target.current;
        if (!el) return;
        const observer = new ResizeObserver(() => fitView({ padding: 0.08 }));
        observer.observe(el);
        return () => observer.disconnect();
    }, [fitView, target]);
    return null;
}

interface SampleGraphProps {
    id: string;
    songs: LayoutSong[];
    links: GraphLink[];
    direction?: Direction;
    // "mount" traces as soon as the page loads (hero); "view" waits until the graph scrolls into view.
    intro?: "mount" | "view";
    // Puts each song's year above it, as the timeline in My Viz does.
    timeline?: boolean;
    label: string;
    className?: string;
}

export function SampleGraph({ id, songs, links, direction = "horizontal", intro = "view", timeline = false, label, className = "" }: SampleGraphProps) {
    // On phones, nodes shrink and the columns pull closer so the tree stays readable at full width.
    const compact = useMediaQuery("(max-width: 639px)");
    const reduced = useReducedMotion();
    const containerRef = useRef<HTMLDivElement>(null);
    const [armed, setArmed] = useState(false);

    const { initialNodes, edges } = useMemo(() => {
        const edgeDelay = (i: number) => 250 + i * 160;
        const nodeDelay = new Map<string, number>();
        links.forEach((link, i) => {
            const arrive = edgeDelay(i) + 450;
            nodeDelay.set(link.to, Math.min(nodeDelay.get(link.to) ?? Infinity, arrive));
        });
        const initialNodes = songs.flatMap((song): GraphNode[] => {
            const x = compact ? song.x * 0.82 : song.x;
            const node: GraphNode = {
                id: `${id}-${song.id}`,
                type: "song",
                position: { x, y: song.y },
                data: { song, delay: nodeDelay.get(song.id) ?? 0, direction, compact },
            };
            if (!timeline) return [node];
            return [{ id: `${id}-year-${song.id}`, type: "year", position: { x, y: -70 }, data: { year: song.year }, draggable: false }, node];
        });
        const edges: Edge<TraceEdgeData>[] = links.map((link, i) => ({
            id: `${id}-${link.from}-${link.to}`,
            source: `${id}-${link.from}`,
            target: `${id}-${link.to}`,
            type: "trace",
            data: { type: link.type, delay: edgeDelay(i) },
        }));
        return { initialNodes, edges };
    }, [id, songs, links, direction, compact, timeline]);

    const [nodes, setNodes] = useState(initialNodes);
    // Start over from the new layout when the inputs change (for example crossing the phone breakpoint).
    const [layout, setLayout] = useState(initialNodes);
    if (layout !== initialNodes) {
        setLayout(initialNodes);
        setNodes(initialNodes);
    }
    const onNodesChange: OnNodesChange<GraphNode> = (changes) => setNodes((current) => applyNodeChanges(changes, current));

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) setArmed(true);
            },
            { threshold: 0.3 },
        );
        observer.observe(el);
        if (intro === "mount") requestAnimationFrame(() => setArmed(true));
        return () => observer.disconnect();
    }, [intro]);

    const titles = new Map(songs.map((song) => [song.id, song]));
    const state = useMemo(() => ({ armed, reduced }), [armed, reduced]);

    return (
        <figure className={`sv-graph ${className}`} aria-label={label}>
            <ul className="sr-only">
                {links.map((link) => {
                    const from = titles.get(link.from)!;
                    const to = titles.get(link.to)!;
                    return (
                        <li key={`${link.from}-${link.to}`}>
                            {to.title} by {to.artist} ({to.year}) {relationshipCopy[link.type].verb} {from.title} by {from.artist} ({from.year}).
                        </li>
                    );
                })}
            </ul>
            <div ref={containerRef} className="h-full w-full" aria-hidden="true">
                <GraphState.Provider value={state}>
                    <ReactFlow
                        id={id}
                        nodes={nodes}
                        edges={edges}
                        nodeTypes={nodeTypes}
                        edgeTypes={edgeTypes}
                        onNodesChange={onNodesChange}
                        colorMode="dark"
                        fitView
                        fitViewOptions={{ padding: 0.08 }}
                        minZoom={0.3}
                        maxZoom={1.15}
                        nodesConnectable={false}
                        nodesFocusable={false}
                        edgesFocusable={false}
                        elementsSelectable={false}
                        panOnDrag={false}
                        panOnScroll={false}
                        zoomOnScroll={false}
                        zoomOnPinch={false}
                        zoomOnDoubleClick={false}
                        preventScrolling={false}
                        proOptions={{ hideAttribution: true }}
                    >
                        <FitOnResize target={containerRef} />
                    </ReactFlow>
                </GraphState.Provider>
            </div>
        </figure>
    );
}
