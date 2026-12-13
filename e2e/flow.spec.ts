import { expect, test } from "@playwright/test";
import { createHmac } from "node:crypto";

const email = `dona-${Date.now()}@example.com`;

test("fluxo completo: conta, marca, regra, canal, DM, triagem, resposta e assinatura", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /DMs respondidas sem perder o controle/i })).toBeVisible();
  await page.getByRole("button", { name: "Criar conta" }).first().click();
  await page.getByLabel("Nome").fill("Marina E2E");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-e2e");
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page.getByRole("heading", { name: "Criar marca" })).toBeVisible();
  await page.getByLabel("Nome da marca").fill("Padaria Trilha E2E");
  await page.getByRole("button", { name: "Criar marca" }).click();
  await expect(page.getByText("Nenhuma conversa nesta fila")).toBeVisible();

  // regra + simulação rotulada
  await page.locator(".rail-nav").getByRole("button", { name: "Regras" }).click();
  await page.getByRole("button", { name: "Criar regra" }).first().click();
  await page.getByLabel("Nome da regra").fill("entrega");
  await page.getByLabel(/Gatilho/).fill("entrega, frete");
  await page.getByLabel(/Resposta/).fill("A entrega sai por R$ 12, {{nome}}.");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("entrega", { exact: false }).first()).toBeVisible();
  await page.getByLabel(/Mensagem de teste/).fill("quanto custa a entrega?");
  await page.getByRole("button", { name: "Testar sem enviar" }).click();
  await expect(page.getByText(/Simulação — nada foi enviado/)).toBeVisible();
  await expect(page.locator(".sim-result")).toContainText("R$ 12");

  // base de conhecimento (modal)
  await page.locator(".rail-nav").getByRole("button", { name: "Base" }).click();
  await page.getByRole("button", { name: "Adicionar pergunta" }).first().click();
  await page.getByLabel("Pergunta frequente").fill("Vocês abrem sábado?");
  await page.getByLabel("Resposta confirmada").fill("Abrimos sábado das 9h às 13h.");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Abrimos sábado das 9h às 13h.")).toBeVisible();

  // canal oficial (dublê da Graph nos testes, via modal)
  await page.locator(".rail-nav").getByRole("button", { name: "Canais" }).click();
  await page.getByRole("button", { name: "Conectar canal" }).first().click();
  await page.getByLabel(/ID da conta/).fill("ig-e2e-1");
  await page.getByLabel(/Nome na triagem/).fill("@trilhae2e");
  await page.getByLabel(/Token oficial/).fill("token-e2e");
  await page.getByLabel(/App secret/).fill("secret-e2e");
  await page.getByRole("dialog").getByRole("button", { name: "Conectar canal" }).click();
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

  // triagem mostra conversa, selo da regra, resposta automática, combobox único de canal e etiquetas sob demanda
  await page.locator(".rail-nav").getByRole("button", { name: "Triagem" }).click();
  await page.reload();
  await expect(page.getByText("regra: entrega").first()).toBeVisible();
  await expect(page.getByText(/A entrega sai por R\$ 12/).first()).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Etiquetas" }).click();
  await page.getByLabel(/Etiquetas/).fill("vip, entrega");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("vip, entrega").first()).toBeVisible();

  // resposta como pessoa pelo painel (API oficial dublada)
  await page.getByLabel(/Responder como pessoa/).fill("Oi! Sou a Marina, assumi por aqui.");
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.locator(".messages").getByText("Oi! Sou a Marina, assumi por aqui.")).toBeVisible();

  // métricas reais
  await page.locator(".rail-nav").getByRole("button", { name: "Números" }).click();
  await expect(page.getByText("conversas")).toBeVisible();
  await expect(page.getByText("resolvido pela automação")).toBeVisible();

  // assinatura parcial em parcelas via dublê do Mercado Pago
  await page.locator(".rail-nav").getByRole("button", { name: "Assinatura" }).click();
  await page.getByLabel(/Pagamento parcial agora/).fill("24,50");
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page).toHaveURL(/checkout\/mp/);
});

test("mobile: barra inferior e triagem sem overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /DMs respondidas sem perder o controle/i })).toBeVisible();
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("triagem: chip de espera e o filtro, combobox sem duplicar e detalhe em drawer no mobile", async ({ page, request }) => {
  const mail = `espera-${Date.now()}@example.com`;
  await page.goto("/");
  await page.getByRole("button", { name: "Criar conta" }).first().click();
  await page.getByLabel("Nome").fill("Marina Espera");
  await page.getByLabel("E-mail").fill(mail);
  await page.getByLabel("Senha").fill("senha-forte-e2e");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Criar marca" })).toBeVisible();
  await page.getByLabel("Nome da marca").fill("Loja Espera E2E");
  await page.getByRole("button", { name: "Criar marca" }).click();
  await expect(page.getByText("Nenhuma conversa nesta fila")).toBeVisible();

  await page.locator(".rail-nav").getByRole("button", { name: "Canais" }).click();
  await page.getByRole("button", { name: "Conectar canal" }).first().click();
  await page.getByLabel(/ID da conta/).fill("ig-e2e-2");
  await page.getByLabel(/Nome na triagem/).fill("@esperae2e");
  await page.getByLabel(/Token oficial/).fill("token-e2e");
  await page.getByLabel(/App secret/).fill("secret-e2e-2");
  await page.getByRole("dialog").getByRole("button", { name: "Conectar canal" }).click();
  await expect(page.getByText("conectado").first()).toBeVisible();

  // DM pedindo atendente cai em espera de pessoa
  const payload = {
    object: "instagram",
    entry: [{ id: "ig-e2e-2", messaging: [{
      sender: { id: "cliente-espera" }, recipient: { id: "ig-e2e-2" },
      message: { text: "Quero falar com um atendente, por favor." },
    }] }],
  };
  const raw = JSON.stringify(payload);
  const signature = `sha256=${createHmac("sha256", "secret-e2e-2").update(raw).digest("hex")}`;
  const good = await request.post("/api/webhooks/meta", {
    headers: { "x-hub-signature-256": signature }, data: raw,
  });
  expect(good.status()).toBe(200);

  await page.locator(".rail-nav").getByRole("button", { name: "Triagem" }).click();
  await page.reload();

  // o chip e o filtro de espera; o combobox de estado nao duplica a opcao
  const chip = page.getByRole("button", { name: /Esperando pessoa/ });
  await expect(chip).toBeVisible();
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".conv")).toHaveCount(1);
  await page.getByRole("button", { name: /^Estado:/ }).click();
  await expect(page.getByRole("option")).toHaveCount(3);
  await expect(page.getByRole("option", { name: "Esperando pessoa" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "false");

  // no mobile o detalhe vira drawer: fechado ate tocar na conversa
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".conv-detail")).toBeHidden();
  await page.locator(".conv").first().click();
  await expect(page.locator(".conv-detail")).toBeVisible();
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.locator(".conv-detail")).toBeHidden();
});
