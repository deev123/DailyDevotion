import { parseBibleState } from "../features/bible/readingHistory.ts";
import { catechisms } from "../features/catechism/catechisms.ts";
import { bibleCacheKey, catechismIndex, componentKey, fields, keys, type AppKey, type Field } from "./keys.ts";

type Put = (key: AppKey, value: string) => void;

function parse(value: string | undefined): unknown {
    try { return JSON.parse(value ?? "null"); } catch { return null; }
}

function noteId(id: string) {
    return id.replace(/^ddNote:/, "");
}

// The first notebook used an array. A later build wrote separate ddNote:* keys.
// If both exist the explicit order is newer; never resurrect removed notes.
function notebook(old: Map<string, string>, put: Put) {
    const order = old.get("notebookOrder");
    if (order !== undefined) {
        const ids = parse(order);
        if (!Array.isArray(ids) || !ids.every(id => typeof id === "string" && id.startsWith("ddNote:"))) {
            throw new Error("Invalid notebook order");
        }
        for (const id of ids) {
            if (!old.has(id + "_text") || !old.has(id + "_title")) throw new Error("Incomplete notebook");
        }
        if (new Set(ids).size !== ids.length) throw new Error("Duplicate notebook ID");
        put(keys.notebookOrder, JSON.stringify(ids.map(noteId)));
        return;
    }
    const entries = parse(old.get("notebook"));
    if (!Array.isArray(entries)) throw new Error("Invalid notebook");
    const ids: string[] = [];
    for (const entry of entries) {
        if (!entry || typeof entry.id !== "string" || !entry.id || typeof entry.title !== "string"
            || typeof entry.body !== "string" || typeof entry.collapsed !== "boolean"
            || (entry.state !== undefined && typeof entry.state !== "string")) throw new Error("Invalid note");
        const id = noteId(entry.id);
        ids.push(id);
        put(componentKey(id, "title"), entry.title);
        put(componentKey(id, "text"), entry.body);
        put(componentKey(id, "state"), entry.state ?? "visibility");
        put(componentKey(id, "collapsed"), String(entry.collapsed));
    }
    if (new Set(ids).size !== ids.length) throw new Error("Duplicate notebook ID");
    put(keys.notebookOrder, JSON.stringify(ids));
}

// Only claim component suffixes for IDs owned by this app. Other sites may
// share the same origin, including other GitHub Pages projects.
export function legacyPlan(old: Map<string, string>, put: Put): Set<string> {
    const consumed = new Set<string>();
    const layout = parse(old.get("componentsConfig"));
    const ids = new Set(["section1", "section2", "lookupBible"]);
    const passages = new Set(["section1", "section2"]);
    if (Array.isArray(layout)) {
        for (const item of layout) {
            if (typeof item?.id !== "string" || !item.id) continue;
            ids.add(item.id);
            if (["passage", "passage2", "speechPassage", "integratedSpeechPassage"].includes(item.type)) passages.add(item.id);
        }
    }
    if (old.has("notebookOrder") || old.has("notebook")) {
        notebook(old, put);
        if (old.has("notebookOrder") && old.has("notebook")) {
            // Preserve the superseded snapshot without reimporting deleted notes on reset.
            put("dd:legacy:notebook", old.get("notebook")!);
        }
        if (old.has("notebook")) consumed.add("notebook");
        if (old.has("notebookOrder")) consumed.add("notebookOrder");
    }
    const suffixes = new Map<string, (id: string) => AppKey>();
    for (const field of Object.keys(fields) as Field[]) {
        suffixes.set("_" + field, id => componentKey(id, field));
    }
    for (const { file } of catechisms) suffixes.set("_index_" + file, id => catechismIndex(id, file));

    for (const [name, value] of old) {
        if (name.startsWith("dd:") || consumed.has(name)) continue;
        let target: AppKey | undefined;
        if (Object.hasOwn(keys, name)) target = keys[name as keyof typeof keys];
        else if (name.startsWith("bibleApiCache:")) target = bibleCacheKey(name.slice("bibleApiCache:".length));
        else {
            for (const [suffix, makeKey] of suffixes) {
                if (!name.endsWith(suffix)) continue;
                const id = name.slice(0, -suffix.length);
                if (ids.has(id) || /^comp_[a-z0-9]+$|^lookupBible_\d+$/.test(id) || id.startsWith("ddNote:")) {
                    target = makeKey(noteId(id));
                    break;
                }
            }
        }
        if (target) {
            put(target, value);
            consumed.add(name);
        }
    }
    for (const id of passages) {
        const value = old.get(id);
        if (value === undefined || consumed.has(id) || id.startsWith("dd:")) continue;
        const index = parse(value);
        if (typeof index !== "number" || !Number.isSafeInteger(index) || index < 0) continue;
        if (!old.has(id + "_index")) put(componentKey(id, "index"), String(index));
        consumed.add(id);
    }
    // The lookup reader used to keep preferences per chapter. Preserve every
    // chapter and adopt the active one's settings only when no shared value exists.
    const { current } = parseBibleState(old.get("lookupBibleState") ?? null);
    for (const field of ["speechFollow", "speechContinue", "voice", "speechRate"] as const) {
        const value = old.get(`lookupBible_${current.index}_${field}`);
        if (value !== undefined && !old.has("lookupBible_" + field)) put(componentKey("lookupBible", field), value);
    }
    return consumed;
}
