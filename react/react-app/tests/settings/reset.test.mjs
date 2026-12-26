import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appStorageKeys } from '../../src/features/settings/appStorageKeys.ts';

function remainingAfterReset(entries) {
    const keys = Object.keys(entries);
    const removed = appStorageKeys({
        length: keys.length,
        key: index => keys[index],
        getItem: key => entries[key] ?? null,
    });
    return keys.filter(key => !removed.has(key));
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
        notebook: "notes",
        notebookScrollY: "70",
        'bibleApiCache:chapter': 'cached',
        comp_123_text: 'note',
        lookupBible_12_voice: 'voice',
        other_text: 'keep',
        other_voice: 'keep',
    }), ['other_text', 'other_voice']);
});
