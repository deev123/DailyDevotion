import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NoteConflict, orderKey, readNotebook, saveField, saveOrder } from '../src/features/notes/noteStorage.ts';

function memoryStorage() {
    const values = new Map();
    return {
        values,
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key),
    };
}

const first = { id: 'a', title: 'First', body: 'Text', state: 'visibility', collapsed: false };
const second = { ...first, id: 'b', title: 'Second' };

test('independent edits to different fields and notes survive, conflicting edits are rejected', () => {
    const storage = memoryStorage();
    saveOrder(storage, [], [first]);
    saveOrder(storage, [first], [first, second]);
    saveField(storage, first, 'title', 'Renamed');
    saveField(storage, first, 'body', 'Changed');
    saveField(storage, second, 'collapsed', true);
    saveField(storage, second, 'state', 'lock');
    assert.throws(() => saveField(storage, first, 'body', 'Stale draft'), NoteConflict);
    assert.throws(() => saveOrder(storage, [first, second], [second]), NoteConflict);
    assert.deepEqual(readNotebook(storage), [
        { ...first, title: 'Renamed', body: 'Changed' },
        { ...second, collapsed: true, state: 'lock' },
    ]);
});

test('moving a note writes only the order and deleting it removes only its keys', () => {
    const storage = memoryStorage();
    storage.setItem('notebook', 'old data');
    storage.setItem('comp_a_text', 'Daily');
    saveOrder(storage, [], [first]);
    saveOrder(storage, [first], [first, second]);
    const writes = [];
    const set = storage.setItem;
    storage.setItem = (key, value) => { writes.push(key); set(key, value); };
    saveOrder(storage, [first, second], [second, first]);
    assert.deepEqual(writes, [orderKey]);
    assert.deepEqual(readNotebook(storage), [second, first]);
    assert.throws(() => saveOrder(storage, [first, second], [second]), NoteConflict);
    saveOrder(storage, [second, first], [first]);
    assert.deepEqual(readNotebook(storage), [first]);
    assert.equal([...storage.values.keys()].some(key => key.startsWith('dd:note:b:')), false);
    assert.equal(storage.getItem('comp_a_text'), 'Daily');
    assert.equal(storage.getItem('notebook'), 'old data');
});

test('a full store cannot leave a partially created note in the order or overwrite existing data', () => {
    const storage = memoryStorage();
    saveOrder(storage, [], [first]);
    const original = new Map(storage.values);
    const set = storage.setItem;
    storage.setItem = (key, value) => {
        if (key === orderKey) throw new Error('quota');
        set(key, value);
    };
    assert.throws(() => saveOrder(storage, [first], [first, second]), /quota/);
    assert.deepEqual(storage.values, original);
});
