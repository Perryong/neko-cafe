import {defineConfig, devices} from '@playwright/test';
export default defineConfig({
  testDir: 'tests', testMatch: '*.e2e.ts',
  use: {baseURL: 'http://localhost:4173', channel: 'chrome'},
  webServer: {command: 'npm run build && npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true},
  projects: [
    {name: 'desktop', use: {viewport: {width: 1280, height: 800}}},
    {name: 'mobile', use: {...devices['Pixel 7'], channel: 'chrome'}},
  ],
});
