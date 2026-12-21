import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { createHmac } from "node:crypto";

const nav = (page: Page) => page.getByRole("navigation", { name: "Painel" });

async function signup(page: Page, mail: string, name: string, brand: string): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Criar conta" }).first().click();
  await page.getByLabel("Nome", { exact: true }).fill(name);
  await page.getByLabel("E-mail").fill(mail);
  await page.getByLabel("Senha").fill("senha-forte-e2e");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Criar marca" })).toBeVisible();
  await page.getByLabel("Nome da marca").fill(brand);
  await page.getByRole("button", { name: "Criar marca" }).click();
  await expect(page.getByRole("heading", { name: "Primeiros passos" })).toBeVisible();
}
async function connect(page: Page, id: string, secret: string): Promise<void> {
  await nav(page).getByRole("button", { name: "Canais" }).click();
  await page.getByRole("button", { name: "Conectar canal" }).first().click();
  await page.getByLabel(/ID da conta/).fill(id);
  await page.getByLabel(/Nome na triagem/).fill(`@${id}`);
  await page.getByLabel(/Token oficial/).fill("token-e2e");
  await page.getByLabel(/App secret/).fill(secret);
  await page.getByRole("dialog").getByRole("button", { name: "Conectar canal" }).click();
  await expect(page.getByText("conectado").first()).toBeVisible();
}
async function dm(request: APIRequestContext, id: string, secret: string, sender: string, text: string): Promise<void> {
  const raw = JSON.stringify({ object: "instagram", entry: [{ id, messaging: [
    { sender: { id: sender }, recipient: { id }, message: { text } }] }] });
  const bad = await request.post("/api/webhooks/meta", { headers: { "x-hub-signature-256": "sha256=deadbeef" }, data: raw });
  expect(bad.status()).toBe(400);
  const signature = `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`;
  const good = await request.post("/api/webhooks/meta", { headers: { "x-hub-signature-256": signature }, data: raw });
  expect(good.status()).toBe(200);
}

test("landing: teste da regra funciona na simulação rotulada e idioma troca por bandeira", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Cada DM encontra uma regra ou uma pessoa/i })).toBeVisible();
  await page.getByLabel("Mensagem de um cliente").fill("Quanto custa a entrega?");
  await page.getByRole("button", { name: /Ver a regra decidir/ }).click();
  await expect(page.locator(".flow-seal")).toContainText("Regra: Entrega");
  await expect(page.locator(".flow-reply")).toContainText("R$ 12");
  await expect(page.locator(".test-note")).toContainText("nada é enviado");
  await page.getByLabel("Mensagem de um cliente").fill("qual a cor do céu");
  await page.getByRole("button", { name: /Ver a regra decidir/ }).click();
  await expect(page.locator(".flow-reply")).toContainText("Nenhuma regra cobre");
  await page.getByRole("button", { name: /^Idioma:/ }).click();
  await page.getByRole("option", { name: "Español" }).click();
  await expect(page.getByRole("heading", { name: /Cada DM encuentra una regla o una persona/i })).toBeVisible();
});

test("fluxo completo: conta, onboarding, canal, regra, base, DM, triagem, conclusão, exportação e assinatura", async ({ page, request }) => {
  const mail = `dona-${Date.now()}@example.com`;
  await signup(page, mail, "Marina E2E", "Padaria Alvorada E2E");
  await expect(page.getByText("Nenhuma conversa nesta fila")).toBeVisible();

  // onboarding guiado: o passo do canal leva para Canais e o passo conclui com dado real
  await page.getByRole("button", { name: "Conectar canal" }).first().click();
  await connect(page, "ig-e2e-1", "secret-e2e");
  await nav(page).getByRole("button", { name: "Triagem" }).click();
  await expect(page.locator(".step.done")).toHaveCount(1);

  // regra + simulação rotulada + relógio do teste + pausar/retomar regra
  await nav(page).getByRole("button", { name: "Regras" }).click();
  await page.getByRole("button", { name: "Criar regra" }).first().click();
  await page.getByLabel("Nome da regra").fill("entrega");
  await page.getByLabel(/Disparador|Gatilho/).fill("entrega, frete");
  await page.getByLabel(/^Resposta/).fill("A entrega sai por R$ 12, {{nome}}.");
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("cell", { name: /entrega/ }).first()).toBeVisible();
  await page.getByLabel(/Mensagem de teste/).fill("quanto custa a entrega?");
  await page.getByRole("button", { name: "Testar sem enviar" }).click();
  await expect(page.getByText(/Simulação — nada foi enviado/)).toBeVisible();
  await expect(page.locator(".sim-reply")).toContainText("R$ 12");
  await page.getByRole("button", { name: /^Relógio do teste:/ }).click();
  await page.getByRole("option", { name: /fora do horário/ }).click();
  await page.getByLabel(/Mensagem de teste/).fill("bom dia");
  await page.getByRole("button", { name: "Testar sem enviar" }).click();
  await expect(page.locator(".sim-line")).toContainText("away");
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Pausar regra" }).click();
  await expect(page.locator(".data-table .state-paused")).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Retomar regra" }).click();
  await expect(page.locator(".data-table .state-paused")).toHaveCount(0);

  // base de respostas, com confirmação em modal do sistema na remoção
  await nav(page).getByRole("button", { name: "Base" }).click();
  await page.getByRole("button", { name: "Adicionar pergunta" }).first().click();
  await page.getByLabel("Pergunta frequente").fill("Vocês abrem sábado?");
  await page.getByLabel("Resposta confirmada").fill("Abrimos sábado das 9h às 13h.");
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Abrimos sábado das 9h às 13h.")).toBeVisible();

  // DM assinada → fila, selo, contexto da regra, etiquetas, resposta, concluir/reabrir
  await dm(request, "ig-e2e-1", "secret-e2e", "cliente-e2e", "Oi! Quanto custa a entrega?");
  await nav(page).getByRole("button", { name: "Triagem" }).click();
  await page.reload();
  await expect(page.locator(".conv-tags").getByText("regra: entrega").first()).toBeVisible();
  await expect(page.getByText(/A entrega sai por R\$ 12/).first()).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Por que esta resposta?" }).click();
  await expect(page.getByRole("complementary", { name: "Contexto da regra" })).toContainText("entrega, frete");
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Etiquetas" }).click();
  await page.getByLabel(/Etiquetas/).fill("vip, entrega");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("vip, entrega").first()).toBeVisible();
  await page.getByLabel(/Responder como pessoa/).fill("Oi! Sou a Marina, assumi por aqui.");
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.locator(".messages").getByText("Oi! Sou a Marina, assumi por aqui.")).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Concluir conversa" }).click();
  await expect(page.locator(".detail-tags .state-closed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reabrir conversa" })).toBeVisible();
  await dm(request, "ig-e2e-1", "secret-e2e", "cliente-e2e", "e o frete?");
  await page.reload();
  await expect(page.locator(".detail-tags .state-closed")).toHaveCount(0);

  // canal na coluna esquerda com status e contagem; flyout de estado
  const col = page.getByRole("navigation", { name: "Canais" });
  await expect(col.getByRole("button", { name: /Instagram · conectado/ })).toBeVisible();
  await expect(col.getByRole("button", { name: /WhatsApp · desconectado/ })).toBeVisible();
  await col.getByRole("button", { name: /Instagram/ }).click();
  await expect(page.getByRole("group", { name: "Estado" })).toBeVisible();

  // números reais + exportação sem segredo
  await nav(page).getByRole("button", { name: "Números" }).click();
  await expect(page.getByText("conversas", { exact: true })).toBeVisible();
  await expect(page.getByText("resolvido pela automação")).toBeVisible();
  const backup = await page.request.get("/api/account/backup");
  expect(backup.status()).toBe(200);
  const text = await backup.text();
  for (const secret of ["token-e2e", "secret-e2e", "senha-forte-e2e"]) expect(text).not.toContain(secret);
  const csv = await page.request.get(await page.getByRole("link", { name: "Conversas (CSV)" }).getAttribute("href") ?? "");
  expect(csv.headers()["content-type"]).toContain("text/csv");

  // assinatura parcial via dublê do Mercado Pago; volta com a cobrança aberta e cancela por modal
  await nav(page).getByRole("button", { name: "Assinatura" }).click();
  await page.getByLabel(/Pagamento parcial agora/).fill("24,50");
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page).toHaveURL(/checkout\/mp/);
  await page.goto("/?billing=cancel");
  await expect(page.getByText(/Pagamento não concluído/)).toBeVisible();
  await expect(page.locator(".bill-pending").first()).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Cancelar cobrança aberta" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar cobrança aberta" }).click();
  await expect(page.locator(".bill-canceled").first()).toBeVisible();

  // sair e voltar: os dados persistem
  await page.getByRole("button", { name: /^Conta:/ }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.getByLabel("E-mail").fill(mail);
  await page.getByLabel("Senha").fill("senha-forte-e2e");
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(page.getByRole("heading", { name: "Instagram", exact: false }).or(page.getByRole("heading", { name: "Triagem" })).first()).toBeVisible();
  await nav(page).getByRole("button", { name: "Marca" }).click();
  await expect(page.getByLabel("Nome da marca")).toHaveValue("Padaria Alvorada E2E");
});

test("mobile 390: sem rolagem horizontal, barra inferior e conversa em tela cheia com voltar", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Cada DM encontra/i })).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await signup(page, `espera-${Date.now()}@example.com`, "Marina Espera", "Loja Espera E2E");
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Conectar canal" }).first().click();
  await page.getByRole("button", { name: "Conectar canal" }).first().click();
  await page.getByLabel(/ID da conta/).fill("ig-e2e-2");
  await page.getByLabel(/Token oficial/).fill("token-e2e");
  await page.getByLabel(/App secret/).fill("secret-e2e-2");
  await page.getByRole("dialog").getByRole("button", { name: "Conectar canal" }).click();
  await expect(page.locator(".data-table .ch-status.on")).toBeVisible();
  await dm(request, "ig-e2e-2", "secret-e2e-2", "cliente-espera", "Quero falar com um atendente, por favor.");

  const bar = page.getByRole("navigation", { name: "Navegação principal" });
  await bar.getByRole("button", { name: "Triagem" }).click();
  await page.reload();
  const chip = page.locator(".exception-chip");
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".conv")).toHaveCount(1);
  await page.getByRole("button", { name: /^Estado:/ }).click();
  await expect(page.getByRole("option")).toHaveCount(5);
  await page.keyboard.press("Escape");
  await chip.click();

  await expect(page.locator(".conv-detail")).toBeHidden();
  await page.locator(".conv").first().click();
  await expect(page.locator(".conv-detail")).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(page.locator(".conv-detail")).toBeHidden();
  for (const name of ["Regras", "Base", "Canais"]) {
    await bar.getByRole("button", { name }).click();
    expect(await overflow()).toBeLessThanOrEqual(0);
  }
  await bar.getByRole("button", { name: "Mais" }).click();
  await page.getByRole("menuitem", { name: "Assinatura" }).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test("painel: coluna de canais sem números, rail persistente e interruptor próprio", async ({ page, request }) => {
  await signup(page, `rail-${Date.now()}@example.com`, "Marina Rail", "Loja Rail E2E");
  await connect(page, "ig-rail-1", "secret-rail");
  await dm(request, "ig-rail-1", "secret-rail", "cliente-rail", "Quero falar com um atendente, por favor.");
  await nav(page).getByRole("button", { name: "Triagem" }).click();

  // nenhum dígito na coluna de canais; a espera vira ponto de status sem número
  const col = page.getByRole("navigation", { name: "Canais" });
  await expect(col).toBeVisible();
  expect(await col.innerText()).not.toMatch(/\d/);
  await expect(page.locator(".side .count")).toHaveCount(0);
  await expect(col.locator(".wait-dot")).toHaveCount(2);
  await col.getByRole("button", { name: /Instagram · conectado/ }).click();
  await expect(page.getByRole("group", { name: "Estado" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Estado" }).locator(".num")).toHaveCount(0);

  // rail: rótulos saem, ícones e ponto ficam; o estado persiste entre recargas
  const side = page.locator(".side");
  await page.getByRole("button", { name: "Recolher navegação" }).click();
  await expect(side).toHaveClass(/rail/);
  await expect(page.getByRole("button", { name: "Expandir navegação" })).toHaveAttribute("aria-expanded", "false");
  await expect(side.locator(".ch-name").first()).not.toBeVisible();
  await expect(side.locator(".wait-dot").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("sazumi-rail"))).toBe("1");
  await page.reload();
  await expect(page.locator(".side")).toHaveClass(/rail/);
  await expect(side.locator(".ch-name").first()).not.toBeVisible();
  await page.getByRole("button", { name: "Expandir navegação" }).click();
  await expect(side).not.toHaveClass(/rail/);
  await expect(side.locator(".ch-name").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("sazumi-rail"))).toBe("0");

  // interruptor próprio no lugar do checkbox nativo (regra e marca)
  await nav(page).getByRole("button", { name: "Regras" }).click();
  await page.getByRole("button", { name: "Criar regra" }).first().click();
  const active = page.getByRole("switch", { name: "Regra ativa" });
  await expect(active).toHaveAttribute("aria-checked", "true");
  await active.click();
  await expect(active).toHaveAttribute("aria-checked", "false");
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
  await nav(page).getByRole("button", { name: "Marca" }).click();
  const ai = page.getByRole("switch", { name: /Usar IA/ });
  const before = (await ai.getAttribute("aria-checked")) === "true";
  await ai.click();
  await expect(ai).toHaveAttribute("aria-checked", before ? "false" : "true");
});

test("recuperação sem SMTP mostra erro claro e mantém o e-mail digitado", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.getByRole("button", { name: "Recuperar senha" }).click();
  await page.getByLabel("E-mail").fill("quem@example.com");
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByRole("alert")).toContainText("SMTP");
  await expect(page.getByLabel("E-mail")).toHaveValue("quem@example.com");
});
