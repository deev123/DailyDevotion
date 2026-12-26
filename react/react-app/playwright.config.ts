import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/DailyDevotion/';

export default defineConfig({
    testDir: './tests/browser',
    use: {
        baseURL,
        channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
        { name: 'mobile', use: { ...devices['Pixel 5'] } },
    ],
    webServer: {
        command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
        url: baseURL,
    },
});
