import { expect, test } from '@playwright/test';

test('an existing profile upgrades before rendering and keeps Daily and Notes separate', async ({ page, baseURL }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => route.request().url().startsWith(baseURL!) ? route.continue() : route.abort());
    await page.addInitScript(() => {
        if (localStorage.getItem('fixture')) return;
        localStorage.setItem('fixture', 'leave alone');
        localStorage.setItem('activeAppTab', 'notes');
        localStorage.setItem('themeFontSize', '125');
        localStorage.setItem('componentsConfig', '[{"type":"notebox","id":"journal"}]');
        localStorage.setItem('journal_title', '<b>Daily journal</b>');
        localStorage.setItem('journal_text', '<i>Formatted text</i>');
        localStorage.setItem('notebook', JSON.stringify([
            { id: 'first', title: 'Personal', body: 'A < B', collapsed: false },
            { id: 'second', title: 'Study', body: 'Hidden until opened', collapsed: true, state: 'lock' },
        ]));
    });
    await page.goto('./');
    const notes = page.getByRole('tabpanel', { name: 'Notes' });
    await expect(notes.locator('.notes-content')).toHaveText('A < B');
    await notes.getByRole('button', { name: 'Study' }).click();
    await expect(notes.locator('.notes-content').last()).toHaveJSProperty('isContentEditable', false);
    await notes.locator('.notes-content').first().fill('After upgrade');
    await page.getByRole('tab', { name: 'Daily' }).click();
    await expect(page.locator('#devotion-panel .notes-header b')).toHaveText('Daily journal');
    await expect(page.locator('#devotion-panel .notes-content i')).toHaveText('Formatted text');
    await page.reload();
    await page.getByRole('tab', { name: 'Notes' }).click();
    await expect(notes.locator('.notes-content')).toHaveText(['After upgrade', 'Hidden until opened']);
    expect(await page.evaluate(() => [
        localStorage.getItem('dd:meta:schemaVersion'), localStorage.getItem('dd:settings:font:size'),
        localStorage.getItem('dd:note:first:text'), localStorage.getItem('fixture'),
        localStorage.getItem('notebook'), localStorage.getItem('journal_text'),
    ])).toEqual(['1', '125', 'After upgrade', 'leave alone', null, null]);
    expect(errors).toEqual([]);
});

test('a failed upgrade blocks app writes and Retry recovers the original profile', async ({ page, baseURL }) => {
    await page.route('**/*', route => route.request().url().startsWith(baseURL!) ? route.continue() : route.abort());
    await page.addInitScript(() => {
        if (sessionStorage.getItem('attempted')) return;
        sessionStorage.setItem('attempted', '1');
        localStorage.setItem('activeAppTab', 'notes');
        localStorage.setItem('notebook', '[{"id":"a","title":"Stored","body":"Preserve me","collapsed":false}]');
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            if (key === 'dd:note:a:text') throw new DOMException('full', 'QuotaExceededError');
            set.call(this, key, value);
        };
    });
    await page.goto('./');
    await expect(page.getByRole('alert')).toContainText('Could not open');
    expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(['activeAppTab', 'notebook']);
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('#notes-panel .notes-content')).toHaveText('Preserve me');
});
