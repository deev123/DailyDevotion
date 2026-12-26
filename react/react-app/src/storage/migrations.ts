import { schemaKey, type AppKey } from "./keys.ts";
import { legacyPlan } from "./legacy.ts";

// Each step plans its writes without changing storage. Append new steps here.
const steps = [legacyPlan];

function snapshot(storage: Storage) {
    const entries = new Map<string, string>();
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key === null) continue;
        const value = storage.getItem(key);
        if (value !== null) entries.set(key, value);
    }
    return entries;
}

export function migrateStorage(storage: Storage) {
    const marker = storage.getItem(schemaKey);
    const version = marker === null ? 0 : Number(marker);
    if (!Number.isSafeInteger(version) || version < 0 || version > steps.length
        || (marker !== null && String(version) !== marker)) throw new Error("Unsupported storage version");

    for (let i = version; i < steps.length; i++) {
        const old = snapshot(storage);
        const writes = new Map<AppKey, string>();
        const consumed = steps[i](old, (key, value) => {
            if (writes.has(key) && writes.get(key) !== value) throw new Error("Conflicting migration sources");
            writes.set(key, value);
        });
        const created: AppKey[] = [];
        try {
            for (const [key, value] of writes) {
                const existing = storage.getItem(key);
                if (existing === value) continue; // Restart after an interrupted copy.
                if (existing !== null) throw new Error("Migration destination already in use");
                storage.setItem(key, value);
                created.push(key);
            }
            for (const [key, value] of writes) {
                if (storage.getItem(key) !== value) throw new Error("Migration verification failed");
            }
            for (const key of consumed) {
                if (storage.getItem(key) !== old.get(key)) throw new Error("Source changed during migration");
            }
            storage.setItem(schemaKey, String(i + 1));
            if (storage.getItem(schemaKey) !== String(i + 1)) throw new Error("Could not save storage version");
        } catch (error) {
            // A failed copy must leave the original dataset usable.
            if (storage.getItem(schemaKey) === (old.get(schemaKey) ?? null)) {
                for (const key of created) {
                    if (storage.getItem(key) === writes.get(key)) storage.removeItem(key);
                }
            }
            throw error;
        }
        for (const key of consumed) {
            if (!writes.has(key as AppKey) && storage.getItem(key) === old.get(key)) storage.removeItem(key);
        }
    }
}
