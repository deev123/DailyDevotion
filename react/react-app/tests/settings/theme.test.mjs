import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasReadableContrast, readableText } from '../../src/features/settings/themeContrast.ts';

test('the minimum brightness gap is inclusive in either colour order', () => {
    for (const grey of ['#1e1e1e', '#1d1d1d']) {
        const expected = grey === '#1e1e1e';
        assert.equal(hasReadableContrast('#000', grey), expected);
        assert.equal(hasReadableContrast(grey, '#000'), expected);
    }
});

test('short hex colours match their expanded values', () => {
    assert.equal(hasReadableContrast('#abc', '#AABBCC'), false);
    assert.equal(readableText('#0f0'), '#000000');
    assert.equal(readableText('#00f'), '#ffffff');
});

test('fallback text switches at the midpoint of the brightness scale', () => {
    assert.equal(readableText('#7f7f7f'), '#ffffff');
    assert.equal(readableText('#808080'), '#000000');
});
