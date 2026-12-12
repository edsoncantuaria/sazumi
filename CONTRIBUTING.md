# Contributing

Run everything from a clean clone, no secrets and no external network needed
(provider doubles live in `scripts/mock-providers.mjs`):

```bash
npm ci
npm run check
npm test
npm run test:e2e
npm run screenshots
```

Rules of the house: official Meta/WhatsApp APIs only (no scraping, nothing
against platform terms), no native browser UI (own modal/toast/select/file
components), files under 500 lines, no `any`, no `console.log` in `src/` or
`server/`, and every automated reply must carry the stamp of the rule that
sent it.
