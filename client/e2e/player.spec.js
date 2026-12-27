const { test, expect, desktop, mobile } = require('./app-fixture');
const { seedPlayback } = require('./playback-fixture');
const mobilePlayerChunk = /\/static\/js\/mobile-player\..+\.chunk\.js$/;
const tracks = ['Север', 'Закат', 'Прилив'].map((title, index) => {
    const color = ['#417995', '#9c5030', '#4a806f'][index];
    const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <path fill="${color}" d="M0 0h400v400H0z"/>
        <circle cx="280" cy="127" r="61" fill="#f3cf92"/>
        <path fill="#182933" d="M0 305l116-133 104 110 51-37 129 103v52H0z"/>
    </svg>`;
    return {
        id: `test-track-${index}`, title, duration: 45,
        artist: { id: 'test-artist', name: 'Тестовый исполнитель' },
        imageUrl: `data:image/svg+xml,${encodeURIComponent(cover)}`
    };
});

test.beforeEach(async ({ page }) => {
    await seedPlayback(page, { tracks, trackIndex: 0 }, {
        trackId: tracks[0].id, position: 12, duration: 45
    });
});

const mini = page => page.locator('[data-player-layer="mini"]');
const panel = page => page.locator('[data-player-panel]');
const sheet = page => page.locator('[data-player-state]');
const mainAudio = page => page.locator('footer audio').nth(1);

const openPlayer = async page => {
    await mini(page).getByText(tracks[0].title).click();
    await expect(sheet(page)).toHaveAttribute('data-player-state', 'open');
};

test('desktop player and queue link', async ({ page }) => {
    await page.setViewportSize(desktop);
    await page.goto('/');
    await expect(panel(page).getByText('0:12')).toBeVisible();
    await expect(page.locator('footer')).toHaveScreenshot('desktop-player.png');
    const queueChunk = page.waitForRequest(/\/static\/js\/queue-page\..+\.chunk\.js$/);
    await panel(page).getByRole('button', { name: 'Очередь' }).click();
    await queueChunk;
    await expect(page).toHaveURL(/\/queue$/);
    await expect(page.locator('[data-player-queue-list]').getByText(tracks[1].title)).toBeVisible();
});

test('mobile mini player, full player and queue', async ({ page }) => {
    await page.setViewportSize(mobile);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(sheet(page)).toHaveAttribute('data-player-state', 'closed');
    await expect(mainAudio(page)).toHaveJSProperty('duration', 45);
    await expect(page).toHaveScreenshot('mobile-mini.png');

    await openPlayer(page);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-expanded.png');

    const queueToggle = page.getByRole('button', { name: 'Открыть очередь' });
    await queueToggle.click();
    await expect(queueToggle).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => sheet(page).evaluate(node => node.style.getPropertyValue('--queue-progress'))).toBe('1');
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-queue.png');

    await queueToggle.click();
    await expect(sheet(page)).toHaveAttribute('data-queue-stage', 'full');
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-full-queue.png');
});

test('playback continues while the other viewport loads its player', async ({ page }) => {
    let releaseMobilePlayer;
    const pending = new Promise(resolve => { releaseMobilePlayer = resolve; });
    await page.route(mobilePlayerChunk, async route => {
        await pending;
        await route.continue();
    });
    await page.setViewportSize(desktop);
    await page.goto('/');
    const audio = mainAudio(page);
    await expect(audio).toHaveJSProperty('duration', 45);
    const originalAudio = await audio.elementHandle();
    await panel(page).getByRole('button', { name: 'Воспроизвести' }).click();
    await expect.poll(() => audio.evaluate(element => element.currentTime)).toBeGreaterThan(12);

    const loading = page.waitForRequest(mobilePlayerChunk);
    const beforeResize = await audio.evaluate(element => element.currentTime);
    try {
        await page.setViewportSize(mobile);
        await loading;
        await expect(sheet(page)).toHaveCount(0);
        await expect(audio).toHaveJSProperty('paused', false);
        await expect.poll(() => audio.evaluate(element => element.currentTime)).toBeGreaterThan(beforeResize + 0.25);
        expect(await audio.evaluate((element, original) => element === original, originalAudio)).toBe(true);
    } finally {
        releaseMobilePlayer();
    }
    await expect(sheet(page)).toHaveAttribute('data-player-state', 'closed');
    await openPlayer(page);
    await expect(panel(page).getByRole('button', { name: 'Пауза' })).toBeVisible();
    await expect(audio).toHaveJSProperty('paused', false);
    const position = await audio.evaluate(element => element.currentTime);

    await page.setViewportSize(desktop);
    await expect(panel(page).getByRole('button', { name: 'Очередь', exact: true })).toBeVisible();
    await expect.poll(() => audio.evaluate(element => element.currentTime)).toBeGreaterThan(position);
    expect(await audio.evaluate((element, original) => element === original, originalAudio)).toBe(true);
    await panel(page).getByRole('button', { name: 'Пауза' }).click();
    await expect(audio).toHaveJSProperty('paused', true);
});

test('changing viewport during a crossfade keeps the next track playing', async ({ page }) => {
    await page.setViewportSize(desktop);
    await page.goto('/');
    const active = mainAudio(page);
    const standby = page.locator('footer audio').nth(2);
    await expect(active).toHaveJSProperty('duration', 45);
    await expect(standby).toHaveJSProperty('duration', 45);
    await panel(page).getByRole('button', { name: 'Воспроизвести' }).click();
    await expect(active).toHaveJSProperty('paused', false);
    await active.evaluate(element => { element.currentTime = 42.1; });

    await expect(standby).toHaveJSProperty('paused', false);
    await expect(panel(page).getByText(tracks[1].title)).toBeVisible();
    await page.setViewportSize(mobile);
    await expect(mini(page).getByText(tracks[1].title)).toBeVisible();
    await expect.poll(() => standby.evaluate(element => element.currentTime)).toBeGreaterThan(3);
    await expect(standby).toHaveJSProperty('paused', false);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('unison.player.state')).trackIndex)).toBe(1);
});
