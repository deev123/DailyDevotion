import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../src/features/speech/speechFollow.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { followSpeechHighlight } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
let callback, scrolls, offset, reduced;
globalThis.requestAnimationFrame = fn => { callback = fn; return 1; };
globalThis.cancelAnimationFrame = () => { callback = null; };
globalThis.document = { hidden: false };
globalThis.window = { innerHeight: 800, matchMedia: () => ({ matches: reduced }), scrollBy: ({ top }) => { scrolls.push(top); offset += top; } };
after(() => { delete globalThis.window; delete globalThis.document; delete globalThis.requestAnimationFrame; delete globalThis.cancelAnimationFrame; });
function setup(top = 600, blocked = () => false) {
    scrolls = []; offset = 0; reduced = false;
    const target = { getClientRects: () => [{}], getBoundingClientRect: () => ({ top: top - offset, bottom: top + 20 - offset }), closest: () => null, scrollIntoView: options => scrolls.push(options) };
    return { stop: followSpeechHighlight({ isConnected: true, querySelectorAll: () => [target] }, blocked), move: value => { top = value; } };
}
function tick(time) { callback(time); }
test('scrolls continuously and adjusts when speech moves ahead', () => {
    const { stop, move } = setup(); tick(0); tick(100); tick(200);
    assert.ok(scrolls.length === 2 && scrolls.every(n => n > 0));
    const before = scrolls.at(-1); move(750); tick(300); assert.ok(scrolls.at(-1) > before);
    stop(); assert.equal(callback, null);
});
test('keeps moving forward even when the highlight is centred', () => {
    const { stop } = setup(408);
    for (let time = 0; time <= 3000; time += 100) tick(time);
    assert.ok(scrolls.length > 0);
    assert.ok(scrolls.every(amount => amount > 0));
    stop();
});
test('pauses while blocked or hidden and resumes without a time jump', () => {
    let blocked = true; const { stop } = setup(700, () => blocked);
    tick(0); tick(5000); assert.equal(scrolls.length, 0);
    blocked = false; tick(10000); assert.equal(scrolls.length, 0);
    tick(10100); assert.ok(scrolls[0] > 0);
    document.hidden = true; tick(10200); assert.equal(scrolls.length, 1);
    stop(); document.hidden = false;
});
test('reduced motion only moves when the highlight leaves the viewport', () => {
    const { stop, move } = setup(450); reduced = true; tick(0); assert.equal(scrolls.length, 0);
    move(900); tick(100); assert.deepEqual(scrolls[0], { block: 'center', inline: 'nearest', behavior: 'instant' }); stop();
});
