import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
    // Keep external APIs and fonts out of these local UI checks.
    await page.route('**/*', route => route.request().url().startsWith(baseURL!)
        ? route.continue() : route.abort());
    await page.goto('./');
    await page.getByRole('tab', { name: 'Daily' }).click();
});

async function addNote(page: Page) {
    await page.getByRole('button', { name: '+', exact: true }).click();
    await page.getByRole('button', { name: 'Note Box' }).click();
    return page.getByRole('region', { name: 'Notes' });
}

test('a note survives locking, collapsing and reloading', async ({ page }) => {
    const note = await addNote(page);
    const title = note.getByRole('heading');
    const body = note.locator('.notes-content');
    await title.fill('Sunday reflections');
    await body.fill('Remember this passage');
    await note.getByRole('button', { name: 'visibility', exact: true }).click();
    await expect(body).toHaveJSProperty('isContentEditable', false);
    const toggle = note.getByRole('button', { name: 'Notes', exact: true });
    await toggle.click();
    await expect(body).toBeHidden();
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(title).toHaveText('Sunday reflections');
    await expect(body).toHaveText('Remember this passage');
    await expect(body).toHaveJSProperty('isContentEditable', false);
});

test('the settings menu fits the screen and restores font size', async ({ page }) => {
    const open = page.getByRole('button', { name: 'Menu', exact: true });
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await open.click();
    await menu.getByRole('button', { name: 'Increase font size' }).click();
    await expect(menu.getByLabel('Font size in percent')).toHaveValue('105');
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    await menu.getByRole('button', { name: 'Close menu' }).click();
    await expect(menu).toBeHidden();
    await page.reload();
    await open.click();
    await expect(menu.getByLabel('Font size in percent')).toHaveValue('105');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
});

test('reset requires confirmation and cancelling preserves notes', async ({ page }) => {
    const note = await addNote(page);
    await note.locator('.notes-content').fill('Keep until confirmed');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    const reset = page.getByRole('button', { name: 'Reset app…', exact: true });
    await reset.click();
    const dialog = page.getByRole('dialog', { name: 'Reset app?' });
    const confirm = dialog.getByRole('button', { name: 'Reset app and delete data' });
    await dialog.getByRole('textbox').fill('reset');
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(note.locator('.notes-content')).toHaveText('Keep until confirmed');
    await reset.click();
    await expect(dialog.getByRole('textbox')).toHaveValue('');
    await dialog.getByRole('textbox').fill('RESET');
    await Promise.all([page.waitForEvent('load'), confirm.click()]);
    await expect(page.getByRole('tab', { name: 'Daily' })).toHaveAttribute('aria-selected', 'true');
    await expect(note).toHaveCount(0);
});

test('switching to Bible and back preserves the daily layout', async ({ page }) => {
    const note = await addNote(page);
    await note.locator('.notes-content').fill('Read again');
    const bible = page.getByRole('tab', { name: 'Bible' });
    await bible.click();
    await expect(bible).toHaveAttribute('aria-selected', 'true');
    await expect(note).toBeHidden();
    await page.reload();
    await expect(bible).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'Daily' }).click();
    await expect(note.locator('.notes-content')).toHaveText('Read again');
});
