const assert = require('node:assert/strict');
const test = require('node:test');
const axios = require('axios');
const { Constants } = require('youtubei.js');
const { HttpTokenProvider } = require('./tokenProvider.ts');
const { YTMusicApiWrapper } = require('./YTMusicApiWrapper.ts');

test('refresh bypasses both token caches and shares concurrent requests', async t => {
    const calls = [];
    t.mock.method(axios, 'post', async (_, body) => {
        calls.push(body);
        return { data: { contentBinding: 'test', poToken: 'synthetic-' + calls.length } };
    });
    const provider = new HttpTokenProvider('https://example.test');
    assert.equal(await provider.getToken('test'), 'synthetic-1');
    assert.deepEqual(await Promise.all([provider.getToken('test', true), provider.getToken('test', true)]),
        ['synthetic-2', 'synthetic-2']);
    assert.equal(await provider.getToken('test'), 'synthetic-2');
    assert.deepEqual(calls, [{ content_binding: 'test' }, { content_binding: 'test', bypass_cache: true }]);
    const cold = new HttpTokenProvider('https://example.test');
    assert.deepEqual(await Promise.all([cold.getToken('test'), cold.getToken('test', true), cold.getToken('test')]),
        ['synthetic-3', 'synthetic-4', 'synthetic-4']);
    assert.equal(calls[3].bypass_cache, true);
});

test('SABR reload uses the music player context and does not request another manifest', async () => {
    const client = new YTMusicApiWrapper();
    client.tokenProvider = { getToken: async (id, refresh) => {
        assert.equal(id, 'test');
        assert.equal(refresh, true);
        return 'synthetic-po';
    } };
    client.innertube = {
        session: { context: { client: { clientName: 'WEB', clientVersion: 'web-version' } } },
        actions: { execute: async (endpoint, payload) => {
            assert.equal(endpoint, '/player');
            assert.equal(payload.client, 'YTMUSIC');
            assert.equal(payload.videoId, 'test');
            assert.deepEqual(payload.reloadPlaybackParams, { token: 'synthetic-reload' });
            assert.equal(payload.serviceIntegrityDimensions.poToken, 'synthetic-po');
            return { success: true, data: {} };
        } }
    };
    const result = await client.getTrackUrl('test', { refresh: { token: 'synthetic-reload' } });
    assert.equal(result.manifest, undefined);
    assert.equal(result.clientInfo.clientName, Number(Constants.CLIENT_NAME_IDS.WEB_REMIX));
    assert.equal(result.clientInfo.clientVersion, Constants.CLIENTS.YTMUSIC.VERSION);
});
