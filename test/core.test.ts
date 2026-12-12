import { describe, expect, it } from "vitest";
import {
  classifyIntent, clampInstallments, faqMatch, isOpenNow, partialAmount,
  pickRule, renderTemplate, type RuleLike,
} from "../shared/core.js";
import {
  decryptSecret, encryptSecret, signMetaBody, verifyMetaSignature,
  verifyMercadoPagoSignature, verifyStripeSignature,
} from "../server/providers.js";
import { createHmac } from "node:crypto";

const rule = (over: Partial<RuleLike>): RuleLike => ({
  id: 1, name: "r", kind: "keyword", trigger: "entrega", response: "ok",
  action: "reply", priority: 10, active: 1, channelKind: "all", ...over,
});

describe("classifyIntent", () => {
  it("classifica pergunta, pedido, reclamação, spam, humano e saudação", () => {
    expect(classifyIntent("Quanto custa?")).toBe("pergunta");
    expect(classifyIntent("Quero comprar dois")).toBe("pedido");
    expect(classifyIntent("Meu pedido atrasou, problema sério")).toBe("reclamacao");
    expect(classifyIntent("Ganhe dinheiro, clique aqui")).toBe("spam");
    expect(classifyIntent("Quero falar com atendente")).toBe("humano");
    expect(classifyIntent("Olá, bom dia")).toBe("saudacao");
    expect(classifyIntent("xyz")).toBe("outro");
  });
});

describe("pickRule", () => {
  it("respeita prioridade, canal, ativo e tipo", () => {
    const rules = [
      rule({ id: 1, name: "geral", priority: 10 }),
      rule({ id: 2, name: "wa", priority: 5, channelKind: "whatsapp" }),
      rule({ id: 3, name: "off", priority: 1, active: 0 }),
    ];
    expect(pickRule(rules, "custa a entrega?", "instagram")?.name).toBe("geral");
    expect(pickRule(rules, "custa a entrega?", "whatsapp")?.name).toBe("wa");
    expect(pickRule(rules, "outra coisa", "instagram")).toBeNull();
  });
  it("menu casa a opção digitada e intenção casa a classe", () => {
    const menu = rule({ kind: "menu", trigger: "1, 2, 3" });
    expect(pickRule([menu], "2", "instagram")).not.toBeNull();
    expect(pickRule([menu], "quero o 2", "instagram")).toBeNull();
    const intent = rule({ kind: "intent", trigger: "pedido" });
    expect(pickRule([intent], "quero comprar", "messenger")).not.toBeNull();
  });
});

describe("template, horário, faq e dinheiro", () => {
  it("renderiza variáveis e some com desconhecidas", () => {
    expect(renderTemplate("Oi {{nome}} da {{marca}} {{x}}", { nome: "Ana", marca: "Trilha" }))
      .toBe("Oi Ana da Trilha ");
  });
  it("horário comercial e virada de meia-noite", () => {
    const hours = { open: "09:00", close: "18:00", days: [1, 2, 3, 4, 5] };
    expect(isOpenNow(hours, new Date(2026, 11, 14, 10, 0))).toBe(true); // segunda
    expect(isOpenNow(hours, new Date(2026, 11, 14, 20, 0))).toBe(false);
    expect(isOpenNow(hours, new Date(2026, 11, 13, 10, 0))).toBe(false); // domingo
    const night = { open: "18:00", close: "02:00", days: [5] };
    expect(isOpenNow(night, new Date(2026, 11, 18, 23, 0))).toBe(true); // sexta
  });
  it("faq exige sobreposição real", () => {
    const faqs = [{ question: "Vocês abrem sábado?", answer: "9h às 13h" }];
    expect(faqMatch(faqs, "abrem sábado de manhã?")?.answer).toBe("9h às 13h");
    expect(faqMatch(faqs, "aceitam pix?")).toBeNull();
  });
  it("parcelas 1-12 e pagamento parcial", () => {
    expect(clampInstallments(0)).toBe(1);
    expect(clampInstallments(99)).toBe(12);
    expect(partialAmount(2000, 4900)).toBe(2000);
    expect(partialAmount(99999, 4900)).toBe(4900);
    expect(partialAmount(0, 4900)).toBe(4900);
  });
});

describe("assinaturas e cifra", () => {
  it("Meta X-Hub-Signature-256", () => {
    const raw = JSON.stringify({ entry: [] });
    expect(verifyMetaSignature(raw, signMetaBody(raw, "secret"), "secret")).toBe(true);
    expect(verifyMetaSignature(raw, signMetaBody(raw, "outro"), "secret")).toBe(false);
    expect(verifyMetaSignature(raw, undefined, "secret")).toBe(false);
  });
  it("Stripe e Mercado Pago", () => {
    const payload = "{}";
    const t = Math.floor(Date.now() / 1000);
    const v1 = createHmac("sha256", "whsec").update(`${t}.${payload}`).digest("hex");
    expect(verifyStripeSignature(payload, `t=${t},v1=${v1}`, "whsec")).toBe(true);
    expect(verifyStripeSignature(payload, `t=${t},v1=${v1}`, "errado")).toBe(false);
    const manifest = "id:123;request-id:req;ts:999;";
    const mp = createHmac("sha256", "mpsec").update(manifest).digest("hex");
    expect(verifyMercadoPagoSignature(`ts=999,v1=${mp}`, "req", "123", "mpsec")).toBe(true);
    expect(verifyMercadoPagoSignature(`ts=999,v1=${mp}`, "req", "124", "mpsec")).toBe(false);
  });
  it("token cifrado não vaza e volta igual", () => {
    const stored = encryptSecret("token-super-secreto");
    expect(stored).not.toContain("token-super-secreto");
    expect(decryptSecret(stored)).toBe("token-super-secreto");
  });
});
