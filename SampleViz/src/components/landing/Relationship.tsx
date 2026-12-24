import type { RelationshipType } from "../../types/song";
import { relationshipCopy } from "../../data/landing";

// The app's relationship colors, the same classes the Create legend and My Viz pills use.
const styles: Record<RelationshipType, { dot: string; pill: string }> = {
    sample: { dot: "bg-cyan-400", pill: "bg-cyan-500/10 text-cyan-200 border-cyan-500/25" },
    interpolation: { dot: "bg-violet-400", pill: "bg-violet-500/10 text-violet-200 border-violet-500/25" },
    parody: { dot: "bg-amber-400", pill: "bg-amber-500/10 text-amber-200 border-amber-500/25" },
};

export function RelationshipDot({ type }: { type: RelationshipType }) {
    return <span className={`inline-flex h-3 w-3 shrink-0 rounded-full ${styles[type].dot}`} aria-hidden="true" />;
}

export function RelationshipPill({ type, count }: { type: RelationshipType; count?: number }) {
    return (
        <span className={`inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-[11px] font-semibold ${styles[type].pill}`}>
            {relationshipCopy[type].name}
            {count !== undefined && <span className="ml-1.5 tabular-nums">{count}</span>}
        </span>
    );
}

export function RelationshipLegend() {
    return (
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300" aria-label="Line colors">
            {(Object.keys(styles) as RelationshipType[]).map((type) => (
                <li key={type} className="flex items-center gap-2">
                    <RelationshipDot type={type} />
                    {relationshipCopy[type].name}
                </li>
            ))}
        </ul>
    );
}
