import type { RelationshipType } from "../../types/song";

// A small static family tree for cards: the original on the left, the songs that used it on the right.
export function MiniGraph({ types, className = "" }: { types: RelationshipType[]; className?: string }) {
    const root = { x: 24, y: 60 };
    const ys = types.length === 1 ? [60] : types.map((_, i) => 22 + (i * 76) / (types.length - 1));

    return (
        <svg viewBox="0 0 240 120" preserveAspectRatio="xMinYMid meet" className={`sv-mini ${className}`} aria-hidden="true">
            <g className="sv-trace">
                {types.map((type, i) => (
                    <path
                        key={i}
                        d={`M${root.x} ${root.y} C120 ${root.y}, 120 ${ys[i]}, 216 ${ys[i]}`}
                        className={`sv-line sv-line--${type}`}
                        style={{ animationDelay: `${i * 70}ms` }}
                    />
                ))}
            </g>
            {ys.map((y, i) => (
                <circle key={i} cx={216} cy={y} r={7} className="sv-mini__node" />
            ))}
            <circle cx={root.x} cy={root.y} r={11} className="sv-mini__node sv-mini__node--root" />
        </svg>
    );
}
