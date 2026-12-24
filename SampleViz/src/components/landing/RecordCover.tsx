// A song's cover: the real album art when we have it, otherwise a record label generated from the title.
export function RecordCover({ title, original, artUrl, size }: { title: string; original?: boolean; artUrl?: string; size: number }) {
    if (artUrl) {
        return <img src={artUrl} alt="" width={size} height={size} className="sv-cover sv-cover--art" loading="lazy" decoding="async" />;
    }
    // The label's rotation comes from the title so each record looks slightly different.
    const turn = [...title].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360;
    return (
        <span
            className="sv-cover"
            data-original={original ? "" : undefined}
            style={{ width: size, height: size, rotate: `${turn}deg` }}
            aria-hidden="true"
        >
            <span className="sv-cover__label" />
        </span>
    );
}
