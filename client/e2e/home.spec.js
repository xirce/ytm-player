const { test, expect, desktop, mobile } = require('./app-fixture');

const artist = { id: 'home-artist', name: 'Тестовый исполнитель' };
const cover = (background, foreground) => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <path fill="${background}" d="M0 0h400v400H0z"/>
        <circle cx="260" cy="145" r="88" fill="${foreground}"/>
        <path fill="#172736" d="M0 290l105-54 93 35 104-55 98 45v139H0z"/>
    </svg>`;
    return `data:image/svg+xml,${encodeURIComponent(artwork)}`;
};
const covers = [
    cover('#2e5265', '#e7aa7c'), cover('#795057', '#ead0a0'),
    cover('#4b705d', '#d2c699'), cover('#425375', '#c4b8db')
];
const track = (id, title, imageUrl) => ({
    type: 'track',
    data: { id, title, radioId: `${id}-radio`, artist, imageUrl, duration: 183, playCount: 123000 }
});
const album = (id, name, imageUrl) => ({
    type: 'album',
    data: { id, name, radioId: `${id}-radio`, artist, imageUrl, year: 2026, trackCount: 8 }
});
const listenAgain = {
    title: 'Послушать ещё раз',
    continuation: 'listen-more',
    items: ['Берег', 'Север', 'Высота', 'Прилив', 'Туман', 'Рассвет', 'Остров', 'Закат', 'Маяк', 'Волна']
        .map((title, index) => track(`again-${index}`, title, covers[index % covers.length]))
        .concat(
            album('again-album', 'После дождя', covers[2]),
            { type: 'artist', data: { ...artist, imageUrl: covers[3] } }
        )
};
const quickPicks = {
    title: 'Быстрый выбор',
    items: [track('quick-0', 'Эхо', covers[0]), track('quick-1', 'Облака', covers[2])]
};
const releases = {
    title: 'Новые альбомы',
    items: [album('release-0', 'Горизонт', covers[1]), album('release-1', 'Ночное небо', covers[3])]
};
const baseFeed = { sections: [releases, quickPicks, listenAgain], continuation: null };
const moreTrack = track('again-extra', 'Дальний свет', covers[1]);
const account = { name: 'Тестовый аккаунт', email: 'home@example.test' };
const auth = { status: 'authenticated', user: account, musicConnection: 'connected', musicRecommendationsAvailable: true };

async function mockHome(page, {
    authState = auth,
    loadFeed = () => baseFeed,
    loadMore = () => ({ sections: [], continuation: null }),
    loadSection = () => ({ items: [listenAgain.items[0], moreTrack], continuation: null })
} = {}) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        switch (url.pathname) {
            case '/api/auth/status': return route.fulfill({ json: authState });
            case '/api/home': return route.fulfill({ json: loadFeed() });
            case '/api/home/continuation': return route.fulfill({ json: loadMore(url.searchParams.get('cursor')) });
            case '/api/home/section': return route.fulfill({ json: loadSection(url.searchParams.get('cursor')) });
            default: return route.fulfill({ status: 404, json: {} });
        }
    });
}

const headings = page => page.getByRole('main').getByRole('heading', { level: 2 });
const getCarousel = page => page.getByRole('region', { name: `${listenAgain.title}: карусель` });
const scrollFeed = (page, toEnd) => page.getByRole('main').evaluate((main, toEnd) => {
    let container = main.parentElement;
    while (container && getComputedStyle(container).overflowY !== 'auto') container = container.parentElement;
    if (!container) throw new Error('Home scroll container not found');
    container.scrollTop = toEnd ? container.scrollHeight : 0;
}, toEnd);

for (const [device, viewport] of Object.entries({ desktop, mobile })) {
    test(`${device} lays out covers and four compact rows from the feed metadata`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const rows = {
            title: 'Компактные треки',
            layout: { type: 'rows', rowsPerColumn: 4 },
            items: Array.from({ length: 20 }, (_, index) => track(`row-${index}`, `Трек ${index}`, covers[0]))
        };
        const coverShelf = {
            ...releases,
            layout: { type: 'covers' },
            items: Array.from({ length: 10 }, (_, index) => album(`cover-${index}`, `Альбом ${index}`, covers[1]))
        };
        await mockHome(page, { loadFeed: () => ({ sections: [rows, coverShelf], continuation: null }) });
        await page.goto('/');

        const rowShelf = page.getByRole('region', { name: `${rows.title}: карусель` });
        const images = rowShelf.getByRole('img');
        await expect(images).toHaveCount(20);
        const first = await images.nth(0).boundingBox();
        const fourth = await images.nth(3).boundingBox();
        const fifth = await images.nth(4).boundingBox();
        expect(fourth.x).toBe(first.x);
        expect(fourth.y).toBeGreaterThan(first.y);
        expect(fifth.x).toBeGreaterThan(first.x);
        expect(fifth.y).toBe(first.y);
        const columnStep = fifth.x - first.x;
        const scrollLeft = () => rowShelf.evaluate(node => node.scrollLeft);
        const scrollbarWidth = device === 'mobile' ? 'none' : 'auto';
        await expect(rowShelf).toHaveCSS('scrollbar-width', scrollbarWidth);
        await expect(rowShelf).toHaveCSS('scrollbar-color', 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)');
        await rowShelf.press('ArrowRight');
        await expect.poll(scrollLeft).toBeCloseTo(columnStep, 0);

        await rowShelf.evaluate((node, step) => node.scrollTo({ left: step * 0.6 }), columnStep);
        await expect.poll(scrollLeft).toBeCloseTo(columnStep, 0);

        const scrollEnd = await rowShelf.evaluate(node => {
            node.scrollTo({ left: node.scrollWidth });
            return node.scrollWidth - node.clientWidth;
        });
        const lastColumnOffset = Math.round(scrollEnd / columnStep) * columnStep;
        await expect.poll(scrollLeft).toBeCloseTo(lastColumnOffset, 0);

        const coversRegion = page.getByRole('region', { name: `${coverShelf.title}: карусель` });
        await expect(coversRegion).toHaveCSS('scrollbar-width', scrollbarWidth);
        const coverImages = coversRegion.getByRole('img');
        await expect(coverImages).toHaveCount(10);
        const firstCover = await coverImages.nth(0).boundingBox();
        const secondCover = await coverImages.nth(1).boundingBox();
        expect(secondCover.y).toBe(firstCover.y);
        expect(secondCover.x).toBeGreaterThan(firstCover.x);
        expect(firstCover.width).toBeGreaterThan(first.width);

        if (device === 'desktop') {
            await page.getByRole('heading', { name: rows.title }).hover();
            await expect(rowShelf).toHaveCSS('scrollbar-color', 'auto');
            await expect(coversRegion).toHaveCSS('scrollbar-color', 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)');
            await coversRegion.hover();
            await expect(coversRegion).toHaveCSS('scrollbar-color', 'auto');
            await expect(rowShelf).toHaveCSS('scrollbar-color', 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)');
        }
    });
}

test('desktop shows the full feed and appends the next page without duplicate sections', async ({ page }) => {
    const continuations = [];
    await page.setViewportSize(desktop);
    await mockHome(page, {
        loadFeed: () => ({ ...baseFeed, continuation: 'home-more' }),
        loadMore: cursor => {
            continuations.push(cursor);
            return {
                sections: [releases, { title: 'Ещё рекомендации', items: [album('more-album', 'Сумерки', covers[0])] }],
                continuation: null
            };
        }
    });
    await page.goto('/');
    await expect(headings(page)).toContainText([listenAgain.title, quickPicks.title, releases.title]);
    await scrollFeed(page, true);
    await expect(headings(page)).toHaveText([listenAgain.title, quickPicks.title, releases.title, 'Ещё рекомендации']);
    expect(continuations).toEqual(['home-more']);
    await scrollFeed(page, false);
    await expect(page.getByRole('img', { name: 'После дождя' })).toBeVisible();
    await expect(getCarousel(page)).toHaveCount(0);
    await expect(page).toHaveScreenshot('desktop-feed.png');
});

test('mobile shows the carousel, expands the section and retains loaded cards when returning', async ({ page }) => {
    const cursors = [];
    await page.setViewportSize(mobile);
    await mockHome(page, {
        loadSection: cursor => {
            cursors.push(cursor);
            return { items: [listenAgain.items[0], moreTrack], continuation: null };
        }
    });
    await page.goto('/');
    const carousel = getCarousel(page);
    const open = page.getByRole('button', { name: `Показать все: ${listenAgain.title}` });
    await expect(carousel.getByRole('group').first().getByRole('img')).toHaveCount(9);
    await expect(carousel.getByRole('group').nth(1).getByRole('img')).toHaveCount(3);
    await expect(headings(page)).toHaveText([listenAgain.title, quickPicks.title, releases.title]);
    await expect(page).toHaveScreenshot('mobile-carousel.png');

    await carousel.press('ArrowRight');
    await expect(page.getByRole('button', { name: 'Страница 2', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => carousel.evaluate(node => node.scrollLeft)).toBe(await carousel.evaluate(node => node.clientWidth));
    await expect(page).toHaveScreenshot('mobile-carousel-next.png');

    await open.click();
    await expect(page).toHaveURL(/\?section=listen-again$/);
    await expect(headings(page)).toHaveText([listenAgain.title]);
    await expect(page.getByRole('button', { name: 'Назад к разделам' })).toBeInViewport();
    await scrollFeed(page, true);
    await expect(page.getByRole('img', { name: moreTrack.data.title })).toBeAttached();
    await expect(page.getByRole('img', { name: 'Берег', exact: true })).toHaveCount(1);
    expect(cursors).toEqual(['listen-more']);
    await scrollFeed(page, false);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('mobile-expanded-section.png');

    await page.setViewportSize(desktop);
    await expect(headings(page)).toHaveText([listenAgain.title, quickPicks.title, releases.title]);
    await expect(page.getByRole('img', { name: moreTrack.data.title })).toBeAttached();
    await page.setViewportSize(mobile);
    await expect(headings(page)).toHaveText([listenAgain.title]);

    await page.getByRole('button', { name: 'Назад к разделам' }).click();
    await expect(headings(page)).toHaveCount(3);
    await expect(carousel.getByRole('img', { name: moreTrack.data.title })).toBeAttached();
    await expect(page.getByRole('button', { name: 'Страница 1', exact: true })).toHaveAttribute('aria-current', 'page');

    await open.click();
    await page.goBack();
    await expect(headings(page)).toHaveCount(3);
    expect(cursors).toEqual(['listen-more']);
});

test('mobile pull to refresh replaces the feed without changing the route', async ({ page }) => {
    let feedRequests = 0;
    await page.setViewportSize(mobile);
    await mockHome(page, {
        loadFeed: () => ++feedRequests === 1 ? baseFeed : {
            sections: [{ title: 'Обновлённые рекомендации', items: releases.items }], continuation: null
        }
    });
    await page.goto('/');
    await expect(getCarousel(page)).toBeVisible();
    const main = page.getByRole('main');
    await main.evaluate(target => {
        const dispatch = (type, clientY) => {
            const touch = new Touch({ identifier: 1, target, clientX: 120, clientY });
            target.dispatchEvent(new TouchEvent(type, {
                bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [touch]
            }));
        };
        dispatch('touchstart', 100);
        dispatch('touchmove', 260);
        dispatch('touchend', 260);
    });
    await expect(headings(page)).toHaveText(['Обновлённые рекомендации']);
    await expect(main).toHaveAttribute('data-pull-phase', 'idle');
    await expect(page).toHaveURL(/\/$/);
    expect(feedRequests).toBe(2);
});

test('the mobile sign-in screen shows the existing Google login link', async ({ page }) => {
    await page.setViewportSize(mobile);
    await mockHome(page, { authState: { status: 'anonymous' } });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Персональные рекомендации' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Войти через Google' })).toHaveAttribute('href', '/api/auth/google/start');
    await expect(page).toHaveScreenshot('mobile-sign-in.png');
});
