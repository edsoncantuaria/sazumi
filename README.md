# Rivta

I answer my Instagram, Messenger and WhatsApp DMs without losing control:
official APIs only, my own rules, and a triage desk where every conversation
carries the stamp of the rule that replied.

![Rivta landing](docs/assets/landing.png)
![Rivta triage desk](docs/assets/triagem.png)

## What it does

- **Channels (official only):** Instagram and Messenger through the Meta
  Graph API, WhatsApp through the WhatsApp Cloud API. Webhooks are verified
  with `X-Hub-Signature-256` and a verify token; channel tokens and app
  secrets are AES-256-GCM encrypted at rest. No scraping, no personal-account
  automation. Without a token the channel is disconnected and nothing is
  sent or faked.
- **Rules:** keyword, intent (question/order/complaint/spam/human), menu
  options, business hours, away message, template variables
  (`{{nome}}`, `{{marca}}`, `{{canal}}`), human handoff and per-conversation
  pause. I test a rule against a typed message in a labelled simulation that
  never sends.
- **AI bound to my base:** with `OPENROUTER_API_KEY`, replies come only from
  the brand's registered FAQ. No base answer means escalation to a person —
  price and policy are never invented. Draft approval is configurable.
- **Triage desk:** conversations per channel trail, state
  (automation/waiting/human), rule stamp, labels, search, manual replies
  through the official API, and real metrics from the database (volume,
  response time, automation vs human).
- **Accounts & brand:** sign-up/login/logout with HttpOnly sessions and
  scrypt, SMTP password recovery with a clear error when SMTP is missing,
  brand logo upload with magic-byte validation, preview/replace/remove.
- **Billing:** Mercado Pago or Stripe subscription, 1–12 installments and
  partial payment (part now, rest later), signed webhooks, receipts and
  history. No provider configured means a clear error, never a fake checkout.
- **Languages:** pt-BR, English and Spanish, first-person copy, own
  modal/toast/select/file components (no native browser UI).

![Rules](docs/assets/regras.png)
![Mobile](docs/assets/mobile.png)

## Stack

SolidJS + Vite + TypeScript, Hono on Node 24, `node:sqlite`, Work Sans.
Identity: deep navy field (#0E1E4A) with contained coral, dense neutral app,
channel trails that become the mobile bottom bar, rotated rule seals.

## Run it

```bash
npm ci
cp .env.example .env   # fill APP_ENCRYPTION_KEY (32+ chars) and providers
npm run build
npm start              # http://localhost:8787
```

Development: `npm run dev` (Vite) plus `npm start` for the API.

## Configure the channels

1. Create a Meta app with Instagram/Messenger and/or WhatsApp Cloud products.
2. In Rivta, connect each channel with its account/phone-number ID, official
   token and app secret. Rivta shows the webhook path and verify token.
3. Point the Meta webhook to `https://your-host/api/webhooks/meta`
   (WhatsApp: `/api/webhooks/whatsapp`) with that verify token.
4. Sending uses `POST /me/messages` (Instagram/Messenger) and
   `POST /{phone-number-id}/messages` (WhatsApp) on the Graph API.

Optional env: `OPENROUTER_API_KEY`/`OPENROUTER_MODEL`, `SMTP_*` for recovery
email, `STRIPE_*` or `MERCADO_PAGO_*` for billing. See `.env.example`.

## Verify

```bash
npm run check      # typecheck + lint
npm test           # unit + API tests with provider doubles, no network
npm run test:e2e   # full flow in Chromium with doubles
npm run screenshots
```

## Docs

- [Decisions](docs/decisions.md) · [Security](SECURITY.md) ·
  [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)
- Português: [README.pt-BR.md](README.pt-BR.md) · Español:
  [README.es.md](README.es.md)

MIT © Edson Cantuaria A. Neto
