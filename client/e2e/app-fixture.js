const { test: base, expect } = require('@playwright/test');
const { once } = require('node:events');
const path = require('node:path');
const express = require('express');

const test = base.extend({
    serverURL: [async ({}, use) => {
        const app = express();
        app.use(express.static(path.join(__dirname, '../build')));
        app.use('/fixtures', express.static(path.join(__dirname, 'fixtures')));
        const server = app.listen(0, '127.0.0.1');
        await once(server, 'listening');
        try {
            await use(`http://127.0.0.1:${server.address().port}`);
        } finally {
            server.close();
            await once(server, 'close');
        }
    }, { scope: 'worker' }],
    baseURL: async ({ serverURL }, use) => use(serverURL)
});

module.exports = {
    test,
    expect,
    desktop: { width: 1280, height: 800 },
    mobile: { width: 390, height: 844 }
};
