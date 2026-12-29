const { test, expect, desktop, mobile } = require('./app-fixture');
const { seedPlayback } = require('./playback-fixture');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const user = { id: 'podcast-account', name: 'Тестовый аккаунт', email: 'podcasts@example.test' };
const show = { id: 'MPSPtest', title: 'На длинной волне', author: 'Студия', imageUrl: '' };
const episode = {
    id: 'episode0001',
    kind: 'podcast',
    title: 'Первый выпуск',
    artist: { id: null, name: show.title },
    duration: 45,
    imageUrl: '',
    radioId: ''
};
const song = { ...episode, kind: undefined, id: 'song0000001', title: 'Тестовый трек' };
const episodeWithoutChapters = { ...episode, id: 'episode0002', title: 'Выпуск без глав', duration: 6540 };
const audio = page => page.locator('footer audio').nth(1);
const filters = (page, name) => page.getByRole('link', { name, exact: true });

test('3× podcast playback keeps downloading segments and returns music to 1×', async ({ page }) => {
    test.setTimeout(45_000);
    await page.setViewportSize(desktop);
    await seedPlayback(page, { tracks: [episode, song, episodeWithoutChapters], trackIndex: 0 }, null);

    // Let Shaka start with just the first 15-second segment. Later segments
    // get a network delay and are served only once playback has started.
    let releaseSegments;
    const playing = new Promise(resolve => { releaseSegments = resolve; });
    const requestsDuringPlayback = new Set();
    let started = false;
    const manifest = readFileSync(join(__dirname, 'fixtures', 'silence.mpd'), 'utf8')
        .replace('minBufferTime="PT30.0S"', 'minBufferTime="PT2.0S"');
    await page.route('**/fixtures/silence.mpd', route =>
        route.fulfill({ contentType: 'application/dash+xml', body: manifest }));
    await page.route('**/fixtures/silence-stream0.mp4', async route => {
        const range = route.request().headers().range;
        if (range === 'bytes=6120-11498' || range === 'bytes=11499-16860') {
            if (started) requestsDuringPlayback.add(range);
            await playing;
            await delay(700);
        }
        await route.continue();
    });

    try {
        await page.goto('/');
        const player = page.locator('[data-player-panel]');
        const speed = player.getByRole('button', { name: /Скорость воспроизведения/ });
        const speeds = page.getByRole('dialog', { name: 'Скорость воспроизведения' });
        const slider = speeds.getByRole('slider', { name: 'Скорость воспроизведения' });
        const media = audio(page);
        await expect(media).toHaveJSProperty('duration', 45);
        await expect(player.locator('[data-player-transport] > :last-child')).toHaveAccessibleName(/Скорость воспроизведения/);
        await expect(player.getByTestId('RepeatRoundedIcon')).toHaveCount(0);
        await speed.click();
        await expect(speeds.locator('.MuiSlider-markLabel')).toHaveText(['1×', '1.75×', '2×', '3×']);
        await expect(speeds.locator('.MuiSlider-track')).toHaveCSS('background-color', 'rgb(170, 170, 170)');
        await expect(speeds.locator('.MuiSlider-rail')).toHaveCSS('opacity', '0.38');
        await expect(speeds.locator('.MuiSlider-thumb')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
        for (const [key, rate] of [['ArrowRight', 1.75], ['ArrowRight', 2], ['Home', 1], ['End', 3]]) {
            await slider.press(key);
            await expect(slider).toHaveAttribute('aria-valuetext', rate + '×');
            await expect(media).toHaveJSProperty('playbackRate', rate);
        }
        await slider.press('Escape');
        await expect(speeds).toHaveCount(0);
        await expect(media).toHaveJSProperty('preservesPitch', true);
        await media.evaluate(element => {
            element.dataset.waits = '';
            element.addEventListener('waiting', () => {
                if (element.currentTime > 1 && element.currentTime < 40) {
                    element.dataset.waits += element.currentTime + ',';
                }
            });
        });
        await player.getByRole('button', { name: 'Воспроизвести', exact: true }).click();
        await expect.poll(() => media.evaluate(element => element.currentTime)).toBeGreaterThan(2);
        started = true;
        releaseSegments();
        await expect.poll(() => media.evaluate(element => element.currentTime), { timeout: 20_000 })
            .toBeGreaterThanOrEqual(38);
        await expect(media).toHaveJSProperty('playbackRate', 3);
        await expect(media).toHaveAttribute('data-waits', '');
        expect(requestsDuringPlayback.has('bytes=11499-16860')).toBe(true);

        await player.getByRole('button', { name: 'Следующий трек' }).click();
        await expect(player.getByText(song.title)).toBeVisible();
        await expect(speed).toHaveCount(0);
        await expect(player.getByTestId('RepeatRoundedIcon')).toBeVisible();
        await expect(media).toHaveJSProperty('playbackRate', 1);
        await player.getByRole('button', { name: 'Следующий трек' }).click();
        await expect(player.getByText(episodeWithoutChapters.title)).toBeVisible();
        await expect(speed).toHaveText('3×');
        await expect(media).toHaveJSProperty('playbackRate', 3);

        await page.reload();
        await expect(player.getByText(episode.title)).toBeVisible();
        await expect(speed).toHaveText('3×');
        await expect(media).toHaveJSProperty('playbackRate', 3);
    } finally {
        releaseSegments();
    }
});

async function openSearch(page, query) {
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
    if (await navigation.count()) await navigation.getByRole('link', { name: 'Поиск' }).click();
    const input = page.getByRole('combobox');
    await input.fill(query);
    await input.press('Enter');
    await filters(page, 'Подкасты').click();
}

test('continue listening follows the podcast search and returns to all unfinished episodes when cleared', async ({ page }) => {
    await page.setViewportSize(desktop);
    const titleMatch = { ...episode, id: 'episode0003', title: 'Волна и берег', artist: { id: null, name: 'Другой подкаст' } };
    const catalogMatch = { ...titleMatch, id: 'episode0004', title: 'Подводные течения' };
    const unrelated = { ...titleMatch, id: 'episode0005', title: 'Городские истории' };
    const unfinished = [episode, titleMatch, catalogMatch, unrelated];

    await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        switch (url.pathname) {
            case '/api/auth/status':
                return route.fulfill({ json: { status: 'authenticated', user, musicConnection: 'not_connected' } });
            case '/api/podcasts/progress':
                return route.fulfill({ json: unfinished.map((episode, index) => ({
                    episode, position: 15, completed: false, sampledAt: 100 - index
                })) });
            case '/api/search/podcasts':
                return route.fulfill({ json: url.searchParams.get('q') === 'вОлНа'
                    ? { shows: [show], episodes: [catalogMatch] }
                    : { shows: [], episodes: [] } });
            case '/api/home':
                return route.fulfill({ json: { sections: [], continuation: null } });
            case '/api/search/suggestions':
                return route.fulfill({ json: [] });
            default:
                return route.fulfill({ json: { tracks: [], albums: [], artists: [], playlists: [] } });
        }
    });

    await openSearch(page, 'вОлНа');
    const heading = page.getByRole('heading', { name: 'Продолжить прослушивание' });
    const resumeButtons = heading.locator('..').getByRole('button', { name: /^Воспроизвести:/ });
    await expect(resumeButtons).toHaveCount(3);
    await expect(heading.locator('..').getByText(unrelated.title, { exact: true })).toHaveCount(0);

    const input = page.getByRole('combobox');
    await input.fill('');
    await expect(page).toHaveURL(/\/search\/podcasts$/);
    await expect(resumeButtons).toHaveCount(4);

    await input.fill('Неизвестный подкаст');
    await input.press('Enter');
    await expect(page.getByText('Подкасты не найдены.')).toBeVisible();
    await expect(heading).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(resumeButtons).toHaveCount(4);
});

test('mobile chapters seek the episode and progress resumes after music and in a new browser context', async ({ browser, page, serverURL }) => {
    let remote;
    const wireApi = context => context.route('**/api/**', route => {
        const request = route.request();
        const url = new URL(request.url());
        switch (url.pathname) {
            case '/api/auth/status':
                return route.fulfill({ json: { status: 'authenticated', user, musicConnection: 'not_connected' } });
            case '/api/home':
                return route.fulfill({ json: { sections: [], continuation: null } });
            case '/api/search/suggestions':
                return route.fulfill({ json: [] });
            case '/api/search':
                return route.fulfill({ json: { tracks: [song] } });
            case '/api/search/tracks':
                return route.fulfill({ json: [song] });
            case '/api/search/podcasts':
                expect(url.searchParams.get('q')).toBe('Волна & голос');
                return route.fulfill({ json: { shows: [show], episodes: [episode, episodeWithoutChapters] } });
            case '/api/podcasts/shows/' + show.id:
                return route.fulfill({ json: { show, episodes: [episode], continuation: null } });
            case '/api/podcasts/progress':
                expect(url.searchParams.get('account')).toBe(user.id);
                return route.fulfill({ json: remote && !remote.completed ? [remote] : [] });
            case '/api/podcasts/progress/' + episode.id: {
                expect(url.searchParams.get('account')).toBe(user.id);
                if (request.method() === 'GET') return route.fulfill({ json: remote ?? null });
                const progress = request.postDataJSON();
                if (!remote || progress.sampledAt > remote.sampledAt) remote = progress;
                return route.fulfill({ status: 204 });
            }
            case '/api/podcasts/episodes/' + episode.id + '/chapters':
                return route.fulfill({ json: [
                    { title: 'Вступление', start: 0 },
                    { title: 'Разговор', start: 18 },
                    { title: 'Приватность, прослушка и безопасность данных', start: 6540 }
                ] });
            case '/api/podcasts/episodes/' + episodeWithoutChapters.id + '/chapters':
                return route.fulfill({ json: [] });
            default:
                if (url.pathname.endsWith('/playback')) {
                    return route.fulfill({ json: { source: url.origin + '/fixtures/silence.mpd', rating: 'INDIFFERENT' } });
                }
                if (url.pathname.endsWith('/playback-tracking')) return route.fulfill({ json: { sessionId: null } });
                return route.fulfill({ status: 404, json: {} });
        }
    });

    await page.setViewportSize(mobile);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await wireApi(page.context());
    await openSearch(page, 'Волна & голос');
    await expect(filters(page, 'Подкасты')).toHaveAttribute('aria-current', 'page');
    await page.getByRole('link', { name: /На длинной волне/ }).click();
    await expect(page.getByRole('heading', { name: show.title })).toBeVisible();
    await page.getByRole('button', { name: 'Воспроизвести: ' + episode.title }).click();
    await expect(audio(page)).toHaveJSProperty('paused', false);
    const mobileSpeed = page.getByRole('button', { name: /Скорость воспроизведения/ });
    await expect(page.locator('[data-player-transport] > :last-child')).toHaveAccessibleName(/Скорость воспроизведения/);
    await mobileSpeed.click();
    const mobileSpeeds = page.getByRole('dialog', { name: 'Скорость воспроизведения' });
    const scale = mobileSpeeds.locator('.MuiSlider-root');
    await expect(scale).toBeVisible();
    const scaleBounds = await scale.boundingBox();
    await scale.click({ position: { x: scaleBounds.width / 3, y: scaleBounds.height / 2 } });
    await expect(audio(page)).toHaveJSProperty('playbackRate', 1.75);
    const mobileSlider = mobileSpeeds.getByRole('slider');
    await mobileSlider.press('Home');
    await mobileSlider.press('Escape');
    await expect(mobileSpeeds).toHaveCount(0);
    await page.getByRole('button', { name: 'Главы', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Главы' });
    await expect(dialog).toHaveCSS('background-color', 'rgb(23, 23, 23)');
    await expect.poll(async () => {
        const bounds = await dialog.boundingBox();
        return bounds && Math.round(bounds.y + bounds.height);
    }).toBe(mobile.height);
    await expect(dialog.getByRole('button', { name: /Вступление/ })).toHaveAttribute('aria-current', 'true');
    await expect(dialog.getByRole('button', { name: /Вступление/ })).toHaveCSS('background-color', 'rgb(33, 33, 33)');
    await expect(dialog.getByText('0:00', { exact: true })).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(dialog.getByText('0:18', { exact: true })).toHaveCSS('color', 'rgb(170, 170, 170)');
    await dialog.getByRole('button', { name: /Разговор/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => audio(page).evaluate(element => element.currentTime)).toBeGreaterThanOrEqual(18);
    await page.locator('[data-player-transport]').getByRole('button', { name: 'Пауза' }).click();
    await expect.poll(() => remote?.position ?? 0).toBeGreaterThanOrEqual(18);
    await page.getByRole('button', { name: 'Свернуть плеер' }).click();
    await page.goBack();

    await filters(page, 'Треки').click();
    await page.getByText(song.title, { exact: true }).first().click();
    await expect(page.locator('[data-player-panel] [data-player-track-metadata]').getByText(song.title)).toBeVisible();
    await page.getByRole('button', { name: 'Свернуть плеер' }).click();
    await filters(page, 'Подкасты').click();
    const continued = page.getByRole('heading', { name: 'Продолжить прослушивание' }).locator('..');
    await continued.getByRole('button', { name: 'Воспроизвести: ' + episode.title }).click();
    await expect.poll(() => audio(page).evaluate(element => element.currentTime)).toBeGreaterThanOrEqual(18);

    const otherDevice = await browser.newContext({ baseURL: serverURL, viewport: desktop });
    try {
        await wireApi(otherDevice);
        const desktopPage = await otherDevice.newPage();
        await openSearch(desktopPage, 'Волна & голос');
        await expect(desktopPage.getByText('1:49:00', { exact: true })).toBeVisible();
        const desktopContinue = desktopPage.getByRole('heading', { name: 'Продолжить прослушивание' }).locator('..');
        await desktopContinue.getByRole('button', { name: 'Воспроизвести: ' + episode.title }).click();
        await expect.poll(() => audio(desktopPage).evaluate(element => element.currentTime)).toBeGreaterThanOrEqual(18);

        const desktopChapters = desktopPage.getByRole('button', { name: 'Главы', exact: true });
        const desktopMenu = desktopPage.getByRole('menu', { name: 'Главы' });
        await expect(desktopChapters).toHaveText('');
        await expect(desktopChapters.getByTestId('FormatListNumberedRoundedIcon')).toBeVisible();
        const buttonBounds = await desktopChapters.boundingBox();
        await desktopChapters.click();
        await expect(desktopMenu).toBeVisible();
        const menuBounds = await desktopMenu.boundingBox();
        expect(menuBounds.y + menuBounds.height).toBeLessThanOrEqual(buttonBounds.y);
        const row = desktopMenu.getByRole('menuitem', { name: /Приватность/ });
        const textLines = locator => locator.evaluate(element => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getClientRects().length;
        });
        expect(await textLines(row.getByText('1:49:00', { exact: true }))).toBe(1);
        expect(await textLines(row.getByText(/Приватность/))).toBeGreaterThan(1);
        await desktopMenu.getByRole('menuitem', { name: /Вступление/ }).click();
        await expect(desktopMenu).toHaveCount(0);
        await expect.poll(() => audio(desktopPage).evaluate(element => element.currentTime)).toBeLessThan(5);

        const seekSlider = desktopPage.locator('.MuiSlider-root:has(input[max="45"])');
        const sliderBounds = await seekSlider.boundingBox();
        const sliderY = sliderBounds.y + sliderBounds.height / 2;
        await seekSlider.hover({ position: { x: sliderBounds.width / 4, y: sliderBounds.height / 2 } });
        await desktopPage.mouse.down();
        await desktopPage.mouse.move(sliderBounds.x + sliderBounds.width * 0.71, sliderY, { steps: 8 });
        await expect(seekSlider.getByRole('slider')).toHaveAttribute('aria-valuenow', '32');
        await desktopPage.mouse.up();
        await expect.poll(() => audio(desktopPage).evaluate(element => element.currentTime)).toBeGreaterThanOrEqual(31);

        await desktopPage.getByRole('button', { name: 'Воспроизвести: ' + episodeWithoutChapters.title }).click();
        await expect(desktopChapters).toBeDisabled();
        await desktopChapters.hover();
        await expect(desktopPage.getByRole('tooltip')).toHaveText('В этом выпуске нет таймкодов');
        await expect(desktopMenu).toHaveCount(0);
    } finally {
        await otherDevice.close();
    }
});
