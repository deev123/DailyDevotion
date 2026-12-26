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
    await note.getByRole('button', { name: 'Lock note', exact: true }).click();
    await expect(body).toHaveJSProperty('isContentEditable', false);
    const toggle = note.getByRole('button', { name: 'Notes', exact: true });
    await toggle.click();
    const collapsed = page.getByRole('button', { name: 'Sunday reflections', exact: true });
    await expect(collapsed).toHaveAttribute('aria-expanded', 'false');
    await page.reload();
    await expect(collapsed).toHaveAttribute('aria-expanded', 'false');
    await collapsed.click();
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

test('collapsed chapters keep their full titles in Daily and the contents menu', async ({ page }) => {
    const section = page.locator('#contents-section2');
    await expect(section.getByRole('button', { name: 'Genesis 1', exact: true })).toBeVisible();
    await section.locator('.layout-section-toggle').click();
    await expect(section.locator('.layout-section-toggle')).toHaveAccessibleName('Genesis 1');
    await page.reload();
    await expect(section.locator('.layout-section-toggle')).toHaveAccessibleName('Genesis 1');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Contents' })
        .getByRole('button', { name: 'Genesis 1', exact: true })).toBeVisible();
});

test('older collapsed layouts recover their saved chapter and formatted note title', async ({ page }) => {
    await page.evaluate(() => {
        localStorage.clear(); // Simulate a browser opening an unversioned installation.
        localStorage.setItem('componentsConfig', JSON.stringify([
            { id: 'reader', type: 'passage2', list: 'Psalms.txt' },
            { id: 'journal', type: 'notebox' },
        ]));
        localStorage.setItem('collapsedLayoutSections', JSON.stringify(['reader', 'journal']));
        localStorage.setItem('reader_index', '22');
        localStorage.setItem('journal_title', '<b>Sunday</b> notes');
    });
    await page.reload();
    const titles = page.locator('#devotion-panel .layout-section-toggle');
    await expect(titles.nth(0)).toHaveAccessibleName('Psalm 23');
    await expect(titles.nth(1)).toHaveAccessibleName('Sunday notes');
    await expect(page.locator('#devotion-panel .layout-section-content:visible')).toHaveCount(0);
});

test('long saved titles stay compact in Daily and Contents', async ({ page }) => {
    const longTitle = 'A very long descriptive title '.repeat(6).trim();
    await page.evaluate(title => {
        localStorage.clear(); // Simulate a browser opening an unversioned installation.
        localStorage.setItem('componentsConfig', JSON.stringify([
            { id: 'questions', type: 'catechism', list: 'Heidelberg_Catechism.json' },
            { id: 'audio', type: 'audioPlayer' },
            { id: 'pdf', type: 'pdfReader' },
            { id: 'journal', type: 'notebox' },
        ]));
        localStorage.setItem('collapsedLayoutSections', JSON.stringify({
            questions: 'Heidelberg Catechism — 1. ' + title, audio: title, pdf: 'Study guide', journal: title,
        }));
    }, longTitle);
    await page.reload();
    const labels = ['Catechism', 'Audio player', 'Study guide', longTitle];
    const headings = page.locator('#devotion-panel .layout-section-toggle span:first-child');
    await expect(headings).toHaveText(labels);
    await expect(headings.last()).toHaveCSS('text-overflow', 'ellipsis');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Contents' }).getByRole('button')).toHaveText(labels);
});

test('keyboard tab navigation preserves reordering of Daily widgets independently of Notes', async ({ page }) => {
    const note = await addNote(page);
    await note.getByRole('heading').fill('Reading journal');
    await note.getByRole('button', { name: '⋮' }).click();
    await page.getByRole('button', { name: 'Move Up' }).click();
    const daily = page.getByRole('tab', { name: 'Daily' });
    await daily.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Notes' })).toBeFocused();
    await page.getByRole('button', { name: 'Add note' }).click();
    await page.locator('#notes-panel h2').fill('Separate note');
    await page.getByRole('tab', { name: 'Notes' }).press('ArrowLeft');
    await expect(daily).toBeFocused();
    await page.reload();
    const sections = page.locator('#devotion-panel .layout-section');
    await expect(sections).toHaveCount(3);
    await expect(sections.nth(1).locator('.notes-header h2')).toHaveText('Reading journal');
});
