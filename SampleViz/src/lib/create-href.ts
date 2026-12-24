// Opens the Create page with the original song's title filled in (the Create page reads ?q=).
export function createHref(originalTitle: string) {
    return `/create?q=${encodeURIComponent(originalTitle)}`;
}
