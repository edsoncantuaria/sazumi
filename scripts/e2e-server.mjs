// Boots the provider doubles plus the app for Playwright/screenshots.
import { spawn } from "node:child_process";
import { startMockProviders } from "./mock-providers.mjs";

const port = Number(process.env.PORT ?? 8895);
const mockPort = Number(process.env.MOCK_PORT ?? 8896);
await startMockProviders(mockPort);

const app = spawn("node", ["--import", "tsx", "server/index.ts"], {
  env: {
    ...process.env,
    PORT: String(port),
    SAZUMI_DB: process.env.SAZUMI_DB ?? "/tmp/sazumi-e2e.db",
    APP_URL: `http://127.0.0.1:${port}`,
    APP_ENCRYPTION_KEY: "e2e-encryption-key-with-at-least-32-chars",
    META_GRAPH_BASE: `http://127.0.0.1:${mockPort}/graph`,
    OPENROUTER_API_KEY: "test-openrouter-key",
    OPENROUTER_BASE_URL: `http://127.0.0.1:${mockPort}/openrouter`,
    OPENROUTER_MODEL: "test/model",
    STRIPE_SECRET_KEY: "sk_test_e2e",
    STRIPE_WEBHOOK_SECRET: "whsec_e2e",
    STRIPE_API_BASE: `http://127.0.0.1:${mockPort}/stripe`,
    MERCADO_PAGO_ACCESS_TOKEN: "mp_test_e2e",
    MERCADO_PAGO_WEBHOOK_SECRET: "mp_whsec_e2e",
    MERCADO_PAGO_API_BASE: `http://127.0.0.1:${mockPort}/mp`,
  },
  stdio: "inherit",
});
app.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGTERM", () => app.kill("SIGTERM"));
process.on("SIGINT", () => app.kill("SIGINT"));
