async function seedPlayback(page, state, progress) {
    await page.addInitScript(({ state, progress }) => {
        localStorage.setItem('unison.player.state', JSON.stringify({
            repeat: false, autoplay: false, autoplaySource: null, ...state
        }));
        localStorage.setItem('unison.player.progress', JSON.stringify(progress));
    }, { state, progress });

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
}

module.exports = { seedPlayback };
