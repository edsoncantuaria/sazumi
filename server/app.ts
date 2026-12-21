import { Hono, type Context } from "hono";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import {
  all, nowIso, one, run,
  type BrandRow, type ChannelRow, type FaqRow, type RuleRow, type UserRow,
} from "./db.js";
import {
  SESSION_COOKIE, err, jsonBody, ownBrand, publicBrand, publicUser, rateLimited,
  readImageField, requireUser, sha, str,
} from "./http.js";
import {
  encryptionConfigured, encryptSecret, openRouterConfigured, paymentProviders,
  sendResetEmail, smtpConfigured,
} from "./providers.js";
import { registerBilling } from "./billing.js";
import { registerMetaWebhooks } from "./webhooks.js";
import { registerInbox } from "./inbox.js";
import { registerExports } from "./exports.js";
import { planById } from "../shared/core.js";

export const app = new Hono();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
function checkPassword(password: string, stored: string): boolean {
  const [salt = "", hash = ""] = stored.split(":");
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}
const secureFlag = (): string => ((process.env.APP_URL ?? "").startsWith("https://") ? "; Secure" : "");
function startSession(c: Context, userId: number): void {
  const token = randomBytes(32).toString("hex");
  run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    sha(token), userId, Date.now() + 30 * 24 * 3600_000);
  c.header("Set-Cookie",
    `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 24 * 3600}${secureFlag()}`);
}

app.get("/api/health", (c) => c.json({ ok: true, service: "sazumi" }));
app.get("/api/config", (c) => c.json({
  smtp: smtpConfigured(), ai: openRouterConfigured(), encryption: encryptionConfigured(),
  payments: paymentProviders(),
}));

app.post("/api/auth/register", async (c) => {
  if (rateLimited(c, "register", 10)) return err(c, "rate-limited", 429);
  const body = await jsonBody(c);
  const name = str(body["name"]);
  const email = str(body["email"]).toLowerCase();
  const password = str(body["password"]);
  if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) {
    return err(c, "invalid-fields", 400);
  }
  if (one("SELECT id FROM users WHERE email = ?", email)) return err(c, "email-taken", 409);
  const id = run("INSERT INTO users (name, email, pass_hash, created_at) VALUES (?, ?, ?, ?)",
    name, email, hashPassword(password), nowIso());
  startSession(c, id);
  return c.json({ user: publicUser(one<UserRow>("SELECT * FROM users WHERE id = ?", id) as UserRow) }, 201);
});
app.post("/api/auth/login", async (c) => {
  if (rateLimited(c, "login", 20)) return err(c, "rate-limited", 429);
  const body = await jsonBody(c);
  const user = one<UserRow>("SELECT * FROM users WHERE email = ?", str(body["email"]).toLowerCase());
  if (!user || !checkPassword(str(body["password"]), user.pass_hash)) return err(c, "invalid-credentials", 401);
  startSession(c, user.id);
  return c.json({ user: publicUser(user) });
});
app.post("/api/auth/logout", (c) => {
  const cookie = c.req.header("cookie") ?? "";
  const match = cookie.split(";").map((p) => p.trim()).find((p) => p.startsWith(`${SESSION_COOKIE}=`));
  if (match) run("DELETE FROM sessions WHERE token_hash = ?", sha(match.slice(SESSION_COOKIE.length + 1)));
  c.header("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag()}`);
  return c.json({ ok: true });
});
app.get("/api/auth/me", (c) => {
  const user = requireUser(c);
  return user ? c.json({ user: publicUser(user) }) : err(c, "unauthorized", 401);
});
app.post("/api/auth/forgot", async (c) => {
  if (rateLimited(c, "forgot", 10)) return err(c, "rate-limited", 429);
  if (!smtpConfigured()) return err(c, "smtp-not-configured", 503);
  const body = await jsonBody(c);
  const user = one<UserRow>("SELECT * FROM users WHERE email = ?", str(body["email"]).toLowerCase());
  if (user) {
    const token = randomBytes(32).toString("hex");
    run("INSERT INTO reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
      sha(token), user.id, Date.now() + 3600_000);
    const appUrl = process.env.APP_URL ?? "http://localhost:8787";
    try {
      await sendResetEmail(user.email, `${appUrl}/?reset=${token}`);
    } catch {
      return err(c, "smtp-error", 502);
    }
  }
  return c.json({ ok: true });
});
app.post("/api/auth/reset", async (c) => {
  if (rateLimited(c, "reset", 10)) return err(c, "rate-limited", 429);
  const body = await jsonBody(c);
  const password = str(body["password"]);
  if (password.length < 8) return err(c, "invalid-fields", 400);
  const row = one<{ user_id: number; expires_at: number; used: number }>(
    "SELECT user_id, expires_at, used FROM reset_tokens WHERE token_hash = ?", sha(str(body["token"])));
  if (!row || row.used === 1 || row.expires_at < Date.now()) return err(c, "token-invalid", 400);
  run("UPDATE users SET pass_hash = ? WHERE id = ?", hashPassword(password), row.user_id);
  run("UPDATE reset_tokens SET used = 1 WHERE token_hash = ?", sha(str(body["token"])));
  run("DELETE FROM sessions WHERE user_id = ?", row.user_id);
  return c.json({ ok: true });
});

app.get("/api/brands", (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brands = all<BrandRow>("SELECT * FROM brands WHERE owner_id = ? ORDER BY id", user.id);
  return c.json({ brands: brands.map(publicBrand) });
});
app.post("/api/brands", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const form = await c.req.formData().catch(() => null);
  if (!form) return err(c, "invalid-fields", 400);
  const name = str(form.get("name"));
  if (name.length < 2) return err(c, "invalid-fields", 400);
  const image = await readImageField(form, "logo");
  if (image.invalid) return err(c, "image-invalid", 400);
  const count = one<{ n: number }>("SELECT COUNT(*) AS n FROM brands WHERE owner_id = ?", user.id)?.n ?? 0;
  if (count >= planById(user.plan).brands) return err(c, "plan-limit", 403);
  const id = run(`INSERT INTO brands
    (owner_id, name, description, locale, away_message, menu_message, logo_mime, logo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    user.id, name, str(form.get("description")), str(form.get("locale")) || "pt-BR",
    str(form.get("awayMessage")), str(form.get("menuMessage")), image.mime, image.bytes, nowIso());
  return c.json({ brand: publicBrand(one<BrandRow>("SELECT * FROM brands WHERE id = ?", id) as BrandRow) }, 201);
});
app.patch("/api/brands/:id", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brand = ownBrand(user, Number(c.req.param("id")));
  if (!brand) return err(c, "not-found", 404);
  const form = await c.req.formData().catch(() => null);
  if (!form) return err(c, "invalid-fields", 400);
  const image = await readImageField(form, "logo");
  if (image.invalid) return err(c, "image-invalid", 400);
  const removeLogo = str(form.get("removeLogo")) === "1";
  const hours = str(form.get("hours"));
  if (hours) { try { JSON.parse(hours); } catch { return err(c, "invalid-fields", 400); } }
  run(`UPDATE brands SET name = ?, description = ?, locale = ?, away_message = ?, menu_message = ?,
    hours_json = ?, ai_approval = ?, ai_enabled = ?,
    logo_mime = ?, logo = ? WHERE id = ?`,
    str(form.get("name")) || brand.name, str(form.get("description")),
    str(form.get("locale")) || brand.locale, str(form.get("awayMessage")), str(form.get("menuMessage")),
    hours || brand.hours_json,
    str(form.get("aiApproval")) === "0" ? 0 : 1,
    str(form.get("aiEnabled")) === "0" ? 0 : 1,
    removeLogo ? null : image.mime ?? brand.logo_mime,
    removeLogo ? null : image.bytes ?? brand.logo,
    brand.id);
  return c.json({ brand: publicBrand(one<BrandRow>("SELECT * FROM brands WHERE id = ?", brand.id) as BrandRow) });
});
app.get("/api/brands/:id/logo", (c) => {
  const brand = one<BrandRow>("SELECT * FROM brands WHERE id = ?", Number(c.req.param("id")));
  if (!brand?.logo || !brand.logo_mime) return err(c, "not-found", 404);
  return new Response(new Uint8Array(brand.logo), {
    headers: { "Content-Type": brand.logo_mime, "Cache-Control": "private, max-age=300" },
  });
});

const KINDS = ["instagram", "messenger", "whatsapp"];
app.get("/api/brands/:id/channels", (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brand = ownBrand(user, Number(c.req.param("id")));
  if (!brand) return err(c, "not-found", 404);
  const channels = all<ChannelRow>("SELECT * FROM channels WHERE brand_id = ? ORDER BY kind, id", brand.id);
  return c.json({
    channels: channels.map((ch) => ({
      id: ch.id, kind: ch.kind, externalId: ch.external_id, displayName: ch.display_name,
      status: ch.token_enc ? ch.status : "disconnected", lastError: ch.last_error,
      hasToken: Boolean(ch.token_enc), hasAppSecret: Boolean(ch.app_secret_enc),
      verifyToken: ch.verify_token,
    })),
    encryption: encryptionConfigured(),
  });
});
app.post("/api/brands/:id/channels", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brand = ownBrand(user, Number(c.req.param("id")));
  if (!brand) return err(c, "not-found", 404);
  const body = await jsonBody(c);
  const kind = str(body["kind"]);
  const externalId = str(body["externalId"]);
  const token = str(body["token"]);
  const appSecret = str(body["appSecret"]);
  if (!KINDS.includes(kind) || !externalId || !token) return err(c, "invalid-fields", 400);
  if (!encryptionConfigured()) return err(c, "encryption-not-configured", 503);
  const count = one<{ n: number }>(
    `SELECT COUNT(*) AS n FROM channels ch JOIN brands b ON b.id = ch.brand_id WHERE b.owner_id = ?`,
    user.id)?.n ?? 0;
  const existing = one<ChannelRow>(
    "SELECT * FROM channels WHERE brand_id = ? AND kind = ? AND external_id = ?", brand.id, kind, externalId);
  if (!existing && count >= planById(user.plan).channels) return err(c, "plan-limit", 403);
  const verifyToken = str(body["verifyToken"]) || randomBytes(12).toString("hex");
  if (existing) {
    run(`UPDATE channels SET display_name = ?, token_enc = ?, app_secret_enc = ?, verify_token = ?,
      status = 'connected', last_error = '' WHERE id = ?`,
      str(body["displayName"]), encryptSecret(token),
      appSecret ? encryptSecret(appSecret) : existing.app_secret_enc, verifyToken, existing.id);
    return c.json({ channelId: existing.id, verifyToken });
  }
  const id = run(`INSERT INTO channels
    (brand_id, kind, external_id, display_name, token_enc, app_secret_enc, verify_token, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'connected', ?)`,
    brand.id, kind, externalId, str(body["displayName"]), encryptSecret(token),
    appSecret ? encryptSecret(appSecret) : null, verifyToken, nowIso());
  return c.json({ channelId: id, verifyToken }, 201);
});
app.delete("/api/channels/:id", (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const channel = one<ChannelRow>(
    `SELECT ch.* FROM channels ch JOIN brands b ON b.id = ch.brand_id
     WHERE ch.id = ? AND b.owner_id = ?`, Number(c.req.param("id")), user.id);
  if (!channel) return err(c, "not-found", 404);
  run("UPDATE channels SET token_enc = NULL, app_secret_enc = NULL, status = 'disconnected' WHERE id = ?", channel.id);
  return c.json({ ok: true });
});

app.get("/api/brands/:id/rules", (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brand = ownBrand(user, Number(c.req.param("id")));
  if (!brand) return err(c, "not-found", 404);
  const rules = all<RuleRow>("SELECT * FROM rules WHERE brand_id = ? ORDER BY priority, id", brand.id);
  return c.json({
    rules: rules.map((r) => ({
      id: r.id, name: r.name, kind: r.kind, trigger: r.trigger, response: r.response,
      action: r.action, channelKind: r.channel_kind, priority: r.priority, active: r.active === 1,
    })),
  });
});
app.post("/api/brands/:id/rules", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brand = ownBrand(user, Number(c.req.param("id")));
  if (!brand) return err(c, "not-found", 404);
  const body = await jsonBody(c);
  const name = str(body["name"]);
  const kind = ["keyword", "intent", "menu"].includes(str(body["kind"])) ? str(body["kind"]) : "keyword";
  const action = ["reply", "handoff", "menu"].includes(str(body["action"])) ? str(body["action"]) : "reply";
  if (name.length < 2 || (action === "reply" && !str(body["response"]))) return err(c, "invalid-fields", 400);
  const id = run(`INSERT INTO rules
    (brand_id, name, kind, trigger, response, action, channel_kind, priority, active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    brand.id, name, kind, str(body["trigger"]), str(body["response"]), action,
    str(body["channelKind"]) || "all",
    Math.min(99, Math.max(1, Number(body["priority"] ?? 10) || 10)),
    body["active"] === false ? 0 : 1, nowIso());
  return c.json({ ruleId: id }, 201);
});
app.patch("/api/rules/:id", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const rule = one<RuleRow>(
    `SELECT r.* FROM rules r JOIN brands b ON b.id = r.brand_id WHERE r.id = ? AND b.owner_id = ?`,
    Number(c.req.param("id")), user.id);
  if (!rule) return err(c, "not-found", 404);
  const body = await jsonBody(c);
  run(`UPDATE rules SET name = ?, kind = ?, trigger = ?, response = ?, action = ?,
    channel_kind = ?, priority = ?, active = ? WHERE id = ?`,
    str(body["name"]) || rule.name, str(body["kind"]) || rule.kind,
    body["trigger"] === undefined ? rule.trigger : str(body["trigger"]),
    body["response"] === undefined ? rule.response : str(body["response"]),
    str(body["action"]) || rule.action,
    str(body["channelKind"]) || rule.channel_kind,
    Math.min(99, Math.max(1, Number(body["priority"] ?? rule.priority) || rule.priority)),
    body["active"] === undefined ? rule.active : body["active"] === false ? 0 : 1, rule.id);
  return c.json({ ok: true });
});
app.delete("/api/rules/:id", (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const rule = one<RuleRow>(
    `SELECT r.* FROM rules r JOIN brands b ON b.id = r.brand_id WHERE r.id = ? AND b.owner_id = ?`,
    Number(c.req.param("id")), user.id);
  if (!rule) return err(c, "not-found", 404);
  run("DELETE FROM rules WHERE id = ?", rule.id);
  return c.json({ ok: true });
});

app.get("/api/brands/:id/faqs", (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brand = ownBrand(user, Number(c.req.param("id")));
  if (!brand) return err(c, "not-found", 404);
  const faqs = all<FaqRow>("SELECT * FROM faqs WHERE brand_id = ? ORDER BY id", brand.id);
  return c.json({ faqs: faqs.map((f) => ({ id: f.id, question: f.question, answer: f.answer })) });
});
app.post("/api/brands/:id/faqs", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const brand = ownBrand(user, Number(c.req.param("id")));
  if (!brand) return err(c, "not-found", 404);
  const body = await jsonBody(c);
  if (str(body["question"]).length < 3 || str(body["answer"]).length < 2) return err(c, "invalid-fields", 400);
  const id = run("INSERT INTO faqs (brand_id, question, answer, created_at) VALUES (?, ?, ?, ?)",
    brand.id, str(body["question"]), str(body["answer"]), nowIso());
  return c.json({ faqId: id }, 201);
});
app.delete("/api/faqs/:id", (c) => {
  const user = requireUser(c);
  if (!user) return err(c, "unauthorized", 401);
  const faq = one<FaqRow>(
    `SELECT f.* FROM faqs f JOIN brands b ON b.id = f.brand_id WHERE f.id = ? AND b.owner_id = ?`,
    Number(c.req.param("id")), user.id);
  if (!faq) return err(c, "not-found", 404);
  run("DELETE FROM faqs WHERE id = ?", faq.id);
  return c.json({ ok: true });
});

registerInbox(app);
registerExports(app);
registerBilling(app);
registerMetaWebhooks(app);
