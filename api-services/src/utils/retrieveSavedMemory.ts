const commonWords = new Set(
    "about also and are can could did does for from have how into just like make me my need now our please remember saved should tell than that the their there these they this use want was were what when where which who will with would you your love".split(" "),
);

function keywords(text: string) {
    return new Set((text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])
        .filter(word => !commonWords.has(word)));
}

export function retrieveSavedMemory(query: string, entries: { content: string }[]): string[] {
    const queryWords = keywords(query);
    const ranked = entries.map(({ content }) => {
        const words = keywords(content);
        const overlap = [...queryWords].filter(word => words.has(word)).length;
        return { content, overlap, density: overlap / Math.max(words.size, 1) };
    }).filter(entry => entry.overlap > 0)
        .sort((a, b) => b.overlap - a.overlap || b.density - a.density);

    // Keep the per-response prompt budget smaller than the account's storage quota.
    let remaining = 900;
    const selected: string[] = [];
    for (const { content } of ranked.slice(0, 3)) {
        if (content.length <= remaining) {
            selected.push(content);
            remaining -= content.length;
            continue;
        }
        // Center a long excerpt around its first matching phrase.
        const words = [...content.matchAll(/[\p{L}\p{N}]{2,}/gu)];
        const match = words.find(word => queryWords.has(word[0].normalize("NFKC").toLowerCase()));
        if (remaining < 80 || !match) continue;
        const start = Math.min(content.length - remaining, Math.max(0, match.index - 100));
        selected.push(content.slice(start, start + remaining).trim());
        break;
    }
    return selected;
}
