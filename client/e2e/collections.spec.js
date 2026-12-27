const { test, expect, desktop, mobile } = require('./app-fixture');

const cover = (background, foreground) => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <path fill="${background}" d="M0 0h400v400H0z"/>
        <circle cx="266" cy="143" r="79" fill="${foreground}"/>
        <path fill="#192d3c" d="M0 292l105-54 93 35 104-55 98 45v137H0z"/>
    </svg>`;
    return `data:image/svg+xml,${encodeURIComponent(artwork)}`;
};
const artist = { id: 'collection-artist', name: 'Тестовый исполнитель' };
const album = {
    id: 'fixture-album', name: 'Тихие воды', artist, year: 2026,
    imageUrl: cover('#285d6e', '#e3b985'), trackCount: 14
};
const playlist = {
    id: 'fixture-playlist', name: 'Вечерние огни и тихие улицы большого города',
    imageUrl: cover('#75455c', '#dac1d6'), trackCount: 20,
    browseParams: 'fixture+playlist/segment='
};
const albumTracks = Array.from({ length: album.trackCount }, (_, index) => ({
    id: `album-track-${index + 1}`, title: `Альбомный трек ${index + 1}`,
    artist: index === 0 ? { id: null, name: '' } : artist,
    imageUrl: index === 0 ? '' : album.imageUrl,
    duration: 183, playCount: 123000
}));
const playlistTracks = Array.from({ length: playlist.trackCount }, (_, index) => ({
    id: `playlist-track-${index + 1}`, title: `Трек плейлиста ${index + 1}`,
    artist, imageUrl: playlist.imageUrl, duration: 45, playCount: 123000
}));
const firstPageSize = 16;
const nextTrack = playlistTracks[firstPageSize];
const account = { name: 'Тестовый аккаунт', email: 'collections@example.test' };
const albumHeading = page => page.getByRole('heading', { name: album.name, exact: true });
const playlistHeading = page => page.getByRole('heading', { name: playlist.name, exact: true });
const stickyHeading = page => page.locator('[aria-label="Навигация по странице"]');
const backButton = page => page.getByRole('button', { name: 'Назад', exact: true });

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        switch (url.pathname) {
            case '/api/auth/status':
                return route.fulfill({ json: {
                    status: 'authenticated',
                    user: account,
                    musicConnection: 'connected',
                    musicRecommendationsAvailable: true
                } });
            case '/api/home':
                return route.fulfill({ json: {
                    sections: [{ title: 'Подборки', items: [{ type: 'album', data: album }, { type: 'playlist', data: playlist }] }],
                    continuation: null
                } });
            case `/api/albums/${album.id}`:
                return route.fulfill({ json: { info: album, tracks: albumTracks } });
            case `/api/playlists/${playlist.id}`:
                return route.fulfill({ json: {
                    info: playlist, tracks: playlistTracks.slice(0, firstPageSize), continuation: 'playlist-next'
                } });
            case `/api/playlists/${playlist.id}/continuation`:
                return route.fulfill({ json: {
                    tracks: [playlistTracks[0], ...playlistTracks.slice(firstPageSize)], continuation: null
                } });
            default:
                if (url.pathname.endsWith('/playback')) {
                    return route.fulfill({ json: { source: `${url.origin}/fixtures/silence.mpd`, rating: 'INDIFFERENT' } });
                }
                if (url.pathname.endsWith('/playback-tracking')) {
                    return route.fulfill({ json: { sessionId: null } });
                }
                return route.fulfill({ status: 404, json: {} });
        }
    });
});

async function openAlbum(page) {
    await page.goto('/');
    await page.getByRole('img', { name: album.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/album/${album.id}$`));
    await expect(albumHeading(page)).toBeVisible();
    await expect(page.getByRole('img', { name: albumTracks[0].title, exact: true })).toHaveAttribute('src', album.imageUrl);
}

async function openPlaylist(page) {
    await page.goto('/');
    const request = page.waitForRequest(item => new URL(item.url()).pathname === `/api/playlists/${playlist.id}`);
    await page.getByRole('link', { name: new RegExp(playlist.name) }).click();
    const url = new URL((await request).url());
    expect(url.searchParams.get('params')).toBe(playlist.browseParams);
    await expect(playlistHeading(page)).toBeVisible();
    await expect(page.getByRole('img', { name: playlistTracks[0].title, exact: true })).toBeVisible();
}

const scrollCollection = (heading, top) => heading.evaluate((element, top) => {
    let container = element.parentElement;
    while (container && getComputedStyle(container).overflowY !== 'auto') container = container.parentElement;
    if (!container) throw new Error('Collection scroll container not found');
    container.scrollTop = top === 'end' ? container.scrollHeight : top;
}, top);

test('desktop album preserves cover, metadata, fallback fields and play counts', async ({ page }) => {
    await page.setViewportSize(desktop);
    await openAlbum(page);
    await expect(stickyHeading(page)).toBeHidden();
    await expect(backButton(page)).toHaveCount(0);
    await expect(page.getByRole('link', { name: albumTracks[0].title, exact: true })).toHaveAttribute('href', `/album/${album.id}`);
    await expect(page.getByRole('link', { name: artist.name, exact: true })).toHaveCount(albumTracks.length + 1);
    await expect(page.getByTitle(/прослушиваний/).first()).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('desktop-album.png');
});

test('mobile album keeps its sticky title and back navigation', async ({ page }) => {
    await page.setViewportSize(mobile);
    await openAlbum(page);
    await expect(backButton(page)).toBeInViewport();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-album.png');

    await scrollCollection(albumHeading(page), 380);
    await expect(stickyHeading(page)).toHaveCSS('opacity', '1');
    await expect(stickyHeading(page)).toHaveText(album.name);
    await expect(backButton(page)).toBeInViewport();
    await expect(page).toHaveScreenshot('mobile-album-scrolled.png');

    await backButton(page).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Подборки' })).toBeVisible();
});

test('desktop playlist keeps the browse parameters and appends the next tracks without duplicates', async ({ page }) => {
    await page.setViewportSize(desktop);
    await openPlaylist(page);
    await expect(stickyHeading(page)).toBeHidden();
    await expect(page.getByTitle(/прослушиваний/)).toHaveCount(0);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('desktop-playlist.png');

    const continuation = page.waitForRequest(request =>
        new URL(request.url()).pathname === `/api/playlists/${playlist.id}/continuation`
    );
    await scrollCollection(playlistHeading(page), 'end');
    expect(new URL((await continuation).url()).searchParams.get('continuation')).toBe('playlist-next');
    await expect(page.getByRole('img', { name: nextTrack.title, exact: true })).toBeAttached();
    await expect(page.getByRole('img', { name: playlistTracks[0].title, exact: true })).toHaveCount(1);
});

test('mobile playlist keeps loaded tracks on resize and can play a track from the next page', async ({ page }) => {
    await page.setViewportSize(mobile);
    await openPlaylist(page);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-playlist.png');

    await scrollCollection(playlistHeading(page), 430);
    await expect(stickyHeading(page)).toHaveCSS('opacity', '1');
    await expect(stickyHeading(page)).toHaveText(playlist.name);
    await expect(backButton(page)).toBeInViewport();
    await expect(page).toHaveScreenshot('mobile-playlist-scrolled.png');

    await scrollCollection(playlistHeading(page), 'end');
    const lastTrack = page.getByRole('img', { name: playlistTracks[playlistTracks.length - 1].title, exact: true });
    await expect(lastTrack).toBeAttached();
    const original = await lastTrack.elementHandle();

    await page.setViewportSize(desktop);
    await expect(stickyHeading(page)).toBeHidden();
    await expect(backButton(page)).toHaveCount(0);
    expect(await lastTrack.evaluate((element, original) => element === original, original)).toBe(true);

    await page.setViewportSize(mobile);
    await expect(stickyHeading(page)).toHaveCSS('opacity', '1');
    await expect(backButton(page)).toBeInViewport();
    await page.getByText(nextTrack.title, { exact: true }).click();
    await expect(page.locator('[data-player-state]')).toHaveAttribute('data-player-state', 'open');
    await expect(page.locator('[data-player-panel]').getByText(nextTrack.title, { exact: true })).toBeVisible();
    await expect(page.locator('footer audio').nth(1)).toHaveJSProperty('paused', false);
    const savedQueue = await page.evaluate(() => JSON.parse(localStorage.getItem('unison.player.state')));
    expect(savedQueue.tracks.map(track => track.id)).toEqual(playlistTracks.map(track => track.id));
});
