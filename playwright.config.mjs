import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3410';
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45000,
  use: { actionTimeout: 7000, baseURL, browserName: 'chromium' },
  webServer: {
    command: 'npm run build && npm start -- --hostname 127.0.0.1 --port 3410',
    url: baseURL, reuseExistingServer: false, timeout: 180000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:3411',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'local-test-only',
      KITCHEN_E2E: '1', NEXT_TELEMETRY_DISABLED: '1'
    }
  }
});
