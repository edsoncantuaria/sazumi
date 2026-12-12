import type { Context, Hono } from "hono";
import { all, one, type ChannelRow } from "./db.js";
import { err } from "./http.js";
import { decryptSecret, verifyMetaSignature } from "./providers.js";
import { processInbound } from "./engine.js";

interface MessagingEvent {
  sender?: { id?: string }; recipient?: { id?: string };
  message?: { text?: string; is_echo?: boolean };
}
interface MetaEntry {
  id?: string; messaging?: MessagingEvent[];
  changes?: { field?: string; value?: {
    metadata?: { phone_number_id?: string; display_phone_number?: string };
    contacts?: { wa_id?: string; profile?: { name?: string } }[];
    messages?: { from?: string; type?: string; text?: { body?: string } }[];
  } }[];
}

function channelSecret(channel: ChannelRow): string {
  if (channel.app_secret_enc) {
    try { return decryptSecret(channel.app_secret_enc); } catch { return ""; }
  }
  return process.env.META_APP_SECRET ?? "";
}
function findChannel(entryId: string): ChannelRow | null {
  return one<ChannelRow>("SELECT * FROM channels WHERE external_id = ? ORDER BY id DESC LIMIT 1", entryId) ?? null;
}

export function registerMetaWebhooks(app: Hono): void {
  const verify = (c: Context) => {
    const mode = c.req.query("hub.mode");
    const token = c.req.query("hub.verify_token") ?? "";
    const challenge = c.req.query("hub.challenge") ?? "";
    const known = token !== "" && (token === (process.env.META_VERIFY_TOKEN ?? "")
      || Boolean(one("SELECT id FROM channels WHERE verify_token = ?", token)));
    if (mode === "subscribe" && known) return c.text(challenge);
    return err(c, "verify-token-invalid", 403);
  };
  app.get("/api/webhooks/meta", verify);
  app.get("/api/webhooks/whatsapp", verify);

  const receive = async (c: Context) => {
    const raw = await c.req.text();
    let payload: { object?: string; entry?: MetaEntry[] };
    try { payload = JSON.parse(raw) as typeof payload; } catch { return err(c, "payload-invalid", 400); }
    const entries = payload.entry ?? [];
    // Signature must check out against the app secret of a channel in this payload
    // (or META_APP_SECRET) before anything is stored or answered.
    const candidates = new Set<string>();
    for (const entry of entries) {
      const ids = [entry.id ?? ""];
      for (const change of entry.changes ?? []) ids.push(change.value?.metadata?.phone_number_id ?? "");
      for (const id of ids) {
        const channel = id ? findChannel(id) : null;
        if (channel) candidates.add(channelSecret(channel));
      }
    }
    if (process.env.META_APP_SECRET) candidates.add(process.env.META_APP_SECRET);
    const header = c.req.header("x-hub-signature-256");
    const signed = [...candidates].some((secret) => secret && verifyMetaSignature(raw, header, secret));
    if (!signed) return err(c, "signature-invalid", 400);

    for (const entry of entries) {
      for (const event of entry.messaging ?? []) {
        const text = event.message?.text ?? "";
        const senderId = event.sender?.id ?? "";
        if (!text || !senderId || event.message?.is_echo) continue;
        const accountId = event.recipient?.id ?? entry.id ?? "";
        const channel = findChannel(accountId) ?? findChannel(entry.id ?? "");
        if (!channel || channel.kind === "whatsapp") continue;
        await processInbound(channel, senderId, "", text);
      }
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const phoneId = value?.metadata?.phone_number_id ?? "";
        const channel = findChannel(phoneId);
        if (!channel || channel.kind !== "whatsapp") continue;
        const names = new Map((value?.contacts ?? []).map((ct) => [ct.wa_id ?? "", ct.profile?.name ?? ""]));
        for (const message of value?.messages ?? []) {
          const text = message.text?.body ?? "";
          if (!text || !message.from) continue;
          await processInbound(channel, message.from, names.get(message.from) ?? "", text);
        }
      }
    }
    return c.json({ received: true });
  };
  app.post("/api/webhooks/meta", receive);
  app.post("/api/webhooks/whatsapp", receive);
}

export function channelStatusList(brandId: number): ChannelRow[] {
  return all<ChannelRow>("SELECT * FROM channels WHERE brand_id = ? ORDER BY kind, id", brandId);
}
