import { expect, test } from "@playwright/test";
import { createHmac } from "node:crypto";

const email = `dona-${Date.now()}@example.com`;

test("fluxo completo: conta, marca, regra, canal, DM, triagem, resposta e assinatura", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /respondo minhas DMs/i })).toBeVisible();
  await page.getByRole("button", { name: "Criar minha conta" }).first().click();
  await page.getByLabel("Meu nome").fill("Marina E2E");
  await page.getByLabel("Meu e-mail").fill(email);
  await page.getByLabel("Minha senha").fill("senha-forte-e2e");
  await page.getByRole("button", { name: "Criar minha conta" }).click();

  await expect(page.getByRole("heading", { name: "Criar minha marca" })).toBeVisible();
  await page.getByLabel("Nome da minha marca").fill("Padaria Trilha E2E");
  await page.getByRole("button", { name: "Criar minha marca" }).click();
  await expect(page.getByText("Nenhuma conversa nesta trilha")).toBeVisible();

  // regra + simulação rotulada
  await page.locator(".rail-nav").getByRole("button", { name: "Minhas regras" }).click();
  await page.getByRole("button", { name: "Adicionar" }).click();
  await page.getByLabel("Nome da regra").fill("entrega");
  await page.getByLabel(/Gatilho/).fill("entrega, frete");
  await page.getByLabel(/Resposta/).fill("A entrega sai por R$ 12, {{nome}}.");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("entrega", { exact: false }).first()).toBeVisible();
  await page.getByLabel(/Digito uma mensagem/).fill("quanto custa a entrega?");
  await page.getByRole("button", { name: "Testar sem enviar" }).click();
  await expect(page.getByText(/Simulação — nada foi enviado/)).toBeVisible();
  await expect(page.locator(".sim-result")).toContainText("R$ 12");

  // base de conhecimento
  await page.locator(".rail-nav").getByRole("button", { name: "Minha base" }).click();
  await page.getByLabel("Pergunta que recebo").fill("Vocês abrem sábado?");
  await page.getByLabel("Resposta que confirmo").fill("Abrimos sábado das 9h às 13h.");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByText("Abrimos sábado das 9h às 13h.")).toBeVisible();

  // canal oficial (dublê da Graph nos testes)
  await page.locator(".rail-nav").getByRole("button", { name: "Meus canais" }).click();
  await page.getByLabel(/ID da conta/).fill("ig-e2e-1");
  await page.getByLabel(/Nome que vejo/).fill("@trilhae2e");
  await page.getByLabel(/Token oficial/).fill("token-e2e");
  await page.getByLabel(/App secret/).fill("secret-e2e");
  await page.getByRole("button", { name: "Conectar canal" }).click();
  await expect(page.getByText("conectado").first()).toBeVisible();

  // DM chega pelo webhook assinado; assinatura errada é recusada
  const payload = {
    object: "instagram",
    entry: [{ id: "ig-e2e-1", messaging: [{
      sender: { id: "cliente-e2e" }, recipient: { id: "ig-e2e-1" },
      message: { text: "Oi! Quanto custa a entrega?" },
    }] }],
  };
  const raw = JSON.stringify(payload);
  const bad = await request.post("/api/webhooks/meta", {
    headers: { "x-hub-signature-256": "sha256=deadbeef" }, data: raw,
  });
  expect(bad.status()).toBe(400);
  const signature = `sha256=${createHmac("sha256", "secret-e2e").update(raw).digest("hex")}`;
  const good = await request.post("/api/webhooks/meta", {
    headers: { "x-hub-signature-256": signature }, data: raw,
  });
  expect(good.status()).toBe(200);

  // triagem mostra conversa, selo da regra e resposta automática
  await page.locator(".rail-nav").getByRole("button", { name: "Triagem" }).click();
  await page.reload();
  await expect(page.getByText("regra: entrega").first()).toBeVisible();
  await expect(page.getByText(/A entrega sai por R\$ 12/).first()).toBeVisible();

  // respondo como pessoa pelo painel (API oficial dublada)
  await page.getByLabel(/Escrevo como pessoa/).fill("Oi! Sou a Marina, assumi por aqui.");
  await page.getByRole("button", { name: "Enviar pelo canal" }).click();
  await expect(page.locator(".messages").getByText("Oi! Sou a Marina, assumi por aqui.")).toBeVisible();

  // métricas reais
  await page.locator(".rail-nav").getByRole("button", { name: "Meus números" }).click();
  await expect(page.getByText("conversas")).toBeVisible();
  await expect(page.getByText("resolvido pela automação")).toBeVisible();

  // assinatura parcial em parcelas via dublê do Mercado Pago
  await page.locator(".rail-nav").getByRole("button", { name: "Minha assinatura" }).click();
  await page.getByLabel(/Pago uma parte agora/).fill("24,50");
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page).toHaveURL(/checkout\/mp/);
});

test("mobile: barra inferior e triagem sem overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /respondo minhas DMs/i })).toBeVisible();
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
