# Security

- Channel tokens and Meta app secrets are encrypted at rest with AES-256-GCM
  (`APP_ENCRYPTION_KEY`, 32+ chars) and never returned to the browser.
- Meta webhooks are accepted only with a valid `X-Hub-Signature-256` HMAC
  against the channel app secret (or `META_APP_SECRET`); the verify token is
  checked on subscription.
- Stripe and Mercado Pago webhooks are signature-verified before any
  subscription state changes.
- Passwords use scrypt; sessions are HttpOnly cookies (`Secure` when `APP_URL` is https); recovery tokens are
  single-use, expire in one hour and are only delivered by SMTP email.
- Authorization is per owner on every brand, channel, rule, FAQ and
  conversation route. Rate limits guard auth, checkout, simulation and reply.
- Exports (CSV and account backup) never include passwords, sessions, tokens, app secrets or verify tokens.
- `scripts/seed-demo.mjs` refuses to run with `NODE_ENV=production`.
- No scraping and no automation outside the official Instagram, Messenger
  and WhatsApp Cloud APIs.

Report issues privately to the repository owner instead of opening a public
issue with details.
