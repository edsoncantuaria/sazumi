import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { createHmac } from "node:crypto";
import { app } from "../server/app.js";

let mock: Server;
const captured: { url: string; body: Record<string, unknown> }[] = [];

beforeAll(async () => {
  mock = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      let body: Record<string, unknown> = {};
      try { body = JSON.parse(raw) as Record<string, unknown>; } catch { body = { raw }; }
      captured.push({ url: req.url ?? "", body });
      res.writeHead(200, { "Content-Type": "application/json" });
      if ((req.url ?? "").includes("chat/completions")) {
        res.end(JSON.stringify({ choices: [{ message: { content: "Abrimos sábado das 9h às 13h." } }] }));
      } else {
        res.end(JSON.stringify({ message_id: "mid.mock" }));
      }
    });
  });
  await new Promise<void>((resolve) => mock.listen(0, "127.0.0.1", resolve));
  const address = mock.address();
  const port = typeof address === "object" && address ? address.port : 0;
  process.env.META_GRAPH_BASE = `http://127.0.0.1:${port}/graph`;
  process.env.OPENROUTER_API_KEY = "test-key";
  process.env.OPENROUTER_BASE_URL = `http://127.0.0.1:${port}/openrouter`;
});
afterAll(() => { mock.close(); });

let cookie = "";
async function call(path: string, init: RequestInit = {}): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await app.request(path, {
    ...init,
    headers: { "Content-Type": "application/json", cookie, ...(init.headers as Record<string, string> | undefined) },
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0] ?? "";
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}
const post = (path: string, body: unknown) =>
  call(path, { method: "POST", body: JSON.stringify(body) });

let brandId = 0;
describe("conta, marca, regras e canais", () => {
  it("cadastra, cria marca com logo válido e recusa imagem falsa", async () => {
    const reg = await post("/api/auth/register",
      { name: "Marina", email: "marina@example.com", password: "senha-forte-1" });
    expect(reg.status).toBe(201);
    const form = new FormData();
    form.set("name", "Padaria Alvorada");
    form.set("menuMessage", "Digite 1 para preços ou 3 para uma pessoa.");
    form.set("awayMessage", "Fora do horário, {{nome}}.");
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    form.set("logo", new File([png], "logo.png", { type: "image/png" }));
    const res = await app.request("/api/brands", { method: "POST", headers: { cookie }, body: form });
    expect(res.status).toBe(201);
    const data = (await res.json()) as { brand: { id: number; hasLogo: boolean } };
    brandId = data.brand.id;
    expect(data.brand.hasLogo).toBe(true);

    const bad = new FormData();
    bad.set("name", "Outra");
    bad.set("logo", new File([new Uint8Array([1, 2, 3])], "x.png", { type: "image/png" }));
    const badRes = await app.request("/api/brands", { method: "POST", headers: { cookie }, body: bad });
    expect(badRes.status).toBe(400);
  });
  it("sem login não lê nada; outro dono não vê a marca", async () => {
    const anon = await app.request(`/api/brands/${brandId}/rules`);
    expect(anon.status).toBe(401);
    const other = await post("/api/auth/register",
      { name: "Outro", email: "outro@example.com", password: "senha-forte-2" });
    expect(other.status).toBe(201);
    const stolen = await call(`/api/brands/${brandId}/rules`);
    expect(stolen.status).toBe(404);
    const back = await post("/api/auth/login", { email: "marina@example.com", password: "senha-forte-1" });
    expect(back.status).toBe(200);
  });
  it("cria regra, faq e canal cifrado; simulação não envia", async () => {
    expect((await post(`/api/brands/${brandId}/rules`, {
      name: "entrega", kind: "keyword", trigger: "entrega, frete",
      response: "A entrega sai por R$ 12, {{nome}}.", action: "reply", priority: 5,
    })).status).toBe(201);
    expect((await post(`/api/brands/${brandId}/faqs`,
      { question: "Vocês abrem sábado?", answer: "Abrimos sábado das 9h às 13h." })).status).toBe(201);
    const channel = await post(`/api/brands/${brandId}/channels`, {
      kind: "instagram", externalId: "ig-1", displayName: "@alvorada",
      token: "graph-token-secreto", appSecret: "app-secret-1", verifyToken: "verify-1",
    });
    expect(channel.status).toBe(201);
    const list = await call(`/api/brands/${brandId}/channels`);
    expect(JSON.stringify(list.data)).not.toContain("graph-token-secreto");
    const before = captured.length;
    const sim = await post(`/api/brands/${brandId}/simulate`,
      { text: "quanto custa a entrega?", channelKind: "instagram" });
    expect(sim.data["simulation"]).toBe(true);
    expect(sim.data["sent"]).toBe(false);
    expect(String(sim.data["text"])).toContain("R$ 12");
    expect(captured.length).toBe(before);
  });
  it("recuperação sem SMTP falha claro", async () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_FROM;
    const res = await post("/api/auth/forgot", { email: "marina@example.com" });
    expect(res.status).toBe(503);
    expect(res.data["error"]).toBe("smtp-not-configured");
  });
});

describe("webhook Meta assinado e triagem", () => {
  async function webhook(payload: unknown, secret = "app-secret-1"): Promise<number> {
    const raw = JSON.stringify(payload);
    const signature = `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`;
    const res = await app.request("/api/webhooks/meta", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hub-signature-256": signature },
      body: raw,
    });
    return res.status;
  }
  const dm = (sender: string, text: string) => ({
    object: "instagram",
    entry: [{ id: "ig-1", messaging: [{ sender: { id: sender }, recipient: { id: "ig-1" }, message: { text } }] }],
  });
  it("rejeita assinatura inválida e verify token errado", async () => {
    expect(await webhook(dm("ana", "oi"), "segredo-errado")).toBe(400);
    const verify = await app.request(
      "/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=verify-1&hub.challenge=42");
    expect(verify.status).toBe(200);
    expect(await verify.text()).toBe("42");
    const badVerify = await app.request(
      "/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42");
    expect(badVerify.status).toBe(403);
  });
  it("DM vira conversa, regra responde pela Graph e selo fica visível", async () => {
    expect(await webhook(dm("ana", "Oi, quanto custa a entrega?"))).toBe(200);
    const sent = captured.filter((c) => c.url.includes("/graph/me/messages"));
    expect(sent.length).toBeGreaterThan(0);
    const convs = await call(`/api/brands/${brandId}/conversations`);
    const list = convs.data["conversations"] as { id: number; lastRule: string; state: string }[];
    expect(list[0]?.lastRule).toBe("entrega");
    expect(list[0]?.state).toBe("bot");
    const detail = await call(`/api/conversations/${list[0]?.id}`);
    const messages = detail.data["messages"] as { sender: string; status: string }[];
    expect(messages.some((m) => m.sender === "bot" && m.status === "sent")).toBe(true);
  });
  it("IA presa à base vira rascunho; aprovação envia; pausa segura a automação", async () => {
    expect(await webhook(dm("bia", "Vocês abrem sábado de manhã?"))).toBe(200);
    const convs = await call(`/api/brands/${brandId}/conversations?q=bia`);
    const list = convs.data["conversations"] as { id: number; state: string }[];
    expect(list[0]?.state).toBe("waiting");
    const detail = await call(`/api/conversations/${list[0]?.id}`);
    const messages = detail.data["messages"] as { id: number; status: string }[];
    const draft = messages.find((m) => m.status === "draft");
    expect(draft).toBeTruthy();
    const approved = await post(`/api/conversations/${list[0]?.id}/approve-draft`,
      { messageId: draft?.id, approve: true });
    expect(approved.status).toBe(200);
    await post(`/api/conversations/${list[0]?.id}/state`, { paused: true });
    const before = captured.length;
    expect(await webhook(dm("bia", "e a entrega?"))).toBe(200);
    expect(captured.length).toBe(before);
    const reply = await post(`/api/conversations/${list[0]?.id}/reply`,
      { text: "Oi, Bia, sou a Marina e assumi por aqui." });
    expect(reply.status).toBe(200);
  });
  it("métricas reais do banco", async () => {
    const metrics = await call(`/api/brands/${brandId}/metrics`);
    const totals = metrics.data["totals"] as { conversations: number; inbound: number };
    expect(totals.conversations).toBe(2);
    expect(totals.inbound).toBe(3);
    expect(Number(metrics.data["automated"])).toBeGreaterThan(0);
    expect(Number(metrics.data["human"])).toBe(1);
  });
  it("cobrança sem provedor falha claro", async () => {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.MERCADO_PAGO_ACCESS_TOKEN;
    const res = await post("/api/billing/checkout", { plan: "solo", provider: "stripe", installments: 3 });
    expect(res.status).toBe(503);
    expect(res.data["error"]).toBe("provider-not-configured");
  });
});
