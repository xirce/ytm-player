const { test: base, expect } = require('@playwright/test');
const { once } = require('node:events');
const path = require('node:path');
const express = require('express');

const test = base.extend({
    serverURL: [async ({}, use) => {
        const app = express();
        app.use(express.static(path.join(__dirname, '../build')));
        app.use('/fixtures', express.static(path.join(__dirname, 'fixtures')));
        const server = app.listen(0, '127.0.0.1');
        await once(server, 'listening');
        try {
            await use(`http://127.0.0.1:${server.address().port}`);
        } finally {
            server.close();
            await once(server, 'close');
        }
    }, { scope: 'worker' }],
    baseURL: async ({ serverURL }, use) => use(serverURL)
});

const desktop = { width: 1280, height: 800 };
const mobile = { width: 390, height: 844 };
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
    await page.addInitScript(tracks => {
        localStorage.setItem('unison.player.state', JSON.stringify({
            tracks, trackIndex: 0, repeat: false, autoplay: false, autoplaySource: null
        }));
        localStorage.setItem('unison.player.progress', JSON.stringify({
            trackId: tracks[0].id, position: 12, duration: 45
        }));
    }, tracks);

    await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/api/auth/status') {
            return route.fulfill({ json: {
                status: 'authenticated',
                user: { name: 'Тестовый аккаунт', email: 'player@example.test' },
                musicRecommendationsAvailable: true
            } });
        }
        if (url.pathname === '/api/home') {
            return route.fulfill({ json: { sections: [], continuation: null } });
        }
        if (url.pathname.endsWith('/playback')) {
            return route.fulfill({ json: {
                source: `${url.origin}/fixtures/silence.mpd`, rating: 'INDIFFERENT'
            } });
        }
        if (url.pathname.endsWith('/playback-tracking')) {
            return route.fulfill({ json: { sessionId: null } });
        }
        return route.fulfill({ status: 404, json: {} });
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
    await panel(page).getByRole('button', { name: 'Очередь' }).click();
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

test('playback and progress survive both viewport changes', async ({ page }) => {
    await page.setViewportSize(desktop);
    await page.goto('/');
    const audio = mainAudio(page);
    await expect(audio).toHaveJSProperty('duration', 45);
    const originalAudio = await audio.elementHandle();
    await panel(page).getByRole('button', { name: 'Воспроизвести' }).click();
    await expect.poll(() => audio.evaluate(element => element.currentTime)).toBeGreaterThan(12);

    await page.setViewportSize(mobile);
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
