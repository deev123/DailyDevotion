import { keys, componentKey, type AppKey } from "../../storage/keys.ts";
export type NoteContent = { title: string; body: string; state: string };
export type Note = NoteContent & { id: string; collapsed: boolean };
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const orderKey = keys.notebookOrder;

// Daily widgets and Notes use the same field names, with separate IDs.
export function noteKeys(id: string) {
    return {
        title: componentKey(id, "title"), body: componentKey(id, "text"),
        state: componentKey(id, "state"), collapsed: componentKey(id, "collapsed"),
    };
}

export class NoteConflict extends Error {}

export function readNotebook(storage: StorageAccess): Note[] | null {
    try {
        const ids: unknown = JSON.parse(storage.getItem(orderKey) ?? "[]");
        if (!Array.isArray(ids) || new Set(ids).size !== ids.length) return null;
        return ids.map(id => {
            if (typeof id !== "string" || !id) throw new Error("Invalid note ID");
            const keys = noteKeys(id);
            const title = storage.getItem(keys.title);
            const body = storage.getItem(keys.body);
            if (title === null || body === null) throw new Error("Missing note");
            return { id, title, body, state: storage.getItem(keys.state) ?? "visibility",
                collapsed: storage.getItem(keys.collapsed) === "true" };
        });
    } catch { return null; }
}

function fields(note: Note) {
    const keys = noteKeys(note.id);
    return [
        [keys.title, note.title], [keys.body, note.body],
        [keys.state, note.state], [keys.collapsed, String(note.collapsed)],
    ] as const;
}

export function saveField<K extends keyof Omit<Note, "id">>(
    storage: StorageAccess, note: Note, field: K, value: Note[K],
) {
    const key = noteKeys(note.id)[field];
    if (storage.getItem(key) !== String(note[field])) throw new NoteConflict();
    storage.setItem(key, String(value));
}

// Publish the new order only after a new note is fully written. For deletion,
// remove the ID first so an interrupted operation never leaves a dangling ID.
export function saveOrder(storage: StorageAccess, previous: Note[], next: Note[]) {
    const order = (notes: Note[]) => JSON.stringify(notes.map(note => note.id));
    if ((storage.getItem(orderKey) ?? "[]") !== order(previous)) throw new NoteConflict();
    const added = next.length > previous.length ? next.at(-1) : undefined;
    const remaining = new Set(next.map(note => note.id));
    const removed = previous.find(note => !remaining.has(note.id));
    if (removed && fields(removed).some(([key, value]) => storage.getItem(key) !== value)) throw new NoteConflict();
    const written: AppKey[] = [];
    try {
        if (added) {
            for (const [key, value] of fields(added)) {
                if (storage.getItem(key) !== null) throw new NoteConflict();
                storage.setItem(key, value);
                written.push(key);
            }
        }
        storage.setItem(orderKey, order(next));
    } catch (error) {
        for (const key of written) storage.removeItem(key);
        throw error;
    }
    if (removed) for (const [key] of fields(removed)) storage.removeItem(key);
}
