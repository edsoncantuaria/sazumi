# Sazumi

Instagram, Messenger and WhatsApp DMs answered without losing control:
official APIs only, rules written once, and a triage desk where every
conversation shows the rule that replied — or waits for a person.

![Sazumi landing](docs/assets/landing.png)
![Sazumi triage](docs/assets/triagem.png)

## What it does

- **Official channels only.** Instagram and Messenger through the Meta Graph
  API, WhatsApp through the WhatsApp Cloud API. Webhooks need a valid
  `X-Hub-Signature-256` plus a verify token; channel tokens and app secrets are
  AES-256-GCM encrypted at rest and never returned. No token means the channel
  is disconnected and nothing is sent or faked.
- **Rules.** Keyword, intent, menu, business hours, away message, variables
  (`{{nome}}`, `{{marca}}`, `{{canal}}`), hand-off to a person, pause/resume per
  rule and per conversation. A labelled simulation (with a test clock for
  hours) decides without ever sending.
- **AI bound to the base.** With `OPENROUTER_API_KEY`, replies come only from the
  brand's FAQ; no answer calls a person; draft approval is configurable.
- **Triage by channel.** Left column with Instagram / Messenger / WhatsApp,
  connection status and real waiting counts; take over, reply through the
  official API, pause automation, finish and reopen, labels, "why this reply?"
  context, real metrics.
- **Account.** Sign-up, login, logout (HttpOnly scrypt sessions), SMTP recovery
  with a clear error when SMTP is missing, brand logo with magic-byte checks.
- **Billing.** Mercado Pago or Stripe, 1–12 installments, partial payment,
  signed webhooks, receipts, history, cancel an open charge without touching
  confirmed payments. No provider means a clear error, never a fake checkout.
- **Export.** CSV (conversations, messages, rules, base, charges) and an account
  backup JSON — never passwords, sessions, tokens or secrets.
- **Languages.** pt-BR, English, Spanish (flag picker), no native browser UI.

![Rules](docs/assets/regras.png)
![Mobile](docs/assets/mobile.png)

## Stack

SolidJS + Vite + TypeScript, Hono on Node 24, `node:sqlite`. Funnel Display,
Funnel Sans and Spline Sans Mono bundled with Fontsource (OFL); icons from
`lucide-solid` (ISC). No CDN.

## Run it

```bash
npm ci
cp .env.example .env   # set APP_ENCRYPTION_KEY (32+ chars), APP_URL, providers
npm run build
npm start              # http://localhost:8787
```

Production: set `NODE_ENV=production`, an https `APP_URL` (session cookie gets
`Secure`), a persistent `SAZUMI_DB`, and provider keys only through the
environment. `scripts/seed-demo.mjs` refuses to run in production.

## Connect the channels

1. Create a Meta app with Instagram/Messenger and/or WhatsApp Cloud.
2. In Sazumi → Channels, add the account / phone-number ID, official token and
   app secret. The screen shows the webhook path and verify token.
3. Point the Meta webhook to `https://your-host/api/webhooks/meta`
   (WhatsApp: `/api/webhooks/whatsapp`).

## How to test

```bash
npm run check      # typecheck + lint
npm test           # 38 tests (rules, API, integration journey), no network
npm run test:e2e   # 4 Chromium flows with provider doubles (npx playwright install chromium)
npm run screenshots
```

## Docs

[Decisions](docs/decisions.md) · [Security](SECURITY.md) ·
[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) ·
[Português](README.pt-BR.md) · [Español](README.es.md)

MIT © Edson Cantuaria A. Neto

## Ecosystem

Complete on its own. Declared integration, where a real flow exists: a DM
that turns into a qualified lead enters the conversation hub (Ostiva)
(`lead.criado`, `conversa.transferida`) in the single workspace view; other
events go through the signed webhook bus (Nuncia). WhatsApp is a primary
channel alongside Instagram and Messenger. Today the product is connectable
through its HTTP API and channel webhooks; the sibling connector is not
implemented yet and no screen depends on it.
