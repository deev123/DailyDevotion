import { catechismIndex, componentKey, fields, type AppKey, type Field } from "./keys.ts";
import { catechisms } from "../features/catechism/catechisms.ts";
import { migrateStorage } from "./migrations.ts";

export function createStorageManager(source: () => Storage) {
    return {
        initialize() { migrateStorage(source()); },
        getItem(key: AppKey) { return source().getItem(key); },
        setItem(key: AppKey, value: string) { source().setItem(key, value); },
        removeItem(key: AppKey) { source().removeItem(key); },
        removeComponent(id: string) {
            const store = source();
            for (const field of Object.keys(fields) as Field[]) store.removeItem(componentKey(id, field));
            for (const { file } of catechisms) store.removeItem(catechismIndex(id, file));
        },
        reset() {
            const store = source();
            for (let i = store.length - 1; i >= 0; i--) {
                const key = store.key(i);
                if (key?.startsWith("dd:")) store.removeItem(key);
            }
        },
    };
}

export const appStorage = createStorageManager(() => globalThis.localStorage);
