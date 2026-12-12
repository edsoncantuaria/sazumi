export type Locale = "pt-BR" | "en" | "es";
export type ChannelKind = "instagram" | "messenger" | "whatsapp";
export type Intent = "pergunta" | "pedido" | "reclamacao" | "spam" | "saudacao" | "humano" | "outro";

export interface Plan { id: string; priceCents: number; brands: number; channels: number }
export const PLANS: Plan[] = [
  { id: "free", priceCents: 0, brands: 1, channels: 1 },
  { id: "solo", priceCents: 4900, brands: 1, channels: 3 },
  { id: "equipe", priceCents: 12900, brands: 5, channels: 15 },
];
export function planById(id: string): Plan {
  return PLANS.find((p) => p.id === id) ?? (PLANS[0] as Plan);
}
export function clampInstallments(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(12, Math.max(1, Math.round(value)));
}
export function partialAmount(requested: number, remaining: number): number {
  if (!Number.isFinite(requested) || requested <= 0) return remaining;
  return Math.min(remaining, Math.max(100, Math.round(requested)));
}
export function formatMoney(cents: number, locale: Locale): string {
  const tag = locale === "pt-BR" ? "pt-BR" : locale === "es" ? "es-ES" : "en-US";
  return new Intl.NumberFormat(tag, { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

const INTENT_WORDS: Record<Exclude<Intent, "outro">, string[]> = {
  humano: ["atendente", "humano", "pessoa de verdade", "falar com alguem", "human", "agent", "persona real", "asesor"],
  reclamacao: ["reclamacao", "problema", "atraso", "atrasado", "errado", "quebrado", "nunca chegou", "complaint", "broken", "late", "reclamo", "problema con"],
  pedido: ["quero comprar", "comprar", "pedido", "encomenda", "reservar", "agendar", "order", "buy", "quiero comprar", "pedir"],
  pergunta: ["preco", "quanto", "horario", "endereco", "onde", "como", "quando", "entrega", "price", "how much", "where", "cuanto", "donde", "precio"],
  saudacao: ["oi", "ola", "bom dia", "boa tarde", "boa noite", "hello", "hi", "hola", "buenas"],
  spam: ["ganhe dinheiro", "clique aqui", "premio gratis", "free money", "click here", "gana dinero"],
};
export function classifyIntent(text: string): Intent {
  const n = ` ${normalize(text)} `;
  for (const intent of ["spam", "humano", "reclamacao", "pedido", "pergunta", "saudacao"] as const) {
    if (INTENT_WORDS[intent].some((w) => n.includes(w))) return intent;
  }
  if (text.includes("?")) return "pergunta";
  return "outro";
}

export interface RuleLike {
  id: number; name: string; kind: string; trigger: string; response: string;
  action: string; priority: number; active: number; channelKind: string;
}
export function ruleMatches(rule: RuleLike, text: string, channelKind: ChannelKind): boolean {
  if (!rule.active) return false;
  if (rule.channelKind !== "all" && rule.channelKind !== channelKind) return false;
  const n = normalize(text);
  if (rule.kind === "keyword") {
    return rule.trigger.split(",").map((t) => normalize(t)).filter(Boolean)
      .some((t) => n.includes(t));
  }
  if (rule.kind === "intent") return classifyIntent(text) === normalize(rule.trigger);
  if (rule.kind === "menu") {
    const options = rule.trigger.split(",").map((t) => normalize(t)).filter(Boolean);
    return options.length === 0 || options.some((t) => n === t || n.startsWith(`${t} `) || n.startsWith(`${t}.`));
  }
  return false;
}
export function pickRule(rules: RuleLike[], text: string, channelKind: ChannelKind): RuleLike | null {
  const sorted = [...rules].sort((a, b) => a.priority - b.priority || a.id - b.id);
  return sorted.find((r) => ruleMatches(r, text, channelKind)) ?? null;
}
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, key: string) => vars[key] ?? "");
}

export interface Hours { open: string; close: string; days: number[] }
export function parseHours(raw: string): Hours {
  try {
    const parsed = JSON.parse(raw) as Partial<Hours>;
    return {
      open: typeof parsed.open === "string" ? parsed.open : "09:00",
      close: typeof parsed.close === "string" ? parsed.close : "18:00",
      days: Array.isArray(parsed.days) ? parsed.days.filter((d) => typeof d === "number") : [1, 2, 3, 4, 5],
    };
  } catch {
    return { open: "09:00", close: "18:00", days: [1, 2, 3, 4, 5] };
  }
}
function minutes(hhmm: string): number {
  const [h = "0", m = "0"] = hhmm.split(":");
  return Number(h) * 60 + Number(m);
}
export function isOpenNow(hours: Hours, at: Date): boolean {
  if (!hours.days.includes(at.getDay())) return false;
  const now = at.getHours() * 60 + at.getMinutes();
  const open = minutes(hours.open);
  const close = minutes(hours.close);
  if (close <= open) return now >= open || now < close;
  return now >= open && now < close;
}

export function faqMatch(
  faqs: { question: string; answer: string }[], text: string,
): { question: string; answer: string } | null {
  const words = new Set(normalize(text).split(/\W+/).filter((w) => w.length > 3));
  let best: { question: string; answer: string } | null = null;
  let bestScore = 0;
  for (const faq of faqs) {
    const qWords = normalize(faq.question).split(/\W+/).filter((w) => w.length > 3);
    const score = qWords.filter((w) => words.has(w)).length;
    if (score > bestScore) { bestScore = score; best = faq; }
  }
  return bestScore >= 2 ? best : null;
}
