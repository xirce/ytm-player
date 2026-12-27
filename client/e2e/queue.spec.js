const { test, expect, desktop, mobile } = require('./app-fixture');
const { seedPlayback } = require('./playback-fixture');

const tracks = ['Север', 'Закат', 'Прилив', 'Туман', 'Рассвет', 'Остров', 'Берег', 'Маяк', 'Волна', 'Облака']
    .map((title, index) => {
        const colors = ['#417995', '#9c5030', '#4a806f'];
        const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
            <path fill="${colors[index % colors.length]}" d="M0 0h400v400H0z"/>
            <circle cx="280" cy="127" r="61" fill="#f3cf92"/>
            <path fill="#182933" d="M0 305l116-133 104 110 51-37 129 103v52H0z"/>
        </svg>`;
        return {
            id: `queue-track-${index}`, title, duration: 45,
            artist: { id: 'queue-artist', name: 'Тестовый исполнитель' },
            imageUrl: `data:image/svg+xml,${encodeURIComponent(cover)}`
        };
    });

const current = tracks[2];
const panel = page => page.locator('[data-player-panel]');
const queueList = parent => parent.locator('[data-player-queue-list]');
const currentRow = list => list.locator('[data-current-track="true"]');

async function dragAbove(page, source, target) {
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    if (!from || !to) throw new Error('Queue rows must be visible to drag');
    const x = from.x + from.width / 2;
    await page.mouse.move(x, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, to.y + 2, { steps: 12 });
    await page.mouse.up();
    await page.mouse.move(0, 0);
}

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedPlayback(page, {
        tracks, trackIndex: 2, autoplay: true,
        autoplaySource: { id: tracks[0].id, title: tracks[0].title }
    }, { trackId: current.id, position: 12, duration: 45 });
    await page.goto('/');
});

test('desktop queue page, autoplay, reordering and removal', async ({ page }) => {
    await page.setViewportSize(desktop);
    await panel(page).getByRole('button', { name: 'Очередь' }).click();
    await expect(page).toHaveURL(/\/queue$/);
    const list = queueList(page);
    const autoplay = page.getByRole('checkbox', { name: 'Автовоспроизведение' });
    await expect(autoplay).toBeChecked();
    await expect(currentRow(list).getByText(current.title, { exact: true })).toBeVisible();
    await expect(panel(page).getByText('0:12')).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('desktop-queue.png');

    await autoplay.uncheck();
    await expect(autoplay).not.toBeChecked();
    await expect(page.getByText('Радио построено на основе трека', { exact: false })).toHaveCount(0);

    const rowTitle = track => list.getByText(track.title, { exact: true });
    await dragAbove(page, rowTitle(tracks[3]), rowTitle(tracks[0]));
    await expect(list.getByRole('img').first()).toHaveAttribute('alt', tracks[3].title);
    await expect(currentRow(list).getByText(current.title, { exact: true })).toBeVisible();

    await list.getByRole('button').nth(4).click();
    await page.getByRole('menuitem', { name: 'Удалить из очереди' }).click();
    await expect(rowTitle(tracks[4])).toHaveCount(0);
    await expect(currentRow(list).getByText(current.title, { exact: true })).toBeVisible();
});

test('mobile queue aligns the current track and keeps drag and playback actions', async ({ page }) => {
    await page.setViewportSize(mobile);
    const sheet = page.locator('[data-player-state]');
    await page.locator('[data-player-layer="mini"]').getByText(current.title).click();
    await expect(sheet).toHaveAttribute('data-player-state', 'open');
    const region = page.getByRole('region', { name: 'Очередь воспроизведения' });
    const list = queueList(region);
    const toggle = region.getByRole('button', { name: 'Открыть очередь' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(list).toHaveCSS('scrollbar-width', 'none');
    await expect.poll(() => currentRow(list).evaluate(row => {
        const container = row.closest('[data-player-queue-list]');
        return Math.abs(row.getBoundingClientRect().top - container.getBoundingClientRect().top);
    })).toBeLessThan(2);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-queue-current.png');

    await toggle.click();
    await expect(sheet).toHaveAttribute('data-queue-stage', 'full');
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-queue-full.png');

    const handles = list.getByLabel('Перетащить трек');
    await dragAbove(page, handles.nth(4), handles.nth(3));
    await expect(list.getByRole('img').nth(3)).toHaveAttribute('alt', tracks[4].title);
    await expect(currentRow(list).getByText(current.title, { exact: true })).toBeVisible();

    await list.getByText(tracks[4].title, { exact: true }).click();
    await expect(currentRow(list).getByText(tracks[4].title, { exact: true })).toBeVisible();
    await expect(page.locator('footer audio').nth(1)).toHaveJSProperty('paused', false);
});
