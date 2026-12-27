const { test, expect, mobile } = require('./app-fixture');

const user = { name: 'Тестовый аккаунт', email: 'account-nav@example.test' };
const history = Array.from({ length: 20 }, (_, index) => ({
    id: `history-track-${index + 1}`,
    title: `Трек истории ${index + 1}`,
    artist: { id: null, name: 'Тестовый исполнитель' },
    imageUrl: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1 1%22%3E%3Cpath fill=%22%23394f62%22 d=%22M0 0h1v1H0z%22/%3E%3C/svg%3E',
    duration: 45
}));
const navigation = page => page.getByRole('navigation', { name: 'Основная навигация' });
const navigationBar = page => page.locator('[data-player-navigation]');
const header = page => page.getByRole('banner', { name: 'Шапка приложения' });
const accountLink = page => header(page).getByRole('link', { name: 'Аккаунт', exact: true });
const bottomLinks = ['Главная', 'Поиск', 'Библиотека'];

async function mockAccountApi(page, signedIn) {
    let connected = false;
    await page.route('**/api/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        const status = () => connected ? 'connected' : 'not_connected';
        switch (path) {
            case '/api/auth/status':
                return route.fulfill({ json: signedIn
                    ? { status: 'authenticated', user, musicConnection: status(), musicRecommendationsAvailable: connected }
                    : { status: 'anonymous' } });
            case '/api/youtube-music':
                if (request.method() === 'PUT') connected = true;
                if (request.method() === 'DELETE') {
                    connected = false;
                    return route.fulfill({ status: 204 });
                }
                return route.fulfill({ json: { status: status() } });
            case '/api/auth/logout':
                signedIn = false;
                connected = false;
                return route.fulfill({ status: 204 });
            case '/api/home':
                return route.fulfill({ json: { sections: [], continuation: null } });
            case '/api/history':
                return route.fulfill({ json: history });
            default:
                return route.fulfill({ status: 404, json: {} });
        }
    });
}

test.beforeEach(async ({ page }) => {
    await page.setViewportSize(mobile);
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('mobile guests see the header and the three original destinations', async ({ page }) => {
    await mockAccountApi(page, false);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Персональные рекомендации' })).toBeVisible();
    await expect(navigation(page).getByRole('link')).toHaveText(bottomLinks);
    await expect(navigationBar(page)).toHaveScreenshot('guest-navigation.png');
    await expect(header(page).getByRole('link', { name: 'UNISON' })).toBeVisible();
    await expect(accountLink(page)).toHaveCount(0);
    await expect(header(page)).toHaveScreenshot('guest-header.png');
});

test('the mobile header opens the account after connecting YouTube Music', async ({ page }) => {
    await mockAccountApi(page, true);
    await page.goto('/');
    await page.getByRole('link', { name: 'Открыть настройки' }).click();
    const form = page.getByRole('main');
    await form.getByLabel('Cookie YouTube Music', { exact: true }).fill('fixture=test-only');
    await form.getByRole('button', { name: 'Подключить', exact: true }).click();
    await expect(form.locator('[data-status]')).toHaveAttribute('data-status', 'connected');

    await navigation(page).getByRole('link', { name: 'Главная' }).click();
    await expect(page.getByRole('heading', { name: 'Рекомендации пока пусты' })).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(navigation(page).getByRole('link')).toHaveText(bottomLinks);
    await expect(header(page)).toHaveScreenshot('connected-header.png');

    await navigation(page).getByRole('link', { name: 'Поиск' }).click();
    await expect(accountLink(page)).toBeVisible();
    await navigation(page).getByRole('link', { name: 'Библиотека' }).click();
    await page.getByRole('link', { name: 'История прослушиваний' }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(page.getByText(history[0].title, { exact: true })).toBeVisible();
    await expect(header(page).locator('..')).toHaveCSS('scrollbar-width', 'none');
    await expect(header(page)).toBeInViewport({ ratio: 1 });
    await page.mouse.move(mobile.width / 2, mobile.height / 2);
    await page.mouse.wheel(0, 320);
    await expect(header(page)).not.toBeInViewport();
    await expect(navigation(page)).toBeInViewport();
    await page.mouse.wheel(0, -400);
    await expect(header(page)).toBeInViewport({ ratio: 1 });
    await accountLink(page).click({ timeout: 5000 });
    await expect(page).toHaveURL(/\/account$/);
    await expect(form.getByRole('heading', { name: user.name })).toBeVisible();
    await expect(accountLink(page)).toHaveAttribute('aria-current', 'page');
    await page.mouse.move(0, 0);
    await expect(header(page)).toHaveScreenshot('account-active-header.png');

    await form.getByRole('button', { name: 'Отключить', exact: true }).click();
    await expect(form.locator('[data-status]')).toHaveAttribute('data-status', 'not_connected');
    await expect(accountLink(page)).toBeVisible();
    await form.getByRole('button', { name: 'Выйти' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Персональные рекомендации' })).toBeVisible();
    await expect(accountLink(page)).toHaveCount(0);
});
