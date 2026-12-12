import { For, Show, createEffect, createSignal, type JSX } from "solid-js";
import {
  api, channelLabel, post, t,
  type Brand, type Conversation, type Locale, type Message,
} from "./lib.js";
import { Info, Seal } from "./ui.js";

interface Detail {
  conversation: {
    id: number; channelKind: string; channelConnected: boolean; customerName: string;
    state: string; paused: boolean; labels: string; intent: string; lastRule: string;
  };
  messages: Message[];
}

export function Triage(props: {
  locale: Locale; brand: Brand; channelFilter: string; toast: (msg: string, bad?: boolean) => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [conversations, setConversations] = createSignal<Conversation[]>([]);
  const [stateFilter, setStateFilter] = createSignal("");
  const [query, setQuery] = createSignal("");
  const [selected, setSelected] = createSignal<number>(0);
  const [detail, setDetail] = createSignal<Detail | null>(null);
  const [reply, setReply] = createSignal("");
  const [labels, setLabels] = createSignal("");
  const [loading, setLoading] = createSignal(true);

  async function load(): Promise<void> {
    const params = new URLSearchParams();
    if (props.channelFilter) params.set("channel", props.channelFilter);
    if (stateFilter()) params.set("state", stateFilter());
    if (query()) params.set("q", query());
    const r = await api<{ conversations: Conversation[] }>(
      `/api/brands/${props.brand.id}/conversations?${params.toString()}`);
    setConversations(r.conversations);
    setLoading(false);
    if (!selected() && r.conversations[0]) void open(r.conversations[0].id);
  }
  async function open(id: number): Promise<void> {
    setSelected(id);
    const r = await api<Detail>(`/api/conversations/${id}`);
    setDetail(r);
    setLabels(r.conversation.labels);
  }
  createEffect(() => { void props.channelFilter; void stateFilter(); void load(); });

  async function act(fn: () => Promise<unknown>, ok: string): Promise<void> {
    try { await fn(); props.toast(ok); await load(); if (selected()) await open(selected()); }
    catch (e) {
      const code = e instanceof Error ? e.message : "error";
      props.toast(d().errors[code] ?? d().errors["error"] ?? code, true);
    }
  }
  const stateLabel = (s: string) => s === "waiting" ? d().waiting : s === "human" ? d().human : d().bot;

  return (
    <section class="triage">
      <div class="triage-tools">
        <div class="state-tabs" role="tablist" aria-label={d().triage}>
          <For each={[["", d().allChannels], ["waiting", d().waiting], ["bot", d().bot], ["human", d().human]]}>
            {([value, label]) => (
              <button type="button" role="tab" aria-selected={stateFilter() === value}
                class={stateFilter() === value ? "state-tab active" : "state-tab"}
                onClick={() => setStateFilter(value ?? "")}>{label}</button>
            )}
          </For>
        </div>
        <input class="search" type="search" placeholder={d().search} value={query()}
          aria-label={d().search}
          onInput={(e) => { setQuery(e.currentTarget.value); void load(); }} />
        <Info text="Cada conversa carrega o selo da regra que respondeu. Pausar vale só para aquela conversa; a automação das outras continua." />
      </div>
      <div class="triage-grid">
        <div class="conv-list" role="list">
          <Show when={!loading() && conversations().length === 0}>
            <p class="empty">{d().emptyConv}</p>
          </Show>
          <For each={conversations()}>{(conv) => (
            <button type="button" role="listitem"
              class={selected() === conv.id ? "conv active" : "conv"}
              onClick={() => void open(conv.id)}>
              <span class="conv-trail" aria-hidden="true"><span class={`trail-node node-${conv.channelKind}`} /></span>
              <span class="conv-main">
                <span class="conv-top">
                  <strong>{conv.customerName}</strong>
                  <span class="conv-channel">{channelLabel(conv.channelKind)}</span>
                  <Show when={conv.unread > 0}><span class="unread">{conv.unread}</span></Show>
                </span>
                <span class="conv-text">{conv.lastText}</span>
                <span class="conv-seals">
                  <Seal text={stateLabel(conv.state)} tone={conv.state} />
                  <Show when={conv.lastRule}><Seal text={`${d().ruleSeal}: ${conv.lastRule}`} /></Show>
                  <Show when={conv.paused}><Seal text="pausada" tone="paused" /></Show>
                  <Show when={conv.labels}><Seal text={conv.labels} tone="label" /></Show>
                </span>
              </span>
            </button>
          )}</For>
        </div>
        <div class="conv-detail">
          <Show when={detail()} fallback={<p class="empty">Escolho uma conversa na trilha para ver o histórico e o selo da regra.</p>}>
            {(det) => (
              <>
                <header class="detail-head">
                  <div>
                    <h2>{det().conversation.customerName}</h2>
                    <p class="muted">{channelLabel(det().conversation.channelKind)} · {d().intent}: {det().conversation.intent}
                      {" "}· {det().conversation.channelConnected ? d().connected : d().disconnected}</p>
                  </div>
                  <div class="detail-actions">
                    <button type="button" class="btn btn-soft"
                      onClick={() => void act(() => post(`/api/conversations/${det().conversation.id}/state`,
                        { paused: !det().conversation.paused }), det().conversation.paused ? d().resume : d().pause)}>
                      {det().conversation.paused ? d().resume : d().pause}
                    </button>
                    <button type="button" class="btn btn-soft"
                      onClick={() => void act(() => post(`/api/conversations/${det().conversation.id}/state`,
                        { state: det().conversation.state === "human" ? "bot" : "human" }), d().save)}>
                      {det().conversation.state === "human" ? d().giveBack : d().handoff}
                    </button>
                  </div>
                </header>
                <div class="messages">
                  <For each={det().messages.filter((m) => m.status !== "discarded")}>{(m) => (
                    <div class={`msg msg-${m.direction} ${m.status === "draft" ? "msg-draft" : ""}`}>
                      <p>{m.text}</p>
                      <span class="msg-meta">
                        {m.sender}{m.ruleName ? ` · ${d().ruleSeal}: ${m.ruleName}` : ""}
                        {m.status === "failed" ? " · falhou" : ""}
                      </span>
                      <Show when={m.status === "draft"}>
                        <span class="draft-note">{d().draft}</span>
                        <span class="draft-actions">
                          <button type="button" class="btn btn-coral"
                            onClick={() => void act(() => post(
                              `/api/conversations/${det().conversation.id}/approve-draft`,
                              { messageId: m.id, approve: true }), d().approve)}>{d().approve}</button>
                          <button type="button" class="btn btn-soft"
                            onClick={() => void act(() => post(
                              `/api/conversations/${det().conversation.id}/approve-draft`,
                              { messageId: m.id, approve: false }), d().discard)}>{d().discard}</button>
                        </span>
                      </Show>
                    </div>
                  )}</For>
                </div>
                <form class="reply-box" onSubmit={(e) => {
                  e.preventDefault();
                  void act(async () => {
                    await post(`/api/conversations/${det().conversation.id}/reply`, { text: reply() });
                    setReply("");
                  }, d().send);
                }}>
                  <textarea value={reply()} rows="2" placeholder={d().replyPh} aria-label={d().replyPh}
                    onInput={(e) => setReply(e.currentTarget.value)} />
                  <button type="submit" class="btn btn-coral">{d().send}</button>
                </form>
                <form class="labels-box" onSubmit={(e) => {
                  e.preventDefault();
                  void act(() => post(`/api/conversations/${det().conversation.id}/state`,
                    { labels: labels() }), d().save);
                }}>
                  <label class="field"><span class="field-label">{d().labels}</span>
                    <input value={labels()} onInput={(e) => setLabels(e.currentTarget.value)} /></label>
                  <button type="submit" class="btn btn-soft">{d().save}</button>
                </form>
              </>
            )}
          </Show>
        </div>
      </div>
    </section>
  );
}
