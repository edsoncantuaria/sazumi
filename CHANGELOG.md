# Changelog

## 2.0.0 — 2026-12-21

- Product renamed to **Sazumi** (former working name removed from UI, metadata, cookie, database default and docs).
- New identity "central serena": light field, blue-pen action color, amber rule seal, Funnel Display / Funnel Sans / Spline Sans Mono bundled locally, lucide icon set.
- New app navigation: channel column with status and waiting counts, state flyout, destinations, thin top bar with global search; bottom bar with full-screen conversation on mobile.
- New landing: split-word headline, test field that runs the real rule engine on demo rules, three-channel fan proof, scroll-float sections.
- Guided empty state, finish/reopen conversation, rule pause/resume, why-this-rule context, test clock for hours/away/menu.
- Billing: cancel open charge, payment receipt. Export: CSV (conversations, messages, rules, base, charges) and account backup JSON without secrets.
- Session cookie gets `Secure` on https `APP_URL`; seed script refuses production.
- All interface strings in pt-BR/EN/ES; integration journey test and extended e2e.

## 1.0.0 — 2026-12-12

- Triage desk for Instagram, Messenger and WhatsApp DMs through official APIs only, automation rules, FAQ-bound AI replies, owner accounts, subscription billing.
