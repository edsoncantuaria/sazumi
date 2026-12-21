import type { Context, Hono } from "hono";
import { all, nowIso, one, run, type PaymentRow, type SubscriptionRow, type UserRow } from "./db.js";
import {
  createMercadoPagoCheckout, createStripeCheckout, fetchMercadoPagoPayment, paymentProviders,
  verifyMercadoPagoSignature, verifyStripeSignature,
} from "./providers.js";
import { clampInstallments, partialAmount, planById } from "../shared/core.js";
import { err, jsonBody, rateLimited, requireUser, str } from "./http.js";

type Provider = "stripe" | "mercadopago";
function pickProvider(value: string): Provider {
  if (value === "stripe" || value === "mercadopago") return value;
  return paymentProviders().mercadopago ? "mercadopago" : "stripe";
}
function providerConfigured(provider: Provider): boolean {
  const providers = paymentProviders();
  return provider === "stripe" ? providers.stripe : providers.mercadopago;
}

function applySubscriptionPayment(subscriptionId: number, amountCents: number, provider: string): void {
  const sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ?", subscriptionId);
  if (!sub || sub.status === "paid" || sub.status === "canceled") return;
  const paid = Math.min(sub.total_cents, sub.paid_cents + amountCents);
  const status = paid >= sub.total_cents ? "paid" : "partial";
  run("UPDATE subscriptions SET paid_cents = ?, status = ? WHERE id = ?", paid, status, sub.id);
  const pending = one<PaymentRow>(
    `SELECT * FROM payments WHERE subscription_id = ? AND provider = ? AND status = 'pending'
     ORDER BY id DESC LIMIT 1`, sub.id, provider);
  if (pending) {
    run("UPDATE payments SET status = 'paid', amount_cents = ?, paid_at = ? WHERE id = ?",
      amountCents, nowIso(), pending.id);
  } else {
    run(`INSERT INTO payments (user_id, kind, subscription_id, amount_cents, status, provider, created_at, paid_at)
      VALUES (?, 'subscription', ?, ?, 'paid', ?, ?, ?)`,
      sub.user_id, sub.id, amountCents, provider, nowIso(), nowIso());
  }
  if (status === "paid") run("UPDATE users SET plan = ? WHERE id = ?", sub.plan, sub.user_id);
}
function applyReference(reference: string, amountCents: number, provider: string): void {
  const [kind, rawId] = reference.split(":");
  const id = Number(rawId);
  if (kind === "sub" && Number.isFinite(id) && amountCents > 0) {
    applySubscriptionPayment(id, amountCents, provider);
  }
}

export function registerBilling(app: Hono): void {
  app.get("/api/billing", (c: Context) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const subs = all<SubscriptionRow>("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC", user.id);
    const payments = all<PaymentRow>("SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 100", user.id);
    return c.json({
      plan: user.plan, providers: paymentProviders(),
      subscriptions: subs.map((s) => ({
        id: s.id, plan: s.plan, status: s.status, provider: s.provider,
        installments: s.installments, totalCents: s.total_cents, paidCents: s.paid_cents, createdAt: s.created_at,
      })),
      payments: payments.map((p) => ({
        id: p.id, kind: p.kind, subscriptionId: p.subscription_id, amountCents: p.amount_cents,
        status: p.status, provider: p.provider, providerRef: p.provider_ref,
        createdAt: p.created_at, paidAt: p.paid_at,
      })),
    });
  });

  app.post("/api/billing/checkout", async (c: Context) => {
    const user = requireUser(c) as UserRow | null;
    if (!user) return err(c, "unauthorized", 401);
    if (rateLimited(c, "checkout", 20)) return err(c, "rate-limited", 429);
    const body = await jsonBody(c);
    const plan = planById(str(body["plan"]));
    if (plan.id === "free") return err(c, "plan-invalid", 400);
    const provider = pickProvider(str(body["provider"]));
    const installments = clampInstallments(Number(body["installments"] ?? 1));
    if (!providerConfigured(provider)) return err(c, "provider-not-configured", 503);
    let sub = one<SubscriptionRow>(
      `SELECT * FROM subscriptions WHERE user_id = ? AND plan = ?
       AND status IN ('pending', 'partial') ORDER BY id DESC LIMIT 1`, user.id, plan.id);
    if (!sub) {
      const id = run(`INSERT INTO subscriptions
        (user_id, plan, status, provider, installments, total_cents, created_at)
        VALUES (?, ?, 'pending', ?, ?, ?, ?)`,
        user.id, plan.id, provider, installments, plan.priceCents, nowIso());
      sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ?", id) as SubscriptionRow;
    }
    const remaining = sub.total_cents - sub.paid_cents;
    const amountCents = partialAmount(Number(body["amountCents"] ?? remaining), remaining);
    run("UPDATE subscriptions SET provider = ?, installments = ? WHERE id = ?", provider, installments, sub.id);
    const paymentId = run(`INSERT INTO payments
      (user_id, kind, subscription_id, amount_cents, status, provider, created_at)
      VALUES (?, 'subscription', ?, ?, 'pending', ?, ?)`,
      user.id, sub.id, amountCents, provider, nowIso());
    try {
      const input = {
        title: `Sazumi ${plan.id}`, amountCents, installments,
        email: user.email, reference: `sub:${sub.id}`,
      };
      const result = provider === "stripe"
        ? await createStripeCheckout(input) : await createMercadoPagoCheckout(input);
      run("UPDATE payments SET provider_ref = ? WHERE id = ?", result.ref, paymentId);
      return c.json({ url: result.url, subscriptionId: sub.id, amountCents, remainingCents: remaining - amountCents });
    } catch {
      run("UPDATE payments SET status = 'failed' WHERE id = ?", paymentId);
      return err(c, "provider-error", 502);
    }
  });

  // Cancela só a cobrança aberta (pendente/parcial): pagamentos já confirmados continuam no histórico.
  app.post("/api/billing/subscriptions/:id/cancel", (c: Context) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ? AND user_id = ?",
      Number(c.req.param("id")), user.id);
    if (!sub) return err(c, "not-found", 404);
    if (sub.status !== "pending" && sub.status !== "partial") return err(c, "invalid-fields", 400);
    run("UPDATE subscriptions SET status = 'canceled' WHERE id = ?", sub.id);
    run("UPDATE payments SET status = 'canceled' WHERE subscription_id = ? AND status = 'pending'", sub.id);
    return c.json({ ok: true });
  });

  app.get("/api/billing/payments/:id/receipt", (c: Context) => {
    const user = requireUser(c);
    if (!user) return err(c, "unauthorized", 401);
    const pay = one<PaymentRow>("SELECT * FROM payments WHERE id = ? AND user_id = ?",
      Number(c.req.param("id")), user.id);
    if (!pay) return err(c, "not-found", 404);
    if (pay.status !== "paid") return err(c, "invalid-fields", 400);
    const sub = pay.subscription_id
      ? one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ?", pay.subscription_id) : undefined;
    return c.json({
      receipt: {
        number: `SZ-${String(pay.id).padStart(6, "0")}`, payer: user.name, email: user.email,
        plan: sub?.plan ?? "", provider: pay.provider, amountCents: pay.amount_cents,
        installments: sub?.installments ?? 1, paidAt: pay.paid_at, providerRef: pay.provider_ref,
        subscriptionTotalCents: sub?.total_cents ?? pay.amount_cents, subscriptionPaidCents: sub?.paid_cents ?? pay.amount_cents,
      },
    });
  });

  app.post("/api/webhooks/stripe", async (c: Context) => {
    const payload = await c.req.text();
    const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
    if (!verifyStripeSignature(payload, c.req.header("stripe-signature"), secret)) {
      return err(c, "signature-invalid", 400);
    }
    const event = JSON.parse(payload) as {
      type?: string;
      data?: { object?: { client_reference_id?: string; amount_total?: number; payment_status?: string } };
    };
    if (event.type === "checkout.session.completed" && event.data?.object?.payment_status === "paid") {
      applyReference(event.data.object.client_reference_id ?? "", event.data.object.amount_total ?? 0, "stripe");
    }
    return c.json({ received: true });
  });

  app.post("/api/webhooks/mercadopago", async (c: Context) => {
    const body = await jsonBody(c);
    const data = (body["data"] ?? {}) as Record<string, unknown>;
    const dataId = str(data["id"]) || c.req.query("data.id") || "";
    const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET ?? "";
    if (!verifyMercadoPagoSignature(c.req.header("x-signature"), c.req.header("x-request-id"), dataId, secret)) {
      return err(c, "signature-invalid", 400);
    }
    if (dataId) {
      try {
        const payment = await fetchMercadoPagoPayment(dataId);
        if (payment.status === "approved") applyReference(payment.externalReference, payment.amountCents, "mercadopago");
      } catch {
        return err(c, "provider-error", 502);
      }
    }
    return c.json({ received: true });
  });
}
