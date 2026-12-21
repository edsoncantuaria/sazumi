import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const dbPath = process.env.SAZUMI_DB ?? "data/sazumi.db";
if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'free', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reset_tokens (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS brands (
  id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', locale TEXT NOT NULL DEFAULT 'pt-BR',
  hours_json TEXT NOT NULL DEFAULT '{"open":"09:00","close":"18:00","days":[1,2,3,4,5]}',
  away_message TEXT NOT NULL DEFAULT '', menu_message TEXT NOT NULL DEFAULT '',
  ai_approval INTEGER NOT NULL DEFAULT 1, ai_enabled INTEGER NOT NULL DEFAULT 1,
  logo_mime TEXT, logo BLOB, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY, brand_id INTEGER NOT NULL REFERENCES brands(id),
  kind TEXT NOT NULL, external_id TEXT NOT NULL DEFAULT '', display_name TEXT NOT NULL DEFAULT '',
  token_enc TEXT, app_secret_enc TEXT, verify_token TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'disconnected', last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, UNIQUE(brand_id, kind, external_id));
CREATE TABLE IF NOT EXISTS rules (
  id INTEGER PRIMARY KEY, brand_id INTEGER NOT NULL REFERENCES brands(id),
  name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'keyword', trigger TEXT NOT NULL DEFAULT '',
  response TEXT NOT NULL DEFAULT '', action TEXT NOT NULL DEFAULT 'reply',
  channel_kind TEXT NOT NULL DEFAULT 'all', priority INTEGER NOT NULL DEFAULT 10,
  active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY, brand_id INTEGER NOT NULL REFERENCES brands(id),
  question TEXT NOT NULL, answer TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY, brand_id INTEGER NOT NULL REFERENCES brands(id),
  channel_id INTEGER NOT NULL REFERENCES channels(id), external_id TEXT NOT NULL,
  customer_name TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'bot',
  paused INTEGER NOT NULL DEFAULT 0, labels TEXT NOT NULL DEFAULT '',
  intent TEXT NOT NULL DEFAULT 'outro', unread INTEGER NOT NULL DEFAULT 0,
  last_rule TEXT NOT NULL DEFAULT '', last_at TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(channel_id, external_id));
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  direction TEXT NOT NULL, sender TEXT NOT NULL, text TEXT NOT NULL,
  rule_name TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'sent',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), plan TEXT NOT NULL,
  status TEXT NOT NULL, provider TEXT NOT NULL, installments INTEGER NOT NULL DEFAULT 1,
  total_cents INTEGER NOT NULL, paid_cents INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL,
  subscription_id INTEGER, amount_cents INTEGER NOT NULL, status TEXT NOT NULL,
  provider TEXT NOT NULL, provider_ref TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
  paid_at TEXT);
CREATE INDEX IF NOT EXISTS idx_conv_brand ON conversations(brand_id, last_at);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, id);
CREATE INDEX IF NOT EXISTS idx_rules_brand ON rules(brand_id, priority);
`);

export interface UserRow { id: number; name: string; email: string; pass_hash: string; plan: string; created_at: string }
export interface BrandRow {
  id: number; owner_id: number; name: string; description: string; locale: string;
  hours_json: string; away_message: string; menu_message: string;
  ai_approval: number; ai_enabled: number;
  logo_mime: string | null; logo: Uint8Array | null; created_at: string;
}
export interface ChannelRow {
  id: number; brand_id: number; kind: string; external_id: string; display_name: string;
  token_enc: string | null; app_secret_enc: string | null; verify_token: string;
  status: string; last_error: string; created_at: string;
}
export interface RuleRow {
  id: number; brand_id: number; name: string; kind: string; trigger: string; response: string;
  action: string; channel_kind: string; priority: number; active: number; created_at: string;
}
export interface FaqRow { id: number; brand_id: number; question: string; answer: string; created_at: string }
export interface ConversationRow {
  id: number; brand_id: number; channel_id: number; external_id: string; customer_name: string;
  state: string; paused: number; labels: string; intent: string; unread: number;
  last_rule: string; last_at: string; created_at: string;
}
export interface MessageRow {
  id: number; conversation_id: number; direction: string; sender: string; text: string;
  rule_name: string; status: string; created_at: string;
}
export interface SubscriptionRow {
  id: number; user_id: number; plan: string; status: string; provider: string;
  installments: number; total_cents: number; paid_cents: number; created_at: string;
}
export interface PaymentRow {
  id: number; user_id: number; kind: string; subscription_id: number | null;
  amount_cents: number; status: string; provider: string; provider_ref: string;
  created_at: string; paid_at: string | null;
}

type Param = string | number | null | Uint8Array;
export function one<T>(sql: string, ...params: Param[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}
export function all<T>(sql: string, ...params: Param[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}
export function run(sql: string, ...params: Param[]): number {
  const r = db.prepare(sql).run(...params);
  return Number(r.lastInsertRowid);
}
export const nowIso = (): string => new Date().toISOString();
