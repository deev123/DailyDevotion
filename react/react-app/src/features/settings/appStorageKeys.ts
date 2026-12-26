import { catechisms } from "../catechism/catechisms.ts";

const appKeys = [
    "autoScrollEnabled", "autoScrollSpeed", "autoScrollPosition",
    "activeAppTab", "notebook", "notebookScrollY", "devotionScrollY", "lookupBibleState",
    "componentsConfig", "collapsedLayoutSections", "streak", "themeBackground", "themeText", "themePreset",
    "themeCustomBackground", "themeCustomText", "themeFont", "themeFontSize", "themeLetterSpacing", "defaultSpeechVoice", "defaultBibleVersion",
];
const componentSuffixes = [
    "_tune", "_tuneSpeed", "_catechism",
    ...catechisms.map(({ file }) => `_index_${file}`),
    "_index", "_version", "_title", "_text", "_state", "_voice", "_speechRate", "_speechPosition",
    "_speechFollow", "_speechContinue", "_videoPositions", "_videoPlaylist", "_customVideos", "_customVideoIndex", "_pdfSections", "_audioRate", "_flashcard",
];

export function appStorageKeys(storage: Pick<Storage, "getItem" | "key" | "length">): Set<string> {
    const ids = new Set(["section1", "section2"]);
    try {
        const config: unknown = JSON.parse(storage.getItem("componentsConfig") ?? "[]");
        if (Array.isArray(config)) {
            for (const entry of config) if (typeof entry?.id === "string") ids.add(entry.id);
        }
    } catch { /* Still remove known keys if the saved layout is malformed. */ }
    const keys = new Set(appKeys);
    for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key) continue;
        if (key.startsWith("bibleApiCache:")) keys.add(key);
        for (const suffix of componentSuffixes) {
            if (!key.endsWith(suffix)) continue;
            const id = key.slice(0, -suffix.length);
            if (id === "lookupBible" || ids.has(id) || /^comp_[a-z0-9]+$/u.test(id) || /^lookupBible_\d+$/u.test(id)) keys.add(key);
        }
    }
    return keys;
}
