import { defineConfig } from "@playwright/test";
const port = Number(process.env.PORT ?? 8895);
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: "npm run build && rm -f /tmp/sazumi-e2e.db && node scripts/e2e-server.mjs",
    url: `http://127.0.0.1:${port}/api/health`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
