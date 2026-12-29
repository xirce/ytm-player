const { test, expect, desktop, mobile } = require('./app-fixture');

const cover = (background, foreground) => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <path fill="${background}" d="M0 0h400v400H0z"/>
        <circle cx="264" cy="142" r="77" fill="${foreground}"/>
        <path fill="#192d3c" d="M0 292l105-54 93 35 104-55 98 45v137H0z"/>
    </svg>`;
    return `data:image/svg+xml,${encodeURIComponent(artwork)}`;
};
const artist = { id: 'search-artist', name: 'Северный свет', imageUrl: cover('#39766b', '#e3b985') };
const album = {
    id: 'search-album', name: 'Тихие волны', artist, year: 2026,
    imageUrl: cover('#494869', '#dabbcd'), trackCount: 6
};
const playlist = {
    id: 'search-playlist', name: 'Вечерние огни', trackCount: 14,
    imageUrl: cover('#7b4d44', '#e8b786')
};
const tracks = ['Сигнал', 'Отражение'].map((title, index) => ({
    id: `search-track-${index}`, title, artist, duration: 183 + index,
    album: { id: album.id, name: album.name }, imageUrl: album.imageUrl
}));
const results = { artists: [artist], tracks, playlists: [playlist], albums: [album] };
const resultTitles = ['Артисты', 'Треки', 'Плейлисты', 'Альбомы'];
const account = { name: 'Тестовый аккаунт', email: 'search@example.test' };
const query = 'aurora';

const searchBox = page => page.getByRole('combobox');
const resultHeadings = page => page.getByRole('heading', { level: 2 });
const filter = (page, name) => page.getByRole('link', { name, exact: true });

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
                return route.fulfill({ json: { sections: [], continuation: null } });
            case '/api/search/suggestions':
                return route.fulfill({ json: url.searchParams.get('q') === 'aur' ? [query, 'aurora live'] : [] });
            case '/api/search':
                return route.fulfill({ json: results });
            case '/api/search/artists':
            case '/api/search/tracks':
            case '/api/search/playlists':
            case '/api/search/albums':
                return route.fulfill({ json: results[url.pathname.split('/').pop()] });
            default:
                return route.fulfill({ status: 404, json: {} });
        }
    });
});

async function submitSearch(page, text) {
    await searchBox(page).fill(text);
    await searchBox(page).press('Enter');
}

test('desktop grouped and filtered results keep their respective spacing and links', async ({ page }) => {
    await page.setViewportSize(desktop);
    await page.goto('/');
    await submitSearch(page, query);
    await expect(page).toHaveURL(/\/search\?q=aurora$/);
    await expect(resultHeadings(page)).toHaveText(resultTitles);
    await expect(page.getByRole('link', { name: /Тихие волны/ })).toHaveAttribute('href', '/album/search-album');
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('desktop-all-results.png');
    await page.setViewportSize({ width: 1000, height: desktop.height });
    await expect(page).toHaveScreenshot('desktop-compact-results.png');
    await page.setViewportSize(desktop);

    await filter(page, 'Треки').click();
    await expect(page).toHaveURL(/\/search\/tracks\?q=aurora$/);
    await expect(resultHeadings(page)).toHaveText(['Треки']);
    await expect(filter(page, 'Треки')).toHaveAttribute('aria-current', 'page');
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('desktop-tracks.png');

    for (const [type, label] of [['albums', 'Альбомы'], ['artists', 'Артисты'], ['playlists', 'Плейлисты']]) {
        await filter(page, label).click();
        await expect(page).toHaveURL(new RegExp(`/search/${type}\\?q=aurora$`));
        await expect(resultHeadings(page)).toHaveText([label]);
        await expect(filter(page, label)).toHaveAttribute('aria-current', 'page');
    }

    await filter(page, 'Показать всё').click();
    await expect(resultHeadings(page)).toHaveText(resultTitles);
    await page.goBack();
    await expect(resultHeadings(page)).toHaveText(['Плейлисты']);
});

test('mobile search suggestions and filters keep the selected result when resizing', async ({ page }) => {
    await page.setViewportSize(mobile);
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
    await navigation.getByRole('link', { name: 'Поиск' }).click();
    await searchBox(page).fill('aur');
    const option = page.getByRole('option', { name: query, exact: true });
    await expect(option).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-suggestions.png');
    await option.click();
    await expect(page).toHaveURL(/\/search\?q=aurora$/);
    await expect(resultHeadings(page)).toHaveText(resultTitles);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-all-results.png');

    const playlistsFilter = filter(page, 'Плейлисты');
    await playlistsFilter.click();
    await expect(page).toHaveURL(/\/search\/playlists\?q=aurora$/);
    await expect(playlistsFilter).toHaveAttribute('aria-current', 'page');
    await expect(resultHeadings(page)).toHaveText(['Плейлисты']);
    await expect(page.getByRole('link', { name: /Вечерние огни/ })).toHaveAttribute('href', '/playlist/search-playlist');
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-playlists.png');

    await page.setViewportSize(desktop);
    await expect(searchBox(page)).toHaveCount(1);
    await expect(searchBox(page)).toHaveValue(query);
    await expect(resultHeadings(page)).toHaveText(['Плейлисты']);
    await page.setViewportSize(mobile);
    await expect(searchBox(page)).toHaveCount(1);
    await expect(searchBox(page)).toHaveValue(query);
    await expect(page).toHaveURL(/\/search\/playlists\?q=aurora$/);
    await expect(playlistsFilter).toHaveAttribute('aria-current', 'page');
});

test('search preserves its loading, error and empty states', async ({ page }) => {
    await page.setViewportSize(desktop);
    let respondWithError;
    await page.route(/\/api\/search\?q=unavailable$/, route => {
        respondWithError = () => route.fulfill({ status: 500, json: {} });
    });
    await page.route(/\/api\/search\?q=empty$/, route => route.fulfill({
        json: { artists: [], albums: [], playlists: [], tracks: [] }
    }));
    await page.goto('/');
    await submitSearch(page, 'unavailable');
    await expect(page.getByRole('heading', { name: 'Загружаю...' })).toBeVisible();
    await expect.poll(() => Boolean(respondWithError)).toBe(true);
    await respondWithError();
    await expect(page.getByRole('heading', { name: 'Что-то пошло не так' })).toBeVisible();

    await submitSearch(page, 'empty');
    await expect(page).toHaveURL(/\/search\?q=empty$/);
    await expect(page.getByRole('heading', { name: 'Загружаю...' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Что-то пошло не так' })).toHaveCount(0);
    await expect(resultHeadings(page)).toHaveCount(0);
    await expect(filter(page, 'Показать всё')).toBeVisible();

    await submitSearch(page, query);
    await expect(resultHeadings(page)).toHaveText(resultTitles);
    await searchBox(page).fill('');
    await expect(page).toHaveURL(/\/search$/);
    await expect(resultHeadings(page)).toHaveCount(0);
});
