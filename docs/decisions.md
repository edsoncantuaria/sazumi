# Decisions

- **Official APIs only.** Instagram/Messenger through the Meta Graph API and
  WhatsApp through the WhatsApp Cloud API. No scraping, no personal-account
  automation, nothing against platform terms. Without a configured channel
  token the channel is disconnected and nothing is ever simulated as sent.
- **Signed webhooks.** Every Meta payload must carry a valid
  `X-Hub-Signature-256` for the channel's app secret before anything is
  stored. The simulation screen is the only place a message is evaluated
  without sending, and it is labelled as such.
- **Rules before AI.** Deterministic rules (priority order) decide first.
  The optional OpenRouter layer only answers from the brand's registered FAQ
  base, never invents price or policy, escalates when the base has no
  answer, and can require human approval per draft.
- **Rule stamp.** Every automated message records which rule sent it; the
  triage desk shows that stamp on the conversation. Pausing automation is
  per conversation.
- **Stack.** SolidJS + Vite + TypeScript front end, Hono on Node, `node:sqlite`
  storage, Work Sans. Channel credentials are AES-256-GCM encrypted with
  `APP_ENCRYPTION_KEY`.
- **Identity.** Navy field (#0E1E4A) with contained coral on the landing,
  dense neutral app, conversation trails per channel that become the mobile
  bottom bar, rotated rule seals. No two-column hero, no card grid as the
  main screen, no default sidebar, no purple-blue gradient.
