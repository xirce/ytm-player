const { test, expect, desktop, mobile } = require('./app-fixture');

const artist = { id: 'layout-artist', name: 'Тестовый исполнитель' };
const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <path fill="#24394d" d="M0 0h400v400H0z"/>
    <circle cx="200" cy="200" r="115" fill="#d99569"/>
    <path fill="#305b68" d="M0 290l105-54 93 35 104-55 98 45v139H0z"/>
</svg>`;
const album = {
    id: 'layout-album',
    name: 'Тихий берег',
    artist,
    year: 2026,
    imageUrl: `data:image/svg+xml,${encodeURIComponent(cover)}`,
    trackCount: 24
};
const tracks = Array.from({ length: album.trackCount }, (_, index) => ({
    id: `layout-track-${index + 1}`,
    title: `Тестовый трек ${index + 1}`,
    artist,
    album: { id: album.id, name: album.name },
    imageUrl: album.imageUrl,
    duration: 180
}));
const account = { name: 'Тестовый аккаунт', email: 'layout@example.test' };
const likedMusic = { id: 'LM', name: 'Понравившаяся музыка', imageUrl: album.imageUrl, trackCount: tracks.length };
const libraryItems = ['История прослушиваний', likedMusic.name];
const home = {
    sections: [{ title: 'Альбомы недели', items: [{ type: 'album', data: album }] }],
    continuation: null
};

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/**', route => {
        switch (new URL(route.request().url()).pathname) {
            case '/api/auth/status':
                return route.fulfill({ json: {
                    status: 'authenticated',
                    user: account,
                    musicConnection: 'connected',
                    musicRecommendationsAvailable: true
                } });
            case '/api/home':
                return route.fulfill({ json: home });
            case '/api/history':
                return route.fulfill({ json: tracks });
            case '/api/playlists/LM':
                return route.fulfill({ json: { info: likedMusic, tracks, continuation: null } });
            case '/api/youtube-music':
                return route.fulfill({ json: { status: 'connected' } });
            case '/api/search/suggestions':
                return route.fulfill({ json: [] });
            case '/api/search':
                return route.fulfill({ json: { tracks, albums: [], artists: [], playlists: [] } });
            case '/api/search/tracks':
                return route.fulfill({ json: tracks });
            case `/api/albums/${album.id}`:
                return route.fulfill({ json: { info: album, tracks } });
            default:
                return route.fulfill({ status: 404, json: {} });
        }
    });
});

const submitSearch = async (page, query) => {
    const search = page.getByRole('combobox');
    await expect(search).toHaveCount(1);
    await search.fill(query);
    await search.press('Enter');
};

test('desktop header, library page, search and account', async ({ page }) => {
    await page.setViewportSize(desktop);
    await page.goto('/');
    await expect(page.getByRole('link', { name: account.name })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Альбомы недели' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Основная навигация' })).toHaveCount(0);
    await expect(page).toHaveScreenshot('desktop-home.png');
    await page.setViewportSize({ width: 1000, height: desktop.height });
    await expect(page).toHaveScreenshot('desktop-compact.png');
    await page.setViewportSize(desktop);

    const libraryLink = page.getByRole('link', { name: 'Библиотека' });
    await libraryLink.click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(page.getByRole('heading', { name: 'Библиотека' })).toBeVisible();
    const library = page.getByRole('navigation', { name: 'Библиотека' });
    await expect(library.getByRole('link')).toHaveText(libraryItems);
    await expect(page).toHaveScreenshot('desktop-library.png');
    await library.getByRole('link', { name: libraryItems[0] }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(page.getByText(tracks[0].title, { exact: true })).toBeVisible();

    await libraryLink.click();
    await library.getByRole('link', { name: likedMusic.name }).click();
    await expect(page).toHaveURL(/\/playlist\/LM$/);
    await expect(page.getByRole('heading', { name: likedMusic.name })).toBeVisible();

    await submitSearch(page, 'unison');
    await expect(page).toHaveURL(/\/search\?q=unison$/);
    await page.getByRole('link', { name: 'Треки', exact: true }).click();
    await expect(page).toHaveURL(/\/search\/tracks\?q=unison$/);
    await page.getByRole('link', { name: account.name }).click();
    await expect(page.getByRole('heading', { name: account.name })).toBeVisible();
    await page.getByRole('link', { name: 'UNISON' }).click();
    await expect(page).toHaveURL(/\/$/);
});

test('mobile bottom navigation, album back button and search', async ({ page }) => {
    await page.setViewportSize(mobile);
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
    const homeLink = navigation.getByRole('link', { name: 'Главная' });
    const searchLink = navigation.getByRole('link', { name: 'Поиск' });
    const libraryLink = navigation.getByRole('link', { name: 'Библиотека' });
    const library = page.getByRole('navigation', { name: 'Библиотека' });
    const albumLink = page.getByRole('link', { name: album.name }).first();
    await expect(homeLink).toHaveAttribute('aria-current', 'page');
    await expect(albumLink).toBeVisible();
    await expect(page).toHaveScreenshot('mobile-home.png');

    await albumLink.click();
    await expect(page).toHaveURL(new RegExp(`/album/${album.id}$`));
    await expect(page.getByText(tracks[0].title, { exact: true })).toBeVisible();
    const back = page.getByRole('button', { name: 'Назад' });
    await expect(back).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-album.png');
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 380);
    await expect(page.locator('[aria-label="Навигация по странице"]')).toHaveCSS('opacity', '1');
    await expect(back).toBeInViewport();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-album-scrolled.png');
    await back.click();
    await expect(homeLink).toHaveAttribute('aria-current', 'page');

    await searchLink.click();
    await expect(page.getByRole('combobox')).toBeVisible();
    await expect(searchLink).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveScreenshot('mobile-search.png');
    await submitSearch(page, 'unison');
    await expect(page).toHaveURL(/\/search\?q=unison$/);
    await page.getByRole('link', { name: 'Треки', exact: true }).click();
    await expect(page).toHaveURL(/\/search\/tracks\?q=unison$/);
    await expect(searchLink).toHaveAttribute('aria-current', 'page');

    await libraryLink.click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(libraryLink).toHaveAttribute('aria-current', 'page');
    await expect(library.getByRole('link')).toHaveText(libraryItems);
    await library.getByRole('link', { name: libraryItems[0] }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(page.getByText(tracks[0].title, { exact: true })).toBeVisible();

    await libraryLink.click();
    await library.getByRole('link', { name: likedMusic.name }).click();
    await expect(page).toHaveURL(/\/playlist\/LM$/);
    await expect(page.getByRole('heading', { name: likedMusic.name })).toBeVisible();
    await page.getByRole('button', { name: 'Назад' }).click();
    await expect(page).toHaveURL(/\/library$/);
});

test('resizing keeps the current page and scroll position, while navigation resets the scroll', async ({ page }) => {
    await page.setViewportSize(mobile);
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
    const libraryLink = navigation.getByRole('link', { name: 'Библиотека' });
    const historyItem = page.getByRole('link', { name: libraryItems[0] });
    await libraryLink.click();
    await historyItem.click();
    const heading = page.getByRole('heading', { name: 'История прослушиваний' });
    const originalHeading = await heading.elementHandle();
    const scrollPosition = top => originalHeading.evaluate((element, top) => {
        let container = element.parentElement;
        while (container && getComputedStyle(container).overflowY !== 'auto') container = container.parentElement;
        if (!container) throw new Error('Scroll container not found');
        if (top !== undefined) container.scrollTop = top;
        return container.scrollTop;
    }, top);

    await expect.poll(() => scrollPosition(240)).toBe(240);
    await page.setViewportSize(desktop);
    await expect(page.getByRole('link', { name: 'Библиотека' })).toBeVisible();
    await expect(page).toHaveURL(/\/history$/);
    expect(await heading.evaluate((element, original) => element === original, originalHeading)).toBe(true);
    expect(await scrollPosition()).toBe(240);

    await page.setViewportSize(mobile);
    await navigation.getByRole('link', { name: 'Главная' }).click();
    await libraryLink.click();
    await historyItem.click();
    await expect(page.getByText(tracks[0].title, { exact: true })).toBeInViewport();
});
