import { For, Show, createEffect, createSignal, type JSX } from "solid-js";
import { Download } from "lucide-solid";
import { api, channelLabel, t, type Brand, type Locale } from "./lib.js";

interface MetricsData {
  totals: { conversations: number; inbound: number; outbound: number };
  byChannel: { kind: string; n: number }[]; byState: { state: string; n: number }[];
  avgResponseSeconds: number; automated: number; human: number; automationRate: number;
}
export function Metrics(props: { locale: Locale; brand: Brand }): JSX.Element {
  const d = () => t(props.locale);
  const [data, setData] = createSignal<MetricsData | null>(null);
  createEffect(() => {
    void api<MetricsData>(`/api/brands/${props.brand.id}/metrics`).then(setData).catch(() => undefined);
  });
  const stateName = (s: string) => ({ waiting: d().waiting, bot: d().bot, human: d().human, closed: d().closed } as Record<string, string>)[s] ?? s;
  const exports = () => [
    { href: `/api/brands/${props.brand.id}/export/conversations.csv`, label: d().exportConvs },
    { href: `/api/brands/${props.brand.id}/export/messages.csv`, label: d().exportMsgs },
    { href: `/api/brands/${props.brand.id}/export/rules.csv`, label: d().exportRules },
    { href: `/api/brands/${props.brand.id}/export/faqs.csv`, label: d().exportFaqs },
    { href: `/api/brands/${props.brand.id}/export/billing.csv`, label: d().exportBilling },
    { href: "/api/account/backup", label: d().exportBackup },
  ];
  return (
    <section class="panel-section">
      <header class="section-head"><h1>{d().metrics}</h1></header>
      <Show when={data()} fallback={<p class="empty">{d().loading}</p>}>
        {(m) => (
          <div class="metrics-grid">
            <article class="metric"><span class="metric-value num">{m().totals.conversations}</span><span>{d().mConversations}</span></article>
            <article class="metric"><span class="metric-value num">{m().totals.inbound}</span><span>{d().mInbound}</span></article>
            <article class="metric"><span class="metric-value num">{m().totals.outbound}</span><span>{d().mOutbound}</span></article>
            <article class="metric"><span class="metric-value num">{m().automationRate}%</span><span>{d().mRate}</span></article>
            <article class="metric"><span class="metric-value num">{m().automated} × {m().human}</span><span>{d().mSplit}</span></article>
            <article class="metric"><span class="metric-value num">{m().avgResponseSeconds}s</span><span>{d().mAvg}</span></article>
            <article class="metric metric-wide"><h3>{d().byChannel}</h3>
              <For each={m().byChannel}>{(c) => <p>{channelLabel(c.kind)}: <span class="num">{c.n}</span></p>}</For>
              <Show when={m().byChannel.length === 0}><p class="muted">{d().noConvsYet}</p></Show>
            </article>
            <article class="metric metric-wide"><h3>{d().byState}</h3>
              <For each={m().byState}>{(s) => <p>{stateName(s.state)}: <span class="num">{s.n}</span></p>}</For>
            </article>
          </div>
        )}
      </Show>
      <div class="export-box">
        <h3>{d().exportTitle}</h3>
        <div class="export-row">
          <For each={exports()}>{(item) => (
            <a class="btn btn-soft" href={item.href} download=""><Download size={14} />{item.label}</a>
          )}</For>
        </div>
        <p class="muted">{d().exportNote}</p>
      </div>
    </section>
  );
}
