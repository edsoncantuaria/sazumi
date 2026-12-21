# Contributing

Everything runs from a clean clone with no secrets and no external network
(provider doubles live in `scripts/mock-providers.mjs`):

```bash
npm ci
npm run check
npm test
npm run test:e2e      # needs: npx playwright install chromium
npm run screenshots   # regenerates docs/assets and capturas/
```

House rules: official Meta/WhatsApp APIs only (no scraping, nothing against
platform terms), no native browser UI (own modal, toast, select and file
components), UI icons only from `lucide-solid`, production files under 500
lines, no `any`, no `console.log` in `src/` or `server/`, every automated reply
carries the stamp of the rule that sent it, and all interface text exists in
pt-BR, English and Spanish (`src/i18n.*.ts`, enforced by a test).
