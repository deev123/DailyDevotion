import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createStorageManager } from '../../src/storage/manager.ts';
import { keys, fields } from '../../src/storage/keys.ts';
import { catechisms } from '../../src/features/catechism/catechisms.ts';
import { globals, components, books, rows } from './legacy-fixture.mjs';
import { memoryStorage } from './memory.mjs';

const version = 'dd:meta:schemaVersion';
const unrelated = { unrelated_index: '123', other_text: 'keep', comp_abc_unknown: 'preserve', future_data: 'v2' };
const legacy = { ...unrelated, ...Object.fromEntries(rows.map(([old, , value]) => [old, value])), notebookOrder: '["ddNote:a"]' };
const expected = { ...unrelated, ...Object.fromEntries(rows.map(([, key, value]) => [key, value])),
    'dd:reader:lookupBible:speechRate': '1.15', 'dd:layout:notes:order': '["a"]', [version]: '1' };
const migrate = store => createStorageManager(() => store).initialize();

test('the independently maintained fixture covers every registered setting, field and catechism', () => {
    assert.deepEqual(Object.keys(keys).sort(), [...globals.map(([key]) => key), 'notebookOrder'].sort());
    assert.deepEqual(Object.keys(fields).sort(), components.map(([key]) => key.split('_').at(-1)).sort());
    assert.deepEqual(catechisms.map(item => item.file).sort(), books);
});

test('all legacy keys migrate exactly and a second launch performs no writes', () => {
    const store = memoryStorage(legacy);
    migrate(store);
    assert.deepEqual(Object.fromEntries(store.data), expected);
    store.setItem = store.removeItem = () => assert.fail('unexpected write on restart');
    migrate(store);
});

test('each possible write failure preserves the source and a subsequent retry succeeds', () => {
    for (let stop = 0; stop < Object.keys(expected).length - Object.keys(unrelated).length; stop++) {
        const store = memoryStorage(legacy);
        const write = store.setItem;
        let count = 0;
        store.setItem = (key, value) => {
            if (count++ === stop) throw new Error('quota exceeded');
            write(key, value);
        };
        assert.throws(() => migrate(store), /quota/);
        assert.deepEqual(Object.fromEntries(store.data), legacy);
        store.setItem = write;
        migrate(store);
        assert.deepEqual(Object.fromEntries(store.data), expected);
    }
});

test('restarts a partial copy but never overwrites a conflicting destination', () => {
    const store = memoryStorage({ ...legacy, 'dd:note:a:title': 'Personal' });
    migrate(store);
    assert.deepEqual(Object.fromEntries(store.data), expected);
    const conflict = { ...legacy, 'dd:note:a:title': 'Different' };
    const blocked = memoryStorage(conflict);
    assert.throws(() => migrate(blocked), /destination/);
    assert.deepEqual(Object.fromEntries(blocked.data), conflict);
});

test('verifies copies before committing, even when the backend silently drops a write', () => {
    for (const missing of ['dd:note:a:text', version]) {
        const store = memoryStorage(legacy);
        const write = store.setItem;
        store.setItem = (key, value) => { if (key !== missing) write(key, value); };
        assert.throws(() => migrate(store));
        assert.deepEqual(Object.fromEntries(store.data), legacy);
    }
});

test('an empty install, malformed input and unknown schema versions are handled safely', () => {
    const fresh = memoryStorage();
    migrate(fresh);
    assert.deepEqual(Object.fromEntries(fresh.data), { [version]: '1' });
    for (const source of [{ [version]: '99' }, { [version]: 'bad' }, { notebook: '{' },
        { notebookOrder: '["ddNote:missing"]' }, { notebook: '[{"title":"missing body"}]' }]) {
        const store = memoryStorage(source);
        assert.throws(() => migrate(store));
        assert.deepEqual(Object.fromEntries(store.data), source);
    }
    const badLayout = memoryStorage({ componentsConfig: '{', other_text: 'keep' });
    migrate(badLayout);
    assert.equal(badLayout.getItem('dd:layout:daily:components'), '{');
    assert.equal(badLayout.getItem('other_text'), 'keep');
});

test('old notebook splits into independent keys without losing order, plain text or hidden state', () => {
    const store = memoryStorage({ notebook: JSON.stringify([
        { id: 'b', title: 'First', body: '<b>literal</b>\n😀', collapsed: true, state: 'visibility_off' },
        { id: 'a', title: '', body: '', collapsed: false },
    ]) });
    migrate(store);
    assert.deepEqual(Object.fromEntries(store.data), {
        [version]: '1', 'dd:layout:notes:order': '["b","a"]',
        'dd:note:b:title': 'First', 'dd:note:b:text': '<b>literal</b>\n😀',
        'dd:note:b:state': 'visibility_off', 'dd:note:b:collapsed': 'true',
        'dd:note:a:title': '', 'dd:note:a:text': '', 'dd:note:a:state': 'visibility', 'dd:note:a:collapsed': 'false',
    });
});

test('only the manager accesses browser localStorage', () => {
    const root = new URL('../../src/', import.meta.url);
    for (const path of readdirSync(root, { recursive: true })) {
        if (!/\.tsx?$/.test(path) || path === 'storage/manager.ts') continue;
        const source = readFileSync(new URL(path, root), 'utf8');
        assert.doesNotMatch(source.replace(/^\s*\/\/.*$/gm, ''), /\blocalStorage\b/, path);
    }
});

test('older passage indices and per-chapter speech settings never replace a newer preference', () => {
    const store = memoryStorage({
        componentsConfig: JSON.stringify(['psalm', 'bible', 'broken'].map(id => ({ type: 'passage', id, list: 'Psalms.txt' }))),
        psalm: '42', bible: '7', bible_index: '12', broken: 'invalid',
        lookupBible_0_voice: 'previous', lookupBible_voice: 'chosen',
        lookupBible_0_speechFollow: 'true', lookupBible_0_speechContinue: 'false',
    });
    migrate(store);
    assert.deepEqual(Object.fromEntries(store.data), {
        [version]: '1', 'dd:layout:daily:components': JSON.stringify(['psalm', 'bible', 'broken'].map(id => ({ type: 'passage', id, list: 'Psalms.txt' }))),
        'dd:reader:psalm:index': '42', 'dd:reader:bible:index': '12', broken: 'invalid',
        'dd:reader:lookupBible_0:voice': 'previous', 'dd:reader:lookupBible:voice': 'chosen',
        'dd:reader:lookupBible_0:speechFollow': 'true', 'dd:reader:lookupBible:speechFollow': 'true',
        'dd:reader:lookupBible_0:speechContinue': 'false', 'dd:reader:lookupBible:speechContinue': 'false',
    });
});

test('a newer empty note order wins over a superseded notebook, including after reset', () => {
    const store = memoryStorage({ notebookOrder: '[]', notebook: '[{"id":"deleted"}]', other: 'untouched' });
    const manager = createStorageManager(() => store);
    manager.initialize();
    assert.equal(store.getItem('dd:legacy:notebook'), '[{"id":"deleted"}]');
    assert.equal(store.getItem('dd:layout:notes:order'), '[]');
    manager.reset();
    manager.initialize();
    assert.deepEqual(Object.fromEntries(store.data), { other: 'untouched', [version]: '1' });
});

test('a legacy tab changing a source during migration stops cleanup and preserves its edit', () => {
    const store = memoryStorage({ section1_index: '1' });
    const write = store.setItem;
    store.setItem = (key, value) => {
        write(key, value);
        if (key === 'dd:reader:section1:index') write('section1_index', '2');
    };
    assert.throws(() => migrate(store), /Source changed/);
    assert.deepEqual(Object.fromEntries(store.data), { section1_index: '2' });
});

test('removing a widget deletes only its keys, including all catechism indices', () => {
    const store = memoryStorage(legacy);
    const manager = createStorageManager(() => store);
    manager.initialize();
    manager.removeComponent('comp_cat');
    const remaining = Object.fromEntries(Object.entries(expected).filter(([name]) => !name.startsWith('dd:catechism:comp_cat:')));
    assert.deepEqual(Object.fromEntries(store.data), remaining);
    manager.reset();
    assert.deepEqual(Object.fromEntries(store.data), unrelated);
});
