// Jornada integrada: cada passo usa dado criado no passo anterior, como as telas fazem.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { createHmac } from "node:crypto";
import { app } from "../server/app.js";

let mock: Server;
const sent: { url: string; body: Record<string, unknown> }[] = [];
let mpPayment = { status: "approved", external_reference: "", transaction_amount: 0 };
const graphCalls = () => sent.filter((c) => c.url.includes("/graph/"));

beforeAll(async () => {
  mock = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      let body: Record<string, unknown> = {};
      try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>; } catch { body = {}; }
      const url = req.url ?? "";
      sent.push({ url, body });
      res.writeHead(200, { "Content-Type": "application/json" });
      if (url.includes("chat/completions")) {
        const question = String((body["messages"] as { content: string }[])[1]?.content ?? "");
        res.end(JSON.stringify({ choices: [{ message: { content: question.includes("garantia")
          ? "Não tenho essa informação confirmada; vou chamar uma pessoa da equipe."
          : "O pão custa R$ 18, como está na base." } }] }));
      } else if (url.includes("/mp/checkout/preferences")) {
        res.end(JSON.stringify({ id: "pref-1", init_point: "http://mock/checkout" }));
      } else if (url.includes("/mp/v1/payments/")) {
        res.end(JSON.stringify(mpPayment));
      } else res.end(JSON.stringify({ message_id: "mid.mock" }));
    });
  });
  await new Promise<void>((resolve) => mock.listen(0, "127.0.0.1", resolve));
  const address = mock.address();
  const port = typeof address === "object" && address ? address.port : 0;
  process.env.META_GRAPH_BASE = `http://127.0.0.1:${port}/graph`;
  process.env.OPENROUTER_API_KEY = "test-key";
  process.env.OPENROUTER_BASE_URL = `http://127.0.0.1:${port}/openrouter`;
  process.env.MERCADO_PAGO_ACCESS_TOKEN = "mp-token";
  process.env.MERCADO_PAGO_WEBHOOK_SECRET = "mp-secret";
  process.env.MERCADO_PAGO_API_BASE = `http://127.0.0.1:${port}/mp`;
});
afterAll(() => { mock.close(); });

class Client {
  cookie = "";
  async call(path: string, init: RequestInit = {}) {
    const res = await app.request(path, {
      ...init, headers: { "Content-Type": "application/json", cookie: this.cookie, ...(init.headers as Record<string, string> | undefined) },
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0] ?? "";
    const text = await res.text();
    let data: Record<string, unknown> = {};
    try { data = JSON.parse(text) as Record<string, unknown>; } catch { data = {}; }
    return { status: res.status, data, text, headers: res.headers };
  }
  post = (path: string, body: unknown) => this.call(path, { method: "POST", body: JSON.stringify(body) });
  patch = (path: string, body: unknown) => this.call(path, { method: "PATCH", body: JSON.stringify(body) });
}
const A = new Client();
const B = new Client();
let brandId = 0;
const SECRET = "app-secret-j1";

async function webhook(sender: string, text: string, secret = SECRET): Promise<number> {
  const raw = JSON.stringify({ object: "instagram", entry: [{ id: "ig-j1", messaging: [
    { sender: { id: sender }, recipient: { id: "ig-j1" }, message: { text } }] }] });
  const sig = `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`;
  const res = await app.request("/api/webhooks/meta", {
    method: "POST", headers: { "Content-Type": "application/json", "x-hub-signature-256": sig }, body: raw });
  return res.status;
}
async function conv(name: string) {
  const r = await A.call(`/api/brands/${brandId}/conversations?q=${name}`);
  return (r.data["conversations"] as { id: number; state: string; lastRule: string; paused: boolean; channelKind: string }[])[0];
}
async function overview() {
  return (await A.call(`/api/brands/${brandId}/overview`)).data as {
    channels: { kind: string; connected: boolean; waiting: number }[];
    counts: { channels: number; rules: number; faqs: number; conversations: number };
  };
}

describe("jornada: onboarding vazio → canal → regra → base", () => {
  it("conta nova nasce vazia e o onboarding reflete dado real", async () => {
    expect((await A.post("/api/auth/register", { name: "Dona J", email: "j@example.com", password: "senha-forte-j" })).status).toBe(201);
    const form = new FormData();
    form.set("name", "Padaria Alvorada");
    form.set("menuMessage", "Digite 1 para preços, {{nome}}.");
    form.set("awayMessage", "Fora do horário, {{nome}}.");
    const res = await app.request("/api/brands", { method: "POST", headers: { cookie: A.cookie }, body: form });
    brandId = ((await res.json()) as { brand: { id: number } }).brand.id;
    const o = await overview();
    expect(o.counts).toEqual({ channels: 0, rules: 0, faqs: 0, conversations: 0 });
    expect(o.channels.every((c) => !c.connected)).toBe(true);
  });
  it("sem canal conectado nada é enviado nem simulado em silêncio", async () => {
    const before = graphCalls().length;
    const sim = await A.post(`/api/brands/${brandId}/simulate`, { text: "oi" });
    expect(sim.data["sent"]).toBe(false);
    expect(graphCalls().length).toBe(before);
  });
  it("canal conectado aparece na visão geral e no filtro da triagem", async () => {
    const ch = await A.post(`/api/brands/${brandId}/channels`, {
      kind: "instagram", externalId: "ig-j1", displayName: "@alvorada",
      token: "graph-token-j1", appSecret: SECRET, verifyToken: "verify-j1" });
    expect(ch.status).toBe(201);
    const o = await overview();
    expect(o.counts.channels).toBe(1);
    expect(o.channels.find((c) => c.kind === "instagram")?.connected).toBe(true);
    expect(o.channels.find((c) => c.kind === "whatsapp")?.connected).toBe(false);
  });
  it("regra criada decide a simulação, com relógio do teste para horário e menu", async () => {
    const rule = await A.post(`/api/brands/${brandId}/rules`, {
      name: "entrega", kind: "keyword", trigger: "entrega, frete", response: "R$ 12, {{nome}}.", action: "reply", priority: 5 });
    expect(rule.status).toBe(201);
    expect((await overview()).counts.rules).toBe(1);
    const sim = await A.post(`/api/brands/${brandId}/simulate`, { text: "qual o frete?", customerName: "Ana" });
    expect(sim.data["ruleName"]).toBe("entrega");
    expect(sim.data["text"]).toBe("R$ 12, Ana.");
    const closed = await A.post(`/api/brands/${brandId}/simulate`, { text: "bom dia", at: "2026-12-27T03:00" });
    expect(closed.data["action"]).toBe("away");
    const open = await A.post(`/api/brands/${brandId}/simulate`, { text: "bom dia", at: "2026-12-23T10:00" });
    expect(open.data["action"]).toBe("menu");
    expect((await A.post(`/api/brands/${brandId}/simulate`, { text: "x", at: "lixo" })).status).toBe(400);
  });
});

describe("jornada: operação pela fila", () => {
  it("DM assinada vira conversa, regra responde e a fila filtra por canal", async () => {
    expect(await webhook("ana", "quanto custa o frete?")).toBe(200);
    const c = await conv("ana");
    expect(c?.lastRule).toBe("entrega");
    expect(c?.state).toBe("bot");
    const byChannel = await A.call(`/api/brands/${brandId}/conversations?channel=whatsapp`);
    expect((byChannel.data["conversations"] as unknown[]).length).toBe(0);
    expect(await webhook("ana", "quanto custa o frete?", "segredo-errado")).toBe(400);
  });
  it("pausar a regra tira o selo; retomar devolve (PATCH parcial preserva o gatilho)", async () => {
    const list = await A.call(`/api/brands/${brandId}/rules`);
    const ruleId = (list.data["rules"] as { id: number }[])[0]?.id;
    expect((await A.patch(`/api/rules/${ruleId}`, { active: false })).status).toBe(200);
    await webhook("bia", "e o frete?");
    expect((await conv("bia"))?.lastRule).not.toBe("entrega");
    expect((await A.patch(`/api/rules/${ruleId}`, { active: true })).status).toBe(200);
    const again = (await A.call(`/api/brands/${brandId}/rules`)).data["rules"] as { trigger: string; response: string; active: boolean }[];
    expect(again[0]).toMatchObject({ trigger: "entrega, frete", response: "R$ 12, {{nome}}.", active: true });
    await webhook("bia", "e o frete?");
    expect((await conv("bia"))?.lastRule).toBe("entrega");
  });
  it("pausar a conversa para de responder; retomar volta", async () => {
    const c = await conv("ana");
    await A.post(`/api/conversations/${c?.id}/state`, { paused: true });
    const before = graphCalls().length;
    await webhook("ana", "frete?");
    expect(graphCalls().length).toBe(before);
    expect((await conv("ana"))?.state).toBe("waiting");
    await A.post(`/api/conversations/${c?.id}/state`, { paused: false, state: "bot" });
    await webhook("ana", "frete?");
    expect(graphCalls().length).toBe(before + 1);
  });
  it("transferir, responder manual, concluir e reabrir por nova DM", async () => {
    await webhook("caio", "quero falar com atendente");
    const c = await conv("caio");
    expect(c?.state).toBe("waiting");
    expect((await overview()).channels.find((x) => x.kind === "instagram")?.waiting).toBe(1);
    expect((await A.post(`/api/conversations/${c?.id}/reply`, { text: "Oi, Caio!" })).status).toBe(200);
    expect((await conv("caio"))?.state).toBe("human");
    await A.post(`/api/conversations/${c?.id}/state`, { state: "closed" });
    expect((await conv("caio"))?.state).toBe("closed");
    await webhook("caio", "frete?");
    expect((await conv("caio"))?.state).toBe("bot");
    expect((await conv("caio"))?.lastRule).toBe("entrega");
  });
  it("base criada alimenta a IA presa; sem resposta chama pessoa sem inventar", async () => {
    await A.post(`/api/brands/${brandId}/faqs`, { question: "Qual o preço do pão rústico?", answer: "O pão rústico custa R$ 18." });
    expect((await overview()).counts.faqs).toBe(1);
    await webhook("duda", "Qual o preço do pão rústico hoje?");
    const d = await conv("duda");
    expect(d?.state).toBe("waiting");
    const detail = await A.call(`/api/conversations/${d?.id}`);
    expect((detail.data["messages"] as { status: string }[]).some((m) => m.status === "draft")).toBe(true);
    await webhook("edu", "tem garantia no pão rústico preço?");
    const e = await conv("edu");
    expect(e?.lastRule).toBe("ia-base");
    const msgs = (await A.call(`/api/conversations/${e?.id}`)).data["messages"] as { status: string; text: string }[];
    expect(msgs.some((m) => m.status === "draft")).toBe(false);
    expect(msgs.some((m) => m.status === "sent" && m.text.includes("chamar uma pessoa"))).toBe(true);
    expect(msgs.some((m) => m.text.includes("R$ 18"))).toBe(false);
    expect(e?.state).toBe("waiting");
  });
});

describe("jornada: cobrança", () => {
  it("parcial 1-12x, webhook recusa assinatura inválida, recibo e cancelamento preservam o pago", async () => {
    const checkout = await A.post("/api/billing/checkout", { plan: "solo", provider: "mercadopago", installments: 3, amountCents: 2000 });
    expect(checkout.status).toBe(200);
    const subId = checkout.data["subscriptionId"] as number;
    mpPayment = { status: "approved", external_reference: `sub:${subId}`, transaction_amount: 20 };
    const hook = (sig: string) => app.request("/api/webhooks/mercadopago", {
      method: "POST", headers: { "Content-Type": "application/json", "x-signature": sig, "x-request-id": "r1" },
      body: JSON.stringify({ data: { id: "pay-1" } }) });
    expect((await hook("ts=1,v1=deadbeef")).status).toBe(400);
    const ts = "1700000000";
    const v1 = createHmac("sha256", "mp-secret").update(`id:pay-1;request-id:r1;ts:${ts};`).digest("hex");
    expect((await hook(`ts=${ts},v1=${v1}`)).status).toBe(200);
    const bill = (await A.call("/api/billing")).data as {
      subscriptions: { id: number; status: string; paidCents: number }[]; payments: { id: number; status: string }[] };
    expect(bill.subscriptions[0]).toMatchObject({ status: "partial", paidCents: 2000 });
    const paid = bill.payments.find((p) => p.status === "paid");
    const receipt = await A.call(`/api/billing/payments/${paid?.id}/receipt`);
    expect(receipt.status).toBe(200);
    expect(String((receipt.data["receipt"] as { number: string }).number)).toMatch(/^SZ-\d{6}$/);
    expect((await A.post(`/api/billing/subscriptions/${subId}/cancel`, {})).status).toBe(200);
    const after = (await A.call("/api/billing")).data as {
      subscriptions: { status: string; paidCents: number }[]; payments: { status: string }[] };
    expect(after.subscriptions[0]).toMatchObject({ status: "canceled", paidCents: 2000 });
    expect(after.payments.some((p) => p.status === "paid")).toBe(true);
    expect((await A.post(`/api/billing/subscriptions/${subId}/cancel`, {})).status).toBe(400);
  });
  it("provedor não configurado dá erro claro, nunca checkout falso", async () => {
    delete process.env.MERCADO_PAGO_ACCESS_TOKEN;
    const res = await A.post("/api/billing/checkout", { plan: "solo", provider: "mercadopago" });
    expect(res.status).toBe(503);
    expect(res.data["error"]).toBe("provider-not-configured");
  });
});

describe("jornada: exportação, isolamento e sessão", () => {
  it("CSV e backup saem sem senha, sessão, token nem secret", async () => {
    const csv = await A.call(`/api/brands/${brandId}/export/conversations.csv`);
    expect(csv.status).toBe(200);
    expect(csv.headers.get("content-type")).toContain("text/csv");
    expect(csv.text).toContain("ana");
    expect((await A.call(`/api/brands/${brandId}/export/rules.csv`)).text).toContain("entrega");
    const backup = await A.call("/api/account/backup");
    expect(backup.status).toBe(200);
    for (const secret of ["graph-token-j1", SECRET, "verify-j1", "pass_hash", "senha-forte-j", "sazumi_session"]) {
      expect(backup.text).not.toContain(secret);
    }
    expect(backup.text).toContain("Padaria Alvorada");
    const list = await A.call(`/api/brands/${brandId}/channels`);
    expect(list.text).not.toContain("graph-token-j1");
  });
  it("outra conta não lê nem altera recurso alheio", async () => {
    await B.post("/api/auth/register", { name: "Outro", email: "o@example.com", password: "senha-forte-o" });
    const c = await conv("ana");
    expect((await B.call(`/api/brands/${brandId}/export/conversations.csv`)).status).toBe(404);
    expect((await B.call(`/api/conversations/${c?.id}`)).status).toBe(404);
    expect((await B.post(`/api/conversations/${c?.id}/state`, { state: "closed" })).status).toBe(404);
    expect((await B.call(`/api/brands/${brandId}/overview`)).status).toBe(404);
    expect((await B.call("/api/account/backup")).text).not.toContain("Padaria Alvorada");
    expect((await new Client().call("/api/account/backup")).status).toBe(401);
  });
  it("relogar persiste dados; cookie ganha Secure em https", async () => {
    await A.post("/api/auth/logout", {});
    expect((await A.call("/api/brands")).status).toBe(401);
    process.env.APP_URL = "https://app.example.com";
    const login = await A.post("/api/auth/login", { email: "j@example.com", password: "senha-forte-j" });
    expect(login.headers.get("set-cookie")).toContain("Secure");
    expect(login.headers.get("set-cookie")).toContain("sazumi_session=");
    process.env.APP_URL = "http://127.0.0.1:8895";
    const brands = (await A.call("/api/brands")).data["brands"] as { name: string }[];
    expect(brands[0]?.name).toBe("Padaria Alvorada");
  });
  it("canal desconectado: resposta manual falha clara e nada é enviado", async () => {
    const channels = (await A.call(`/api/brands/${brandId}/channels`)).data["channels"] as { id: number }[];
    await A.call(`/api/channels/${channels[0]?.id}`, { method: "DELETE" });
    const c = await conv("ana");
    const before = graphCalls().length;
    const reply = await A.post(`/api/conversations/${c?.id}/reply`, { text: "oi" });
    expect(reply.status).toBe(503);
    expect(reply.data["error"]).toBe("channel-not-configured");
    expect(await webhook("zed", "oi")).toBe(400);
    expect(graphCalls().length).toBe(before);
    expect((await overview()).channels.find((x) => x.kind === "instagram")?.connected).toBe(false);
  });
});
