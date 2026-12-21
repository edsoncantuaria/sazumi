// Boots doubles + app on a scratch DB, seeds labelled demo data through the
// real API/signed webhooks and captures the four standard widths.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = 8897;
const mockPort = 8898;
rmSync("/tmp/sazumi-shots.db", { force: true });
const server = spawn("node", ["scripts/e2e-server.mjs"], {
  env: {
    ...process.env, PORT: String(port), MOCK_PORT: String(mockPort),
    SAZUMI_DB: "/tmp/sazumi-shots.db",
  },
  stdio: "inherit",
});
async function waitHealth() {
  for (let i = 0; i < 90; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("server did not start");
}
try {
  await waitHealth();
  const seed = spawn("node", ["scripts/seed-demo.mjs"], {
    env: { ...process.env, APP_URL: `http://127.0.0.1:${port}` }, stdio: "inherit",
  });
  await new Promise((resolve, reject) => {
    seed.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`seed ${code}`))));
  });
  mkdirSync("capturas", { recursive: true });
  mkdirSync("docs/assets", { recursive: true });
  const browser = await chromium.launch();
  const widths = [1440, 1366, 768, 390];
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } });
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `capturas/landing-${width}.png` });
    if (width === 1440) {
      await page.screenshot({ path: "docs/assets/landing.png" });
      for (let y = 0; y < 5200; y += 500) { await page.mouse.wheel(0, 500); await page.waitForTimeout(120); }
      await page.waitForTimeout(700);
      await page.screenshot({ path: "docs/assets/landing-full.png", fullPage: true });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
    }
    if (width === 390) await page.screenshot({ path: "docs/assets/landing-mobile.png" });
    await page.getByRole("button", { name: "Entrar" }).first().click();
    await page.getByLabel("E-mail").fill("demo@sazumi.example");
    await page.getByLabel("Senha").fill("demo-sazumi-123");
    await page.getByRole("button", { name: "Entrar" }).last().click();
    await page.waitForTimeout(1100);
    await page.screenshot({ path: `capturas/triagem-${width}.png` });
    if (width === 1440) await page.screenshot({ path: "docs/assets/triagem.png" });
    if (width === 390) await page.screenshot({ path: "docs/assets/mobile.png" });
    if (width === 1440 || width === 390) {
      const rulesBtn = width === 390
        ? page.locator(".bottom-bar").getByRole("button", { name: "Regras" })
        : page.getByRole("navigation", { name: "Painel" }).getByRole("button", { name: "Regras" });
      await rulesBtn.click();
      await page.waitForTimeout(700);
      await page.screenshot({ path: `capturas/regras-${width}.png` });
      if (width === 1440) await page.screenshot({ path: "docs/assets/regras.png" });
    }
    await page.close();
  }
  await browser.close();
  process.stdout.write("screenshots done\n");
} finally {
  server.kill("SIGTERM");
}
