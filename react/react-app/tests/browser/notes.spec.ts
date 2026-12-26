import { expect, test, type Page } from '@playwright/test';

async function seedNotes(page: Page, entries: { title: string; body: string }[]) {
    await page.evaluate(notes => {
        const ids = notes.map(({ title, body }, index) => {
            const id = String(index);
            localStorage.setItem('dd:note:' + id + ':title', title);
            localStorage.setItem('dd:note:' + id + ':text', body);
            localStorage.setItem('dd:note:' + id + ':state', 'visibility');
            localStorage.setItem('dd:note:' + id + ':collapsed', 'false');
            return id;
        });
        localStorage.setItem('dd:layout:notes:order', JSON.stringify(ids));
    }, entries);
    await page.reload();
}

test.beforeEach(async ({ page, baseURL }) => {
    const content = Array.from({ length: 50 }, (_, i) =>
        `<p data-verse="${i + 1}">Verse ${i + 1}. A sample passage for testing the reading position.</p>`).join('');
    await page.route('**/*', route => {
        const url = route.request().url();
        if (url.startsWith(baseURL!)) return route.continue();
        if (url.includes('/passages/')) return route.fulfill({ json: { content, reference: 'Genesis 1' } });
        return route.abort();
    });
    await page.addInitScript(() => localStorage.setItem('dd:settings:bible:version', '111'));
    await page.goto('./');
    await page.getByRole('tab', { name: 'Notes' }).click();
});

test('notes save as typed and restore individual open states', async ({ page }) => {
    const add = page.getByRole('button', { name: 'Add note' });
    const panel = page.getByRole('tabpanel', { name: 'Notes' });
    const title = panel.getByRole('heading');
    const body = panel.locator('.notes-content');
    await add.click();
    await title.fill('Genesis');
    await title.press('Enter');
    await expect(body).toBeFocused();
    await page.keyboard.type('First line');
    await panel.getByRole('button', { name: 'Genesis' }).click();
    await add.click();
    await title.fill('Psalms');
    await body.fill('One\nTwo');
    await page.reload();
    await expect(page.getByRole('tab', { name: 'Notes' })).toHaveAttribute('aria-selected', 'true');
    await expect(body).toHaveText('One\nTwo');
    const first = panel.getByRole('region', { name: 'Genesis' });
    await expect(first.locator('.notes-content')).toBeHidden();
    await first.getByRole('button', { name: 'Genesis' }).click();
    await expect(first.locator('.notes-content')).toHaveText('First line');
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('existing notes can be reordered, locked and removed from their widget menu', async ({ page }) => {
    await seedNotes(page, [
        { title: 'Genesis', body: 'A < B' },
        { title: 'Romans', body: 'Saved text' },
    ]);
    const panel = page.getByRole('tabpanel', { name: 'Notes' });
    const headings = panel.getByRole('heading');
    const romans = panel.getByRole('region', { name: 'Romans' });
    const menu = romans.getByRole('button', { name: '⋮' });
    await romans.getByRole('button', { name: 'Lock note', exact: true }).click();
    await menu.click();
    await page.getByRole('button', { name: 'Move Up' }).click();
    await page.reload();
    await expect(headings).toHaveText(['Romans', 'Genesis']);
    await expect(romans.locator('.notes-content')).toHaveJSProperty('isContentEditable', false);
    await menu.click();
    await page.getByRole('button', { name: 'Move Down' }).click();
    await expect(headings).toHaveText(['Genesis', 'Romans']);
    await menu.click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.reload();
    await expect(headings).toHaveText(['Genesis']);
    await expect(panel.locator('.notes-content')).toHaveText('A < B');
});

test('Bible and Notes keep independent reading positions', async ({ page }) => {
    const panel = page.getByRole('tabpanel', { name: 'Notes' });
    const bible = page.getByRole('tab', { name: 'Bible' });
    const notes = page.getByRole('tab', { name: 'Notes' });
    await page.getByRole('button', { name: 'Add note' }).click();
    await panel.locator('.notes-content').fill('Line of notes\n'.repeat(120));
    await panel.evaluate(el => { el.scrollTop = 870; });
    await expect.poll(() => page.evaluate(() => localStorage.getItem('dd:layout:notes:scrollY'))).toBe('870');
    await bible.click();
    const verse = page.locator('#bible-panel [data-verse="20"]').first();
    await expect(verse).toBeVisible();
    await verse.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.mouse.wheel(0, -60);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await expect(notes).toBeInViewport();
    const top = () => verse.evaluate(el => Math.round(el.getBoundingClientRect().top));
    const before = await top();
    await notes.click();
    await expect(panel).toHaveJSProperty('scrollTop', 870);
    await bible.click();
    await expect.poll(async () => Math.abs(await top() - before)).toBeLessThan(3);
    await notes.click();
    await page.reload();
    await expect(panel).toHaveJSProperty('scrollTop', 870);
    await bible.click();
    await expect.poll(async () => Math.abs(await top() - before)).toBeLessThan(3);
});

test('scrolling a large-print note never leaves text peeking above its header', async ({ page }, testInfo) => {
    await page.evaluate(() => {
        localStorage.setItem('dd:settings:font:family', 'opendyslexic');
        localStorage.setItem('dd:settings:font:size', '150');
    });
    await seedNotes(page, [
        { title: 'Reading', body: 'Line of notes\n'.repeat(60) },
        { title: 'Genesis', body: 'Next note' },
    ]);
    const panel = page.getByRole('tabpanel', { name: 'Notes' });
    await expect(panel).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const gap = await panel.evaluate(el => {
        const header = el.querySelector('.notes-header')!;
        const body = el.querySelector('.notes-content')!;
        // Scroll far enough that the body would reach the top of the panel.
        el.scrollTop += body.getBoundingClientRect().top - el.getBoundingClientRect().top + 80;
        const top = el.getBoundingClientRect().top;
        const rect = header.getBoundingClientRect();
        return Math.abs(rect.top - top);
    });
    await page.screenshot({ path: testInfo.outputPath('scrolled-note.png'), scale: 'css' });
    const controls = page.locator('.top-header .hamburger-button, .top-header [role=tab], #notes-panel .notes-edit-button');
    const clipped = await controls.evaluateAll(buttons => buttons.filter(button => {
        const bounds = button.getBoundingClientRect();
        // Compact tabs retain invisible labels for measuring when to switch back.
        const visible = Array.from(button.children).filter(child => getComputedStyle(child).visibility === 'visible');
        return !visible.length || visible.some(child => {
            const rect = child.getBoundingClientRect();
            return rect.left < bounds.left - 1 || rect.right > bounds.right + 1
                || rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1;
        });
    }).map(button => button.getAttribute('aria-label')));
    expect(clipped).toEqual([]);
    expect(gap, 'Note text should not appear between the tabs and the scrolled note header').toBeLessThanOrEqual(1);
});

test('large text restores a position near the bottom after fonts load', async ({ page }) => {
    await page.evaluate(() => {
        localStorage.setItem('dd:settings:font:family', 'opendyslexic');
        localStorage.setItem('dd:settings:font:size', '150');
    });
    await seedNotes(page, [{ title: 'Study', body: 'Notes from this week\n'.repeat(80) }]);
    const panel = page.locator('#notes-panel');
    await expect(panel.locator('.notes-content')).toBeVisible();
    const position = await panel.evaluate(async el => {
        await document.fonts.ready;
        el.scrollTop = el.scrollHeight - el.clientHeight - 100;
        return el.scrollTop;
    });
    await expect.poll(() => page.evaluate(() => Number(localStorage.getItem('dd:layout:notes:scrollY')))).toBe(position);
    await page.reload();
    await expect(panel.locator('.notes-content')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(panel).toHaveJSProperty('scrollTop', position);
});

test('a long title leaves room for editing on a small screen', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole('button', { name: 'Add note' }).click();
    const panel = page.locator('#notes-panel');
    await panel.getByRole('heading').fill('Reflections on the reading '.repeat(9));
    await panel.locator('.notes-content').fill('Meditation\n'.repeat(80));
    await panel.evaluate(el => { el.scrollTop = 700; });
    await page.screenshot({ path: testInfo.outputPath('long-title.png'), scale: 'css' });
    const header = panel.locator('.notes-header');
    expect(await header.evaluate(el => el.clientHeight)).toBeLessThan(230);
    expect(await panel.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(320);
});

test('editing a stale notebook cannot overwrite newer notes saved in another tab', async ({ page }) => {
    await page.getByRole('button', { name: 'Add note' }).click();
    const body = page.locator('#notes-panel .notes-content');
    await body.fill('Original');
    const other = await page.context().newPage();
    await other.route('**/*', route => route.request().url().startsWith(new URL(page.url()).origin + '/')
        ? route.continue() : route.abort());
    await other.goto(page.url());
    await other.locator('#notes-panel .notes-content').fill('Newer version');
    await body.fill('Unsaved draft');
    expect(await page.evaluate(() => localStorage.getItem('dd:note:' + JSON.parse(localStorage.getItem('dd:layout:notes:order')!)[0] + ':text'))).toBe('Newer version');
    await expect(page.locator('#notes-panel').getByRole('alert')).toBeVisible();
    await expect(body).toHaveText('Unsaved draft');
});

test('typing in one note writes only its own text key', async ({ page }) => {
    await seedNotes(page, [{ title: 'A', body: 'First' }, { title: 'B', body: 'Second' }]);
    await page.evaluate(() => {
        const setItem = Storage.prototype.setItem;
        const writes: string[] = [];
        Object.assign(window, { writes });
        Storage.prototype.setItem = function (key, value) {
            if (this === localStorage) writes.push(key);
            setItem.call(this, key, value);
        };
    });
    await page.locator('#notes-panel .notes-content').first().fill('Edited');
    const result = await page.evaluate(() => ({
        writes: (window as Window & typeof globalThis & { writes: string[] }).writes.filter(key => key !== 'dd:layout:notes:scrollY'),
        first: localStorage.getItem('dd:note:0:text'),
        second: localStorage.getItem('dd:note:1:text'),
        order: localStorage.getItem('dd:layout:notes:order'),
        old: localStorage.getItem('notebook'),
    }));
    expect(result).toEqual({
        writes: ['dd:note:0:text'], first: 'Edited', second: 'Second',
        order: '["0","1"]', old: null,
    });
});
