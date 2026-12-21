import type { Hono } from "hono";
import {
  all,
  type BrandRow, type ChannelRow, type ConversationRow, type FaqRow, type MessageRow,
  type PaymentRow, type RuleRow, type SubscriptionRow,
} from "./db.js";
import { err, ownBrand, requireUser } from "./http.js";

type Cell = string | number | null;
/** CSV seguro para planilha: aspas dobradas e prefixo ' em células que começam com fórmula. */
export function toCsv(header: string[], rows: Cell[][]): string {
  const cell = (v: Cell): string => {
    let text = v === null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return `${[header, ...rows].map((r) => r.map(cell).join(",")).join("\n")}\n`;
}
const csv = (name: string, body: string): Response => new Response(`\uFEFF${body}`, {
  headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${name}.csv"`,
  },
});

function conversationRows(brandId: number): Cell[][] {
  return all<ConversationRow & { kind: string }>(
    `SELECT cv.*, ch.kind AS kind FROM conversations cv JOIN channels ch ON ch.id = cv.channel_id
     WHERE cv.brand_id = ? ORDER BY cv.id`, brandId)
    .map((r) => [r.id, r.kind, r.customer_name || r.external_id, r.state, r.paused, r.labels,
      r.intent, r.last_rule, r.last_at]);
}

export function registerExports(app: Hono): void {
  app.get("/api/brands/:id/export/:what", (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const brand = ownBrand(user, Number(c.req.param("id")));
    if (!brand) return err(c, "not-found", 404);
    const what = c.req.param("what");
    if (what === "conversations.csv") {
      return csv("conversas", toCsv(
        ["id", "canal", "contato", "estado", "pausada", "etiquetas", "intencao", "ultima_regra", "ultima_atividade"],
        conversationRows(brand.id)));
    }
    if (what === "messages.csv") {
      const rows = all<MessageRow & { kind: string }>(
        `SELECT m.*, ch.kind AS kind FROM messages m JOIN conversations cv ON cv.id = m.conversation_id
         JOIN channels ch ON ch.id = cv.channel_id WHERE cv.brand_id = ? ORDER BY m.id`, brand.id);
      return csv("mensagens", toCsv(
        ["id", "conversa", "canal", "direcao", "autor", "texto", "regra", "estado", "data"],
        rows.map((m) => [m.id, m.conversation_id, m.kind, m.direction, m.sender, m.text, m.rule_name, m.status, m.created_at])));
    }
    if (what === "rules.csv") {
      const rows = all<RuleRow>("SELECT * FROM rules WHERE brand_id = ? ORDER BY priority, id", brand.id);
      return csv("regras", toCsv(
        ["id", "nome", "tipo", "gatilho", "resposta", "acao", "canal", "prioridade", "ativa"],
        rows.map((r) => [r.id, r.name, r.kind, r.trigger, r.response, r.action, r.channel_kind, r.priority, r.active])));
    }
    if (what === "faqs.csv") {
      const rows = all<FaqRow>("SELECT * FROM faqs WHERE brand_id = ? ORDER BY id", brand.id);
      return csv("base", toCsv(["id", "pergunta", "resposta"], rows.map((f) => [f.id, f.question, f.answer])));
    }
    if (what === "billing.csv") {
      const rows = all<PaymentRow>("SELECT * FROM payments WHERE user_id = ? ORDER BY id", user.id);
      return csv("cobrancas", toCsv(
        ["id", "assinatura", "estado", "provedor", "valor_centavos", "criada", "paga"],
        rows.map((p) => [p.id, p.subscription_id, p.status, p.provider, p.amount_cents, p.created_at, p.paid_at])));
    }
    return err(c, "not-found", 404);
  });

  // Backup da conta: nunca inclui senha, sessão, token, app secret nem verify token.
  app.get("/api/account/backup", (c) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const brands = all<BrandRow>("SELECT * FROM brands WHERE owner_id = ? ORDER BY id", user.id);
    const backup = {
      app: "sazumi", exportedAt: new Date().toISOString(),
      user: { name: user.name, email: user.email, plan: user.plan, createdAt: user.created_at },
      brands: brands.map((b) => ({
        name: b.name, description: b.description, locale: b.locale,
        hours: JSON.parse(b.hours_json) as unknown, awayMessage: b.away_message, menuMessage: b.menu_message,
        aiApproval: b.ai_approval === 1, aiEnabled: b.ai_enabled === 1, hasLogo: Boolean(b.logo_mime),
        channels: all<ChannelRow>("SELECT * FROM channels WHERE brand_id = ? ORDER BY id", b.id).map((ch) => ({
          kind: ch.kind, externalId: ch.external_id, displayName: ch.display_name, connected: Boolean(ch.token_enc),
        })),
        rules: all<RuleRow>("SELECT * FROM rules WHERE brand_id = ? ORDER BY priority, id", b.id).map((r) => ({
          name: r.name, kind: r.kind, trigger: r.trigger, response: r.response, action: r.action,
          channelKind: r.channel_kind, priority: r.priority, active: r.active === 1,
        })),
        faqs: all<FaqRow>("SELECT * FROM faqs WHERE brand_id = ? ORDER BY id", b.id)
          .map((f) => ({ question: f.question, answer: f.answer })),
        conversations: all<ConversationRow & { kind: string }>(
          `SELECT cv.*, ch.kind AS kind FROM conversations cv JOIN channels ch ON ch.id = cv.channel_id
           WHERE cv.brand_id = ? ORDER BY cv.id`, b.id).map((cv) => ({
          channel: cv.kind, contact: cv.customer_name || cv.external_id, state: cv.state, paused: cv.paused === 1,
          labels: cv.labels, lastRule: cv.last_rule,
          messages: all<MessageRow>("SELECT * FROM messages WHERE conversation_id = ? ORDER BY id", cv.id)
            .map((m) => ({ direction: m.direction, sender: m.sender, text: m.text, rule: m.rule_name, status: m.status, at: m.created_at })),
        })),
      })),
      subscriptions: all<SubscriptionRow>("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id", user.id)
        .map((s) => ({ id: s.id, plan: s.plan, status: s.status, provider: s.provider, installments: s.installments, totalCents: s.total_cents, paidCents: s.paid_cents, createdAt: s.created_at })),
      payments: all<PaymentRow>("SELECT * FROM payments WHERE user_id = ? ORDER BY id", user.id)
        .map((p) => ({ id: p.id, subscriptionId: p.subscription_id, status: p.status, provider: p.provider, amountCents: p.amount_cents, createdAt: p.created_at, paidAt: p.paid_at })),
    };
    return new Response(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="sazumi-backup.json"',
      },
    });
  });
}
