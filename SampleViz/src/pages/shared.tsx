import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowRight } from "lucide-react";
import type { SavedVizPayload } from "../types/song";
import { GraphViewer } from "../components/graph-viewer";
import { RelationshipLegend } from "../components/landing/Relationship";
import { useDocumentTitle } from "../hooks/use-document-title";
import { ApiError, getSharedVisualization } from "../lib/visualizations";
import "../landing.css";

type Result = { shareId: string } & ({ payload: SavedVizPayload } | { error: "missing" | "failed" });

// A graph someone shared with a public link. Read-only, and open to anyone.
export default function SharedPage() {
    const { shareId = "" } = useParams();
    const [result, setResult] = useState<Result | null>(null);
    const current = result?.shareId === shareId ? result : null;
    const payload = current && "payload" in current ? current.payload : null;
    useDocumentTitle(payload ? `${payload.original.songTitle} by ${payload.original.artistName}: SampleViz` : "Shared graph: SampleViz");

    useEffect(() => {
        let cancelled = false;
        getSharedVisualization(shareId)
            .then((next) => !cancelled && setResult({ shareId, payload: next }))
            .catch((error) => {
                if (!cancelled) setResult({ shareId, error: error instanceof ApiError && error.status === 404 ? "missing" : "failed" });
            });
        return () => {
            cancelled = true;
        };
    }, [shareId]);

    if (current && "error" in current) {
        const isMissing = current.error === "missing";
        return (
            <section className="sv-container py-16 lg:py-24">
                <div className="max-w-2xl space-y-5">
                    <h1 className="sv-display">{isMissing ? "This graph isn't shared" : "This graph didn't load"}</h1>
                    <p className="sv-lede">
                        {isMissing
                            ? "The link may have been turned off, or the graph deleted. Ask whoever sent it for a new one."
                            : "Something went wrong on our side. Try again in a moment."}
                    </p>
                    {isMissing ? (
                        <Link to="/create" className="sv-cta">Create your own graph</Link>
                    ) : (
                        <button type="button" onClick={() => window.location.reload()} className="sv-cta cursor-pointer">Try again</button>
                    )}
                </div>
            </section>
        );
    }

    return (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0 space-y-3">
                    <p className="sv-eyebrow">Sample family tree</p>
                    <h1 className="sv-h2 wrap-anywhere">{payload ? payload.original.songTitle : "Loading graph…"}</h1>
                    {payload && (
                        <p className="text-slate-400 wrap-anywhere">
                            {payload.original.artistName}
                            {payload.original.releaseYear && `, ${payload.original.releaseYear}`}
                        </p>
                    )}
                    <RelationshipLegend />
                </div>
                <Link to="/create" className="sv-cta w-fit shrink-0">
                    Create your own
                    <ArrowRight className="sv-cta__arrow" aria-hidden="true" size={18} />
                </Link>
            </header>
            <div className="mt-6 flex h-[85dvh] flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/60 lg:h-[72dvh]">
                {payload && <GraphViewer key={shareId} payload={payload} />}
            </div>
        </section>
    );
}
