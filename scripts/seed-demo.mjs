// Seeds a labelled demo account (recusado em produção) through the real API + signed webhooks,
// for screenshots. Provider doubles must be running (see e2e-server.mjs).
import { createHmac } from "node:crypto";

if (process.env.NODE_ENV === "production") {
  process.stderr.write("seed-demo recusado em produção (NODE_ENV=production).\n");
  process.exit(1);
}
const base = process.env.APP_URL ?? "http://127.0.0.1:8895";
const email = "demo@sazumi.example";
const password = "demo-sazumi-123";
let cookie = "";

async function call(path, init = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", cookie, ...(init.headers ?? {}) },
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(data)}`);
  return data;
}
const post = (path, body) => call(path, { method: "POST", body: JSON.stringify(body) });

try {
  await post("/api/auth/register", { name: "Marina Demo", email, password });
} catch {
  await post("/api/auth/login", { email, password });
}
const { brands } = await call("/api/brands");
let brand = brands[0];
if (!brand) {
  const form = new FormData();
  form.set("name", "Padaria Alvorada (demo)");
  form.set("description", "Pães de fermentação lenta, encomendas pelo direct.");
  form.set("menuMessage", "Oi, {{nome}}! Digite 1 para preços, 2 para horários ou 3 para falar com uma pessoa.");
  form.set("awayMessage", "Oi, {{nome}}! Agora estamos fora do horário da {{marca}}. Deixe sua mensagem que respondo no próximo horário.");
  const res = await fetch(`${base}/api/brands`, { method: "POST", headers: { cookie }, body: form });
  brand = (await res.json()).brand;
  const rules = [
    { name: "preço da entrega", kind: "keyword", trigger: "entrega, frete", response: "Oi, {{nome}}! A entrega da {{marca}} sai por R$ 12 e chega hoje até às 18h.", action: "reply", priority: 5 },
    { name: "pedido", kind: "intent", trigger: "pedido", response: "Anotado, {{nome}}! Me passa o item e a quantidade que confirmo por aqui.", action: "reply", priority: 8 },
    { name: "humano", kind: "intent", trigger: "humano", response: "Já chamei uma pessoa da {{marca}} para continuar com você.", action: "handoff", priority: 2 },
    { name: "menu", kind: "menu", trigger: "1, 2, 3", response: "1) Preços: pão rústico R$ 18. 2) Horários: seg–sáb 8h–19h. 3) Uma pessoa já vem.", action: "reply", priority: 20 },
  ];
  for (const rule of rules) await post(`/api/brands/${brand.id}/rules`, rule);
  const faqs = [
    { question: "Vocês abrem sábado?", answer: "Abrimos sábado das 9h às 13h." },
    { question: "Qual o preço do pão rústico?", answer: "O pão rústico custa R$ 18." },
    { question: "Vocês fazem encomenda para festa?", answer: "Fazemos encomendas com 48h de antecedência." },
  ];
  for (const faq of faqs) await post(`/api/brands/${brand.id}/faqs`, faq);
  const checkout = await post("/api/billing/checkout",
    { plan: "equipe", provider: "stripe", installments: 1 });
  const event = JSON.stringify({
    type: "checkout.session.completed",
    data: { object: { client_reference_id: `sub:${checkout.subscriptionId}`,
      amount_total: checkout.amountCents, payment_status: "paid" } },
  });
  const ts = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", "whsec_e2e").update(`${ts}.${event}`).digest("hex");
  const hook = await fetch(`${base}/api/webhooks/stripe`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "stripe-signature": `t=${ts},v1=${sig}` },
    body: event,
  });
  if (!hook.ok) throw new Error(`stripe webhook: ${hook.status}`);
  await post(`/api/brands/${brand.id}/channels`, {
    kind: "instagram", externalId: "ig-demo-1", displayName: "@padariaalvorada",
    token: "demo-graph-token", appSecret: "demo-app-secret", verifyToken: "sazumi-demo-verify",
  });
  await post(`/api/brands/${brand.id}/channels`, {
    kind: "whatsapp", externalId: "wa-demo-1", displayName: "Padaria Alvorada WA",
    token: "demo-wa-token", appSecret: "demo-app-secret", verifyToken: "sazumi-demo-verify",
  });
  await post(`/api/brands/${brand.id}/channels`, {
    kind: "messenger", externalId: "ms-demo-1", displayName: "Padaria Alvorada",
    token: "demo-ms-token", appSecret: "demo-app-secret", verifyToken: "sazumi-demo-verify",
  });
}

async function webhook(path, payload) {
  const raw = JSON.stringify(payload);
  const signature = `sha256=${createHmac("sha256", "demo-app-secret").update(raw).digest("hex")}`;
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-hub-signature-256": signature },
    body: raw,
  });
  if (!res.ok) throw new Error(`webhook ${path}: ${res.status} ${await res.text()}`);
}
await webhook("/api/webhooks/meta", {
  object: "instagram",
  entry: [{ id: "ig-demo-1", messaging: [
    { sender: { id: "ana.souza" }, recipient: { id: "ig-demo-1" }, message: { text: "Oi! Quanto custa a entrega?" } },
  ] }],
});
await webhook("/api/webhooks/meta", {
  object: "instagram",
  entry: [{ id: "ig-demo-1", messaging: [
    { sender: { id: "beto.lima" }, recipient: { id: "ig-demo-1" }, message: { text: "Quero falar com atendente, meu pedido atrasou" } },
  ] }],
});
await webhook("/api/webhooks/whatsapp", {
  object: "whatsapp_business_account",
  entry: [{ id: "waba-demo", changes: [{ field: "messages", value: {
    metadata: { phone_number_id: "wa-demo-1" },
    contacts: [{ wa_id: "5511999990001", profile: { name: "Clara Demo" } }],
    messages: [{ from: "5511999990001", type: "text", text: { body: "Vocês abrem sábado?" } }],
  } }] }],
});
await webhook("/api/webhooks/meta", {
  object: "page",
  entry: [{ id: "ms-demo-1", messaging: [
    { sender: { id: "duda.melo" }, recipient: { id: "ms-demo-1" }, message: { text: "1" } },
  ] }],
});
process.stdout.write(`seeded brand ${brand.id}\n`);
