import {
  all, nowIso, one, run,
  type BrandRow, type ChannelRow, type ConversationRow, type FaqRow, type RuleRow,
} from "./db.js";
import {
  classifyIntent, faqMatch, isOpenNow, parseHours, pickRule, renderTemplate,
  type ChannelKind, type RuleLike,
} from "../shared/core.js";
import { askOpenRouter, decryptSecret, openRouterConfigured, sendChannelMessage } from "./providers.js";

export interface Decision {
  action: "reply" | "handoff" | "menu" | "away" | "ai" | "faq" | "none";
  text: string; ruleName: string; intent: string; needsApproval: boolean;
}

function ruleLikes(brandId: number): RuleLike[] {
  return all<RuleRow>("SELECT * FROM rules WHERE brand_id = ? AND active = 1", brandId)
    .map((r) => ({
      id: r.id, name: r.name, kind: r.kind, trigger: r.trigger, response: r.response,
      action: r.action, priority: r.priority, active: r.active, channelKind: r.channel_kind,
    }));
}

export async function decide(
  brand: BrandRow, channelKind: ChannelKind, customerName: string, text: string,
  at: Date = new Date(),
): Promise<Decision> {
  const intent = classifyIntent(text);
  const vars = { nome: customerName || "tudo bem", marca: brand.name, canal: channelKind };
  const rule = pickRule(ruleLikes(brand.id), text, channelKind);
  if (rule) {
    const action = rule.action === "handoff" ? "handoff" : rule.action === "menu" ? "menu" : "reply";
    return {
      action, ruleName: rule.name, intent, needsApproval: false,
      text: renderTemplate(rule.response || brand.menu_message, vars),
    };
  }
  if (intent === "spam") return { action: "none", text: "", ruleName: "spam", intent, needsApproval: false };
  if (intent === "humano") {
    return {
      action: "handoff", ruleName: "humano", intent, needsApproval: false,
      text: renderTemplate("{{nome}}, já chamei uma pessoa da {{marca}} para continuar com você por aqui.", vars),
    };
  }
  const faqs = all<FaqRow>("SELECT * FROM faqs WHERE brand_id = ?", brand.id);
  const faq = faqMatch(faqs, text);
  if (faq && !(brand.ai_enabled && openRouterConfigured())) {
    return { action: "faq", text: faq.answer, ruleName: "base", intent, needsApproval: false };
  }
  if (brand.ai_enabled && openRouterConfigured() && faqs.length > 0) {
    const base = faqs.map((f) => `P: ${f.question}\nR: ${f.answer}`).join("\n\n");
    const system = `Você responde DMs da marca ${brand.name} usando SOMENTE a base abaixo. `
      + "Nunca invente preço, prazo, política ou disponibilidade. Se a base não responder, diga exatamente: "
      + '"Não tenho essa informação confirmada; vou chamar uma pessoa da equipe." '
      + `Responda curto, no idioma da mensagem.\n\nBase:\n${base}`;
    try {
      const answer = await askOpenRouter(system, text);
      const unknown = answer.includes("Não tenho essa informação confirmada");
      return {
        action: unknown ? "handoff" : "ai", text: answer, ruleName: "ia-base", intent,
        needsApproval: brand.ai_approval === 1 && !unknown,
      };
    } catch {
      if (faq) return { action: "faq", text: faq.answer, ruleName: "base", intent, needsApproval: false };
    }
  }
  if (!isOpenNow(parseHours(brand.hours_json), at) && brand.away_message) {
    return { action: "away", text: renderTemplate(brand.away_message, vars), ruleName: "ausencia", intent, needsApproval: false };
  }
  if (brand.menu_message) {
    return { action: "menu", text: renderTemplate(brand.menu_message, vars), ruleName: "menu", intent, needsApproval: false };
  }
  return { action: "handoff", text: "", ruleName: "sem-regra", intent, needsApproval: false };
}

export async function deliver(
  channel: ChannelRow, conversation: ConversationRow, text: string,
  sender: string, ruleName: string,
): Promise<{ ok: boolean; error: string }> {
  if (!channel.token_enc) {
    run(`INSERT INTO messages (conversation_id, direction, sender, text, rule_name, status, created_at)
      VALUES (?, 'out', ?, ?, ?, 'failed', ?)`, conversation.id, sender, text, ruleName, nowIso());
    run("UPDATE channels SET status = 'disconnected', last_error = 'channel-not-configured' WHERE id = ?", channel.id);
    return { ok: false, error: "channel-not-configured" };
  }
  try {
    const token = decryptSecret(channel.token_enc);
    await sendChannelMessage(channel.kind as ChannelKind, channel.external_id, token, conversation.external_id, text);
    run(`INSERT INTO messages (conversation_id, direction, sender, text, rule_name, status, created_at)
      VALUES (?, 'out', ?, ?, ?, 'sent', ?)`, conversation.id, sender, text, ruleName, nowIso());
    run("UPDATE channels SET status = 'connected', last_error = '' WHERE id = ?", channel.id);
    return { ok: true, error: "" };
  } catch (e) {
    const message = e instanceof Error ? e.message : "graph-error";
    run(`INSERT INTO messages (conversation_id, direction, sender, text, rule_name, status, created_at)
      VALUES (?, 'out', ?, ?, ?, 'failed', ?)`, conversation.id, sender, text, ruleName, nowIso());
    run("UPDATE channels SET last_error = ? WHERE id = ?", message.slice(0, 200), channel.id);
    return { ok: false, error: message };
  }
}

export async function processInbound(
  channel: ChannelRow, externalId: string, customerName: string, text: string,
): Promise<ConversationRow> {
  const brand = one<BrandRow>("SELECT * FROM brands WHERE id = ?", channel.brand_id) as BrandRow;
  let conv = one<ConversationRow>(
    "SELECT * FROM conversations WHERE channel_id = ? AND external_id = ?", channel.id, externalId);
  if (!conv) {
    const id = run(`INSERT INTO conversations
      (brand_id, channel_id, external_id, customer_name, last_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)`, brand.id, channel.id, externalId, customerName, nowIso(), nowIso());
    conv = one<ConversationRow>("SELECT * FROM conversations WHERE id = ?", id) as ConversationRow;
  }
  const intent = classifyIntent(text);
  run(`INSERT INTO messages (conversation_id, direction, sender, text, created_at)
    VALUES (?, 'in', 'customer', ?, ?)`, conv.id, text, nowIso());
  run(`UPDATE conversations SET customer_name = CASE WHEN ? <> '' THEN ? ELSE customer_name END,
    intent = ?, unread = unread + 1, last_at = ? WHERE id = ?`,
    customerName, customerName, intent, nowIso(), conv.id);
  conv = one<ConversationRow>("SELECT * FROM conversations WHERE id = ?", conv.id) as ConversationRow;

  // Mensagem nova numa conversa concluída reabre o atendimento.
  if (conv.state === "closed") {
    run("UPDATE conversations SET state = 'bot' WHERE id = ?", conv.id);
    conv = one<ConversationRow>("SELECT * FROM conversations WHERE id = ?", conv.id) as ConversationRow;
  }
  if (conv.paused === 1 || conv.state === "human") {
    run("UPDATE conversations SET state = 'waiting' WHERE id = ?", conv.id);
    return one<ConversationRow>("SELECT * FROM conversations WHERE id = ?", conv.id) as ConversationRow;
  }
  const decision = await decide(brand, channel.kind as ChannelKind, conv.customer_name, text);
  run("UPDATE conversations SET last_rule = ? WHERE id = ?", decision.ruleName, conv.id);
  if (decision.action === "none") {
    run("UPDATE conversations SET state = 'bot' WHERE id = ?", conv.id);
  } else if (decision.needsApproval && decision.text) {
    run(`INSERT INTO messages (conversation_id, direction, sender, text, rule_name, status, created_at)
      VALUES (?, 'out', 'ai', ?, ?, 'draft', ?)`, conv.id, decision.text, decision.ruleName, nowIso());
    run("UPDATE conversations SET state = 'waiting' WHERE id = ?", conv.id);
  } else if (decision.text) {
    const sender = decision.action === "ai" ? "ai" : "bot";
    const sent = await deliver(channel, conv, decision.text, sender, decision.ruleName);
    const state = decision.action === "handoff" || !sent.ok ? "waiting" : "bot";
    run("UPDATE conversations SET state = ? WHERE id = ?", state, conv.id);
  } else {
    run("UPDATE conversations SET state = 'waiting' WHERE id = ?", conv.id);
  }
  return one<ConversationRow>("SELECT * FROM conversations WHERE id = ?", conv.id) as ConversationRow;
}
