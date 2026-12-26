import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorageManager } from '../../src/storage/manager.ts';
import { memoryStorage } from '../storage/memory.mjs';

function remainingAfterReset(entries) {
    const store = memoryStorage(entries);
    const manager = createStorageManager(() => store);
    manager.initialize();
    manager.reset();
    return [...store.data.keys()];
}

test('reset clears Psalter preferences and progress for each catechism', () => {
    assert.deepEqual(remainingAfterReset({
        componentsConfig: JSON.stringify([{ id: 'songs' }, { id: 'lesson' }]),
        songs_tune: 'Psalm 1',
        songs_tuneSpeed: '1.25',
        lesson_catechism: 'Heidelberg_Catechism.json',
        'lesson_index_Heidelberg_Catechism.json': '12',
        'lesson_index_Westminster_Shorter_Catechism.json': '6',
        other_tune: 'keep',
        'other_index_Heidelberg_Catechism.json': 'keep',
        lesson_index_unrelated: 'keep',
    }), ['other_tune', 'other_index_Heidelberg_Catechism.json', 'lesson_index_unrelated']);
});

test('a corrupt layout still allows reset without wiping unrelated storage', () => {
    assert.deepEqual(remainingAfterReset({
        componentsConfig: '{',
        themeText: '#fff',
        notebookOrder: '["ddNote:1"]',
        'ddNote:1_text': 'note',
        'ddNote:1_title': 'title',
        'ddNote:1_state': 'lock',
        'ddNote:1_collapsed': 'true',
        notebookScrollY: "70",
        'bibleApiCache:chapter': 'cached',
        comp_123_text: 'note',
        lookupBible_12_voice: 'voice',
        other_text: 'keep',
        other_voice: 'keep',
    }), ['other_text', 'other_voice']);
});
