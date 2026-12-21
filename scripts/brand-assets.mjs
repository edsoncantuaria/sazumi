// Gera icon-192/512 e og.png a partir do mesmo desenho do favicon (MessagesSquare, lucide ISC).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const svg = readFileSync("public/favicon.svg", "utf8");
const browser = await chromium.launch();
const font = resolve("node_modules/@fontsource-variable/funnel-display/files/funnel-display-latin-wght-normal.woff2");
const face = `<style>@font-face{font-family:'Funnel Display Variable';font-weight:300 800;src:url(file://${font}) format('woff2')}</style>`;
async function shot(html, width, height, path) {
  const page = await browser.newPage({ viewport: { width, height } });
  writeFileSync("/tmp/sazumi-asset.html", face + html);
  await page.goto("file:///tmp/sazumi-asset.html");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: false });
  await page.close();
}
const icon = (size) => `<body style="margin:0;background:#F4F6F8;display:grid;place-items:center;width:${size}px;height:${size}px">
  <div style="width:${size * 0.88}px;height:${size * 0.88}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body>`;
await shot(icon(192), 192, 192, "public/icon-192.png");
await shot(icon(512), 512, 512, "public/icon-512.png");
await shot(`<body style="margin:0;width:1200px;height:630px;background:#F4F6F8;font-family:'Funnel Display Variable',system-ui,sans-serif;color:#16202B;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box;gap:28px">
  <div style="display:flex;align-items:center;gap:20px"><div style="width:84px;height:84px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div>
  <span style="font-size:56px;font-weight:600;letter-spacing:-0.02em">Sazumi</span></div>
  <div style="font-size:84px;line-height:1.02;font-weight:600;letter-spacing:-0.035em;max-width:900px">Cada DM encontra uma regra ou uma pessoa.</div>
  <div style="font-size:28px;color:#5B6B7A">Instagram · Messenger · WhatsApp — só APIs oficiais</div></body>`, 1200, 630, "public/og.png");
await browser.close();
