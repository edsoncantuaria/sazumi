import { t, type Locale } from "./i18n.js";
export { t, type Locale };
export interface User { id: number; name: string; email: string; plan: string }
export interface Brand {
  id: number; name: string; description: string; locale: string;
  hours: { open: string; close: string; days: number[] };
  awayMessage: string; menuMessage: string; aiApproval: boolean; aiEnabled: boolean; hasLogo: boolean;
}
export interface Channel {
  id: number; kind: string; externalId: string; displayName: string; status: string;
  lastError: string; hasToken: boolean; hasAppSecret: boolean; verifyToken: string;
}
export interface Rule {
  id: number; name: string; kind: string; trigger: string; response: string;
  action: string; channelKind: string; priority: number; active: boolean;
}
export interface Faq { id: number; question: string; answer: string }
export interface ChannelOverview {
  kind: string; connected: boolean; waiting: number; bot: number; human: number; closed: number;
}
export interface Overview {
  channels: ChannelOverview[];
  counts: { channels: number; rules: number; faqs: number; conversations: number };
}
export interface Conversation {
  id: number; channelKind: string; channelName: string; customerName: string; externalId: string;
  state: string; paused: boolean; labels: string; intent: string; unread: number;
  lastRule: string; lastAt: string; lastText: string; lastSender: string;
}
export interface Message {
  id: number; direction: string; sender: string; text: string;
  ruleName: string; status: string; createdAt: string;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "error");
  return data;
}
export const post = <T,>(path: string, body: unknown): Promise<T> =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });

export function money(cents: number, locale: Locale): string {
  const tag = locale === "pt-BR" ? "pt-BR" : locale === "es" ? "es-ES" : "en-US";
  return new Intl.NumberFormat(tag, { style: "currency", currency: "BRL" }).format(cents / 100);
}
export interface ToastAction { label: string; onClick: () => void }
export type ShowToast = (msg: string, bad?: boolean, action?: ToastAction) => void;
export const channelLabel = (kind: string): string =>
  kind === "instagram" ? "Instagram" : kind === "messenger" ? "Messenger" : kind === "whatsapp" ? "WhatsApp" : kind;
export function formatWait(iso: string, locale: Locale): string {
  const ms = Math.max(0, Date.now() - Date.parse(iso));
  if (!Number.isFinite(ms)) return "";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return t(locale).now;
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} d`;
}
