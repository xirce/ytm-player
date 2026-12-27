const { test, expect, desktop, mobile } = require('./app-fixture');

const svg = artwork => `data:image/svg+xml,${encodeURIComponent(artwork)}`;
const portrait = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 440">
    <path fill="#243949" d="M0 0h1280v440H0z"/>
    <circle cx="640" cy="158" r="115" fill="#dca581"/>
    <path fill="#2f6566" d="M0 334l252-170 202 108 181-69 228 104 233-151 184 97v187H0z"/>
    <path fill="#172c40" d="M0 380l225-93 244 69 175-40 226 55 410-71v140H0z"/>
</svg>`);
const cover = (background, foreground) => svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <path fill="${background}" d="M0 0h400v400H0z"/>
    <circle cx="265" cy="155" r="90" fill="${foreground}"/>
    <path fill="#1e3344" d="M0 300l105-54 93 35 104-55 98 45v129H0z"/>
</svg>`);
const artist = { id: 'artist-fixture', name: 'Северный свет', imageUrl: portrait };
const albums = [
    { id: 'artist-album-north', name: 'Северный берег', imageUrl: cover('#39766b', '#e3b985'), year: 2026 },
    { id: 'artist-album-rain', name: 'После дождя', imageUrl: cover('#445579', '#dabbcd'), year: 2024 },
    { id: 'artist-album-tide', name: 'Линия прилива', imageUrl: cover('#7b4d44', '#e8b786'), year: 2023 }
];
const singles = [
    { id: 'artist-single-one', name: 'Туман', imageUrl: cover('#4e5765', '#e1c4a0'), year: 2025 },
    { id: 'artist-single-two', name: 'Последний свет', imageUrl: cover('#514775', '#b9c9d4'), year: 2022 }
];
const tracks = Array.from({ length: 20 }, (_, index) => {
    const album = albums[index % albums.length];
    return {
        id: `artist-track-${index + 1}`, title: `Трек артиста ${index + 1}`, imageUrl: album.imageUrl,
        artist, album: { id: album.id, name: album.name }, duration: 45, playCount: 123000
    };
});
const firstPageSize = 16;
const firstPage = { tracks: tracks.slice(0, firstPageSize), continuation: 'artist-next' };
const fallbackTrack = { ...tracks[0], id: 'artist-fallback', title: 'Волны' };
const account = { name: 'Тестовый аккаунт', email: 'artist@example.test' };
const artistPath = `/artist/${artist.id}`;
const artistApi = `/api/artists/${artist.id}`;
const artistHeading = page => page.getByRole('heading', { name: artist.name, exact: true });
const stickyHeading = page => page.locator('[aria-label="Навигация по странице"]');
const backButton = page => page.getByRole('button', { name: 'Назад', exact: true });
const trackCover = (page, track) => page.getByRole('img', { name: track.title, exact: true });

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
                    sections: [{ title: 'Артисты недели', items: [{ type: 'artist', data: artist }] }],
                    continuation: null
                } });
            case artistApi:
                return route.fulfill({ json: { info: artist, topSongs: [fallbackTrack], tracks: [], albums, singles } });
            case `${artistApi}/tracks`:
                return route.fulfill({ json: firstPage });
            case `${artistApi}/tracks/continuation`:
                return route.fulfill({ json: { tracks: [tracks[0], ...tracks.slice(firstPageSize)], continuation: null } });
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

async function openArtist(page) {
    await page.goto('/');
    await page.getByRole('img', { name: artist.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${artistPath}$`));
    await expect(artistHeading(page)).toBeVisible();
}

async function openAllTracks(page) {
    await openArtist(page);
    await page.getByRole('link', { name: 'Показать всё', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${artistPath}/tracks$`));
    await expect(page.getByRole('heading', { name: 'Все треки', exact: true })).toBeVisible();
    await expect(trackCover(page, tracks[0])).toBeAttached();
}

const scrollArtist = (page, top) => artistHeading(page).evaluate((element, top) => {
    let container = element.parentElement;
    while (container && getComputedStyle(container).overflowY !== 'auto') container = container.parentElement;
    if (!container) throw new Error('Artist scroll container not found');
    container.scrollTop = top === 'end' ? container.scrollHeight : top;
}, top);

test('desktop artist shows preview tracks, albums and singles with the existing header at both widths', async ({ page }) => {
    await page.setViewportSize(desktop);
    let respondWithTracks;
    await page.route(`**${artistApi}/tracks`, route => {
        respondWithTracks = () => route.fulfill({ json: firstPage });
    });
    await openArtist(page);
    await expect(trackCover(page, fallbackTrack)).toBeAttached();
    await expect.poll(() => Boolean(respondWithTracks)).toBe(true);
    await respondWithTracks();
    await expect(trackCover(page, tracks[4])).toBeAttached();
    await expect(trackCover(page, tracks[5])).toHaveCount(0);
    await expect(trackCover(page, fallbackTrack)).toHaveCount(0);
    await expect(page.getByTitle(/прослушиваний/).first()).toBeVisible();
    await expect(stickyHeading(page)).toBeHidden();
    await expect(backButton(page)).toHaveCount(0);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('desktop-artist.png');
    await page.setViewportSize({ width: 1000, height: desktop.height });
    await expect(page).toHaveScreenshot('desktop-artist-compact.png');
    await page.setViewportSize(desktop);

    await expect(page.getByRole('link', { name: /Северный берег/ })).toHaveAttribute('href', '/album/artist-album-north');
    await expect(page.getByRole('link', { name: /Последний свет/ })).toHaveAttribute('href', '/album/artist-single-two');
    await scrollArtist(page, 750);
    await expect(page).toHaveScreenshot('desktop-discography.png');
});

test('mobile artist keeps the sticky title, discography and back navigation from all tracks', async ({ page }) => {
    await page.setViewportSize(mobile);
    await openArtist(page);
    await expect(trackCover(page, tracks[4])).toBeAttached();
    await expect(backButton(page)).toBeInViewport();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-artist.png');

    await scrollArtist(page, 520);
    await expect(stickyHeading(page)).toHaveCSS('opacity', '1');
    await expect(stickyHeading(page)).toHaveText(artist.name);
    await expect(backButton(page)).toBeInViewport();
    await expect(page).toHaveScreenshot('mobile-discography.png');

    await page.getByRole('link', { name: 'Показать всё', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Все треки', exact: true })).toBeVisible();
    await backButton(page).click();
    await expect(page).toHaveURL(new RegExp(`${artistPath}$`));
    await expect(page.getByRole('heading', { name: 'Альбомы', exact: true })).toBeAttached();
});

test('desktop all tracks appends the next page without duplicates', async ({ page }) => {
    await page.setViewportSize(desktop);
    await openAllTracks(page);
    await expect(stickyHeading(page)).toBeHidden();
    await expect(page.getByTitle(/прослушиваний/).first()).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('desktop-artist-tracks.png');

    const continuation = page.waitForRequest(request =>
        new URL(request.url()).pathname === `${artistApi}/tracks/continuation`
    );
    await scrollArtist(page, 'end');
    expect(new URL((await continuation).url()).searchParams.get('continuation')).toBe('artist-next');
    await expect(trackCover(page, tracks[firstPageSize])).toBeAttached();
    await expect(trackCover(page, tracks[0])).toHaveCount(1);
});

test('mobile all tracks keeps loaded rows when resizing and plays tracks from the next page', async ({ page }) => {
    await page.setViewportSize(mobile);
    await openAllTracks(page);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-artist-tracks.png');

    await scrollArtist(page, 380);
    await expect(stickyHeading(page)).toHaveCSS('opacity', '1');
    await expect(backButton(page)).toBeInViewport();
    await expect(page).toHaveScreenshot('mobile-artist-tracks-scrolled.png');

    await scrollArtist(page, 'end');
    const lastTrack = trackCover(page, tracks[tracks.length - 1]);
    await expect(lastTrack).toBeAttached();
    const original = await lastTrack.elementHandle();
    await page.setViewportSize(desktop);
    await expect(stickyHeading(page)).toBeHidden();
    await expect(backButton(page)).toHaveCount(0);
    expect(await lastTrack.evaluate((element, original) => element === original, original)).toBe(true);

    await page.setViewportSize(mobile);
    await expect(stickyHeading(page)).toHaveCSS('opacity', '1');
    await page.getByText(tracks[firstPageSize].title, { exact: true }).click();
    await expect(page.locator('[data-player-state]')).toHaveAttribute('data-player-state', 'open');
    await expect(page.locator('[data-player-panel]').getByText(tracks[firstPageSize].title, { exact: true })).toBeVisible();
    await expect(page.locator('footer audio').nth(1)).toHaveJSProperty('paused', false);
    const savedQueue = await page.evaluate(() => JSON.parse(localStorage.getItem('unison.player.state')));
    expect(savedQueue.tracks.map(track => track.id)).toEqual(tracks.map(track => track.id));
});
