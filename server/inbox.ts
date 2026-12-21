import type { Hono } from "hono";
import {
  all, nowIso, one, run,
  type ChannelRow, type ConversationRow, type MessageRow,
} from "./db.js";
import { err, jsonBody, ownBrand, rateLimited, requireUser, str } from "./http.js";
import { decide, deliver } from "./engine.js";
import type { ChannelKind } from "../shared/core.js";

function ownConversation(userId: number, id: number): ConversationRow | null {
  return one<ConversationRow>(
    `SELECT cv.* FROM conversations cv JOIN brands b ON b.id = cv.brand_id
     WHERE cv.id = ? AND b.owner_id = ?`, id, userId) ?? null;
}

export function registerInbox(app: Hono): void {
  app.get("/api/brands/:id/conversations", (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const brand = ownBrand(user, Number(c.req.param("id")));
    if (!brand) return err(c, "not-found", 404);
    const channel = c.req.query("channel") ?? "";
    const state = c.req.query("state") ?? "";
    const q = (c.req.query("q") ?? "").toLowerCase();
    const rows = all<ConversationRow & { kind: string; display_name: string }>(
      `SELECT cv.*, ch.kind AS kind, ch.display_name AS display_name
       FROM conversations cv JOIN channels ch ON ch.id = cv.channel_id
       WHERE cv.brand_id = ? ORDER BY cv.last_at DESC LIMIT 200`, brand.id);
    const filtered = rows.filter((r) =>
      (!channel || r.kind === channel)
      && (!state || r.state === state)
      && (!q || r.customer_name.toLowerCase().includes(q) || r.labels.toLowerCase().includes(q)
        || r.external_id.includes(q)));
    return c.json({
      conversations: filtered.map((r) => {
        const last = one<MessageRow>(
          "SELECT * FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1", r.id);
        return {
          id: r.id, channelKind: r.kind, channelName: r.display_name,
          customerName: r.customer_name || r.external_id, externalId: r.external_id,
          state: r.state, paused: r.paused === 1, labels: r.labels, intent: r.intent,
          unread: r.unread, lastRule: r.last_rule, lastAt: r.last_at,
          lastText: last?.text ?? "", lastSender: last?.sender ?? "",
        };
      }),
    });
  });

  app.get("/api/conversations/:id", (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const conv = ownConversation(user.id, Number(c.req.param("id")));
    if (!conv) return err(c, "not-found", 404);
    run("UPDATE conversations SET unread = 0 WHERE id = ?", conv.id);
    const channel = one<ChannelRow>("SELECT * FROM channels WHERE id = ?", conv.channel_id);
    const messages = all<MessageRow>(
      "SELECT * FROM messages WHERE conversation_id = ? ORDER BY id LIMIT 300", conv.id);
    return c.json({
      conversation: {
        id: conv.id, brandId: conv.brand_id, channelKind: channel?.kind ?? "",
        channelConnected: Boolean(channel?.token_enc),
        customerName: conv.customer_name || conv.external_id, externalId: conv.external_id,
        state: conv.state, paused: conv.paused === 1, labels: conv.labels,
        intent: conv.intent, lastRule: conv.last_rule,
      },
      messages: messages.map((m) => ({
        id: m.id, direction: m.direction, sender: m.sender, text: m.text,
        ruleName: m.rule_name, status: m.status, createdAt: m.created_at,
      })),
    });
  });

  app.post("/api/conversations/:id/reply", async (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    if (rateLimited(c, "reply", 60)) return err(c, "rate-limited", 429);
    const conv = ownConversation(user.id, Number(c.req.param("id")));
    if (!conv) return err(c, "not-found", 404);
    const body = await jsonBody(c);
    const text = str(body["text"]);
    if (!text) return err(c, "invalid-fields", 400);
    const channel = one<ChannelRow>("SELECT * FROM channels WHERE id = ?", conv.channel_id) as ChannelRow;
    if (!channel.token_enc) return err(c, "channel-not-configured", 503);
    const sent = await deliver(channel, conv, text, "human", "manual");
    if (!sent.ok) return err(c, "graph-error", 502);
    run("UPDATE conversations SET state = 'human', last_at = ? WHERE id = ?", nowIso(), conv.id);
    return c.json({ ok: true });
  });

  app.post("/api/conversations/:id/state", async (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const conv = ownConversation(user.id, Number(c.req.param("id")));
    if (!conv) return err(c, "not-found", 404);
    const body = await jsonBody(c);
    const state = str(body["state"]);
    if (state && !["bot", "human", "waiting", "closed"].includes(state)) return err(c, "invalid-fields", 400);
    run("UPDATE conversations SET state = ?, paused = ?, labels = ? WHERE id = ?",
      state || conv.state,
      body["paused"] === undefined ? conv.paused : body["paused"] ? 1 : 0,
      body["labels"] === undefined ? conv.labels : str(body["labels"]).slice(0, 200),
      conv.id);
    return c.json({ ok: true });
  });

  app.post("/api/conversations/:id/approve-draft", async (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const conv = ownConversation(user.id, Number(c.req.param("id")));
    if (!conv) return err(c, "not-found", 404);
    const body = await jsonBody(c);
    const draft = one<MessageRow>(
      "SELECT * FROM messages WHERE id = ? AND conversation_id = ? AND status = 'draft'",
      Number(body["messageId"]), conv.id);
    if (!draft) return err(c, "not-found", 404);
    if (body["approve"] === false) {
      run("UPDATE messages SET status = 'discarded' WHERE id = ?", draft.id);
      run("UPDATE conversations SET state = 'human' WHERE id = ?", conv.id);
      return c.json({ ok: true, discarded: true });
    }
    const channel = one<ChannelRow>("SELECT * FROM channels WHERE id = ?", conv.channel_id) as ChannelRow;
    if (!channel.token_enc) return err(c, "channel-not-configured", 503);
    const text = str(body["text"]) || draft.text;
    run("UPDATE messages SET status = 'discarded' WHERE id = ?", draft.id);
    const sent = await deliver(channel, conv, text, "ai", draft.rule_name);
    if (!sent.ok) return err(c, "graph-error", 502);
    run("UPDATE conversations SET state = 'bot', last_at = ? WHERE id = ?", nowIso(), conv.id);
    return c.json({ ok: true });
  });

  app.post("/api/brands/:id/simulate", async (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    if (rateLimited(c, "simulate", 60)) return err(c, "rate-limited", 429);
    const brand = ownBrand(user, Number(c.req.param("id")));
    if (!brand) return err(c, "not-found", 404);
    const body = await jsonBody(c);
    const text = str(body["text"]);
    if (!text) return err(c, "invalid-fields", 400);
    const kind = (["instagram", "messenger", "whatsapp"].includes(str(body["channelKind"]))
      ? str(body["channelKind"]) : "instagram") as ChannelKind;
    // Relógio do teste: "YYYY-MM-DDTHH:MM" lido no fuso do servidor, o mesmo usado nas DMs reais.
    const clock = str(body["at"]);
    const at = clock ? new Date(clock) : new Date();
    if (Number.isNaN(at.getTime())) return err(c, "invalid-fields", 400);
    const decision = await decide(brand, kind, str(body["customerName"]) || "Cliente", text, at);
    return c.json({ simulation: true, sent: false, ...decision });
  });

  app.get("/api/brands/:id/overview", (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const brand = ownBrand(user, Number(c.req.param("id")));
    if (!brand) return err(c, "not-found", 404);
    const rows = all<{ kind: string; connected: number; waiting: number; bot: number; human: number; closed: number }>(
      `SELECT ch.kind AS kind,
        MAX(CASE WHEN ch.token_enc IS NOT NULL THEN 1 ELSE 0 END) AS connected,
        COALESCE(SUM(CASE WHEN cv.state = 'waiting' THEN 1 ELSE 0 END), 0) AS waiting,
        COALESCE(SUM(CASE WHEN cv.state = 'bot' THEN 1 ELSE 0 END), 0) AS bot,
        COALESCE(SUM(CASE WHEN cv.state = 'human' THEN 1 ELSE 0 END), 0) AS human,
        COALESCE(SUM(CASE WHEN cv.state = 'closed' THEN 1 ELSE 0 END), 0) AS closed
       FROM channels ch LEFT JOIN conversations cv ON cv.channel_id = ch.id
       WHERE ch.brand_id = ? GROUP BY ch.kind`, brand.id);
    const count = (table: string): number =>
      one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE brand_id = ?`, brand.id)?.n ?? 0;
    const connected = one<{ n: number }>(
      "SELECT COUNT(*) AS n FROM channels WHERE brand_id = ? AND token_enc IS NOT NULL", brand.id)?.n ?? 0;
    return c.json({
      channels: ["instagram", "messenger", "whatsapp"].map((kind) => {
        const row = rows.find((r) => r.kind === kind);
        return {
          kind, connected: row?.connected === 1, waiting: row?.waiting ?? 0, bot: row?.bot ?? 0,
          human: row?.human ?? 0, closed: row?.closed ?? 0,
        };
      }),
      counts: {
        channels: connected, rules: count("rules"), faqs: count("faqs"), conversations: count("conversations"),
      },
    });
  });

  app.get("/api/brands/:id/metrics", (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const brand = ownBrand(user, Number(c.req.param("id")));
    if (!brand) return err(c, "not-found", 404);
    const byChannel = all<{ kind: string; n: number }>(
      `SELECT ch.kind AS kind, COUNT(*) AS n FROM conversations cv
       JOIN channels ch ON ch.id = cv.channel_id WHERE cv.brand_id = ? GROUP BY ch.kind`, brand.id);
    const byState = all<{ state: string; n: number }>(
      "SELECT state, COUNT(*) AS n FROM conversations WHERE brand_id = ? GROUP BY state", brand.id);
    const bySender = all<{ sender: string; n: number }>(
      `SELECT m.sender AS sender, COUNT(*) AS n FROM messages m
       JOIN conversations cv ON cv.id = m.conversation_id
       WHERE cv.brand_id = ? AND m.direction = 'out' AND m.status = 'sent' GROUP BY m.sender`, brand.id);
    const totals = one<{ conversations: number; inbound: number; outbound: number }>(
      `SELECT (SELECT COUNT(*) FROM conversations WHERE brand_id = ?) AS conversations,
       (SELECT COUNT(*) FROM messages m JOIN conversations cv ON cv.id = m.conversation_id
        WHERE cv.brand_id = ? AND m.direction = 'in') AS inbound,
       (SELECT COUNT(*) FROM messages m JOIN conversations cv ON cv.id = m.conversation_id
        WHERE cv.brand_id = ? AND m.direction = 'out' AND m.status = 'sent') AS outbound`,
      brand.id, brand.id, brand.id);
    const pairs = all<{ in_at: string; out_at: string }>(
      `SELECT m1.created_at AS in_at,
        (SELECT MIN(m2.created_at) FROM messages m2
         WHERE m2.conversation_id = m1.conversation_id AND m2.id > m1.id
           AND m2.direction = 'out' AND m2.status = 'sent') AS out_at
       FROM messages m1 JOIN conversations cv ON cv.id = m1.conversation_id
       WHERE cv.brand_id = ? AND m1.direction = 'in'`, brand.id)
      .filter((p) => p.out_at);
    const avgSeconds = pairs.length
      ? Math.round(pairs.reduce((sum, p) =>
        sum + (Date.parse(p.out_at) - Date.parse(p.in_at)) / 1000, 0) / pairs.length)
      : 0;
    const automated = bySender.filter((s) => s.sender === "bot" || s.sender === "ai")
      .reduce((sum, s) => sum + s.n, 0);
    const human = bySender.filter((s) => s.sender === "human").reduce((sum, s) => sum + s.n, 0);
    return c.json({
      totals, byChannel, byState, bySender, avgResponseSeconds: avgSeconds,
      automated, human,
      automationRate: automated + human > 0 ? Math.round((automated / (automated + human)) * 100) : 0,
    });
  });
}
