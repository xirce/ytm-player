const { gzipSync } = require('node:zlib');
const { test, expect, desktop, mobile } = require('./app-fixture');
const { seedPlayback } = require('./playback-fixture');

const track = {
    id: 'startup-track',
    title: 'Тестовый трек',
    artist: { id: 'startup-artist', name: 'Тестовый исполнитель' },
    imageUrl: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1 1%22%3E%3Cpath fill=%22%23394f62%22 d=%22M0 0h1v1H0z%22/%3E%3C/svg%3E',
    duration: 45
};

async function prepareHome(page, viewport) {
    await page.setViewportSize(viewport);
    await seedPlayback(page, { tracks: [track], trackIndex: 0 }, {
        trackId: track.id, position: 12, duration: 45
    });
    await page.route('**/api/home', route => route.fulfill({
        json: {
            sections: [{ title: 'Послушать ещё раз', items: [{ type: 'track', data: track }] }],
            continuation: null
        }
    }));
}

for (const [layout, viewport] of Object.entries({ mobile, desktop })) {
    test(`${layout} home starts with its required scripts`, async ({ page }, testInfo) => {
        const scripts = [];
        page.on('response', response => {
            const path = new URL(response.url()).pathname;
            if (response.request().resourceType() === 'script' && path.startsWith('/static/js/')) {
                scripts.push(response.body().then(body => ({
                    file: path.split('/').pop(),
                    bytes: body.length,
                    gzipBytes: gzipSync(body).length
                })));
            }
        });

        await prepareHome(page, viewport);
        await page.goto('/');
        await expect(page.getByRole('heading', { name: 'Послушать ещё раз' })).toBeVisible();
        await expect(page.locator('footer audio').nth(1)).toHaveJSProperty('duration', 45);
        const player = page.locator(layout === 'mobile' ? '[data-player-layer="mini"]' : '[data-player-panel]');
        await expect(player.getByText(track.title, { exact: true })).toBeVisible();
        await page.waitForLoadState('networkidle');
        const entries = await Promise.all(scripts);
        const files = entries.map(script => script.file);
        expect(files.some(file => file.startsWith(`${layout}-player.`))).toBe(true);
        expect(files.some(file => file.startsWith(layout === 'mobile' ? 'desktop-player.' : 'mobile-player.'))).toBe(false);
        expect(files.some(file => file.startsWith('desktop-header.'))).toBe(layout === 'desktop');
        expect(files.every(file => !file.startsWith('mobile-search-controls.') && !file.startsWith('queue-page.'))).toBe(true);
        const measurement = {
            layout,
            viewport,
            requests: entries.length,
            bytes: entries.reduce((sum, script) => sum + script.bytes, 0),
            gzipBytes: entries.reduce((sum, script) => sum + script.gzipBytes, 0),
            scripts: entries
        };
        await testInfo.attach('startup-javascript', {
            body: JSON.stringify(measurement, null, 2),
            contentType: 'application/json'
        });
        if (process.env.REPORT_STARTUP === '1') console.log(JSON.stringify(measurement));

        if (layout === 'mobile') {
            const searchChunk = page.waitForRequest(/\/static\/js\/mobile-search-controls\..+\.chunk\.js$/);
            await page.getByRole('navigation', { name: 'Основная навигация' }).getByRole('link', { name: 'Поиск' }).click();
            await searchChunk;
            await expect(page.getByRole('combobox')).toBeVisible();
        }
    });
}

test('playback restores mute and opens the mobile player after a delayed load', async ({ page }) => {
    let releaseMobilePlayer;
    const pending = new Promise(resolve => { releaseMobilePlayer = resolve; });
    await page.route(/\/static\/js\/mobile-player\..+\.chunk\.js$/, async route => {
        await pending;
        await route.continue();
    });
    await page.addInitScript(() => {
        localStorage.setItem('unison.player.volume', JSON.stringify({ volume: 0.4, muted: true }));
    });
    await prepareHome(page, mobile);
    try {
        await page.goto('/', { waitUntil: 'commit' });
        const audio = page.locator('footer audio').nth(1);
        await expect(audio).toHaveJSProperty('duration', 45);
        await page.getByRole('main').getByText(track.title, { exact: true }).click({ timeout: 5000 });
        await expect(page.locator('[data-player-state]')).toHaveCount(0);
        await expect(audio).toHaveJSProperty('paused', false);
        await expect(audio).toHaveJSProperty('muted', true);
        await expect(audio).toHaveJSProperty('volume', 0.4);
    } finally {
        releaseMobilePlayer();
    }

    await expect(page.locator('[data-player-state]')).toHaveAttribute('data-player-state', 'open');
});
