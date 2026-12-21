# Decisions

- **Official APIs only.** Instagram/Messenger through the Meta Graph API and
  WhatsApp through the WhatsApp Cloud API. No scraping, no personal-account
  automation. Without a channel token the channel is disconnected and nothing
  is sent or simulated in silence.
- **Signed webhooks.** Every Meta payload needs a valid `X-Hub-Signature-256`
  for the channel's app secret before anything is stored. The rules screen is
  the only place a message is evaluated without sending, labelled as such.
- **Rules before AI.** Deterministic rules (priority order) decide first. The
  optional OpenRouter layer answers only from the brand's FAQ base, never
  invents price or policy, escalates when the base has no answer, and can
  require approval per draft.
- **Rule seal.** Every automated message records the rule that sent it; the
  triage shows it as the only warm accent (amber). Pause is per conversation.
- **Stack.** SolidJS + Vite + TypeScript, Hono on Node 24, `node:sqlite`.
  Channel credentials AES-256-GCM encrypted with `APP_ENCRYPTION_KEY`.
- **Channel is the primary context.** The left column lists Instagram,
  Messenger and WhatsApp with connection status and the real count of
  conversations waiting for a person; the active channel expands a state
  flyout. Destinations (triage, rules, base, channels, brand, numbers,
  subscription) sit below. Mobile uses the standard bottom bar and a
  full-screen conversation with a back button.
- **Identity "central serena".** Light field `#F4F6F8`, pen-blue `#2451C6`
  only for action/active/link, sun-amber `#E8A33D` only for the rule seal.
  Funnel Display / Funnel Sans (max weight 600) / Spline Sans Mono bundled via
  Fontsource (OFL), icons from `lucide-solid` (ISC). Radius max 6px.
- **Concluded conversations reopen** when a new DM arrives; a paused
  conversation never auto-replies, even after reopening.
- **Billing cancel** only affects open (pending/partial) charges; confirmed
  payments stay in the history and keep their receipts.
- **Test clock.** `simulate` accepts `at` (`YYYY-MM-DDTHH:MM`, server time) so
  hours, away message and menu can be checked at any moment.
