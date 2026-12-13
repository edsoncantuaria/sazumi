import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import {
  api, channelLabel, formatWait, post, t,
  type Brand, type Conversation, type Locale, type Message, type ShowToast,
} from "./lib.js";
import type { Section } from "./App.js";
import { ActionMenu, Info, Popover, Seal, Select, type MenuItem } from "./ui.js";

interface Detail {
  conversation: {
    id: number; channelKind: string; channelConnected: boolean; customerName: string;
    state: string; paused: boolean; labels: string; intent: string; lastRule: string;
  };
  messages: Message[];
}

function sortByWaitTime(list: Conversation[]): Conversation[] {
  const rank = (s: string) => (s === "waiting" ? 0 : s === "human" ? 1 : 2);
  return [...list].sort((a, b) => {
    const r = rank(a.state) - rank(b.state);
    if (r !== 0) return r;
    const ta = Date.parse(a.lastAt) || 0;
    const tb = Date.parse(b.lastAt) || 0;
    return a.state === "bot" ? tb - ta : ta - tb;
  });
}

export function Triage(props: {
  locale: Locale; brand: Brand; toast: ShowToast; onNavigate: (s: Section) => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [conversations, setConversations] = createSignal<Conversation[]>([]);
  const [channelFilter, setChannelFilter] = createSignal("");
  const [stateFilter, setStateFilter] = createSignal("");
  const [query, setQuery] = createSignal("");
  const [selected, setSelected] = createSignal<number>(0);
  const [detail, setDetail] = createSignal<Detail | null>(null);
  const [reply, setReply] = createSignal("");
  const [labels, setLabels] = createSignal("");
  const [labelsOpen, setLabelsOpen] = createSignal(false);
  const [loading, setLoading] = createSignal(true);
  const [drawerOpen, setDrawerOpen] = createSignal(false);

  onMount(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawerOpen(false); };
    document.addEventListener("keydown", onKey);
    onCleanup(() => document.removeEventListener("keydown", onKey));
  });

  const ordered = createMemo(() => sortByWaitTime(conversations()));
  const waitingCount = createMemo(() => conversations().filter((c) => c.state === "waiting").length);
  const hasFilters = () => Boolean(channelFilter() || stateFilter() || query());

  async function load(): Promise<void> {
    const params = new URLSearchParams();
    if (channelFilter()) params.set("channel", channelFilter());
    if (stateFilter()) params.set("state", stateFilter());
    if (query()) params.set("q", query());
    const r = await api<{ conversations: Conversation[] }>(
      `/api/brands/${props.brand.id}/conversations?${params.toString()}`);
    const sorted = sortByWaitTime(r.conversations);
    setConversations(sorted);
    setLoading(false);
    if (!selected() && sorted[0]) void open(sorted[0].id);
  }
  async function open(id: number): Promise<void> {
    setSelected(id);
    setLabelsOpen(false);
    const r = await api<Detail>(`/api/conversations/${id}`);
    setDetail(r);
    setLabels(r.conversation.labels);
  }
  createEffect(() => { void channelFilter(); void stateFilter(); void load(); });

  async function act(fn: () => Promise<unknown>, ok: string): Promise<void> {
    try { await fn(); props.toast(ok); await load(); if (selected()) await open(selected()); }
    catch (e) {
      const code = e instanceof Error ? e.message : "error";
      const action = code === "channel-not-configured"
        ? { label: d().openChannels, onClick: () => props.onNavigate("channels") }
        : code === "plan-limit"
          ? { label: d().viewPlans, onClick: () => props.onNavigate("billing") }
          : undefined;
      props.toast(d().errors[code] ?? d().errors["error"] ?? code, true, action);
    }
  }
  const stateLabel = (s: string) => s === "waiting" ? d().waiting : s === "human" ? d().human : d().bot;

  function contextualAction(conv: Detail["conversation"]): { label: string; run: () => void } {
    if (conv.paused) {
      return {
        label: d().resume,
        run: () => void act(() => post(`/api/conversations/${conv.id}/state`, { paused: false }), d().resume),
      };
    }
    if (conv.state === "human") {
      return {
        label: d().giveBack,
        run: () => void act(() => post(`/api/conversations/${conv.id}/state`, { state: "bot" }), d().giveBack),
      };
    }
    return {
      label: d().handoff,
      run: () => void act(() => post(`/api/conversations/${conv.id}/state`, { state: "human" }), d().handoff),
    };
  }

  function secondaryActions(conv: Detail["conversation"]): MenuItem[] {
    const items: MenuItem[] = [
      { label: d().labelsBtn, onClick: () => setLabelsOpen(true) },
    ];
    if (!conv.paused) {
      items.push({
        label: d().pause,
        onClick: () => void act(() => post(`/api/conversations/${conv.id}/state`, { paused: true }), d().pause),
      });
    } else {
      items.push({
        label: conv.state === "human" ? d().giveBack : d().handoff,
        onClick: () => void act(
          () => post(`/api/conversations/${conv.id}/state`, { state: conv.state === "human" ? "bot" : "human" }),
          conv.state === "human" ? d().giveBack : d().handoff),
      });
    }
    return items;
  }

  return (
    <section class={drawerOpen() ? "triage detail-open" : "triage"}>
      <Show when={drawerOpen()}>
        <div class="detail-back" onClick={() => setDrawerOpen(false)} />
      </Show>
      <header class="triage-head">
        <div class="triage-title">
          <h1>{d().triage}</h1>
          <Info text={d().triageInfo} />
        </div>
        <Show when={waitingCount() > 0}>
          <button type="button"
            class={stateFilter() === "waiting" ? "exception-chip active" : "exception-chip"}
            aria-pressed={stateFilter() === "waiting"}
            onClick={() => setStateFilter(stateFilter() === "waiting" ? "" : "waiting")}>
            <span class="exception-dot" aria-hidden="true" />
            <span>{d().waiting}</span>
            <strong class="num">{waitingCount()}</strong>
          </button>
        </Show>
      </header>

      <div class="triage-tools">
        <input class="search" type="search" placeholder={d().search} value={query()}
          aria-label={d().search}
          onInput={(e) => { setQuery(e.currentTarget.value); void load(); }} />
        <Select ariaLabel={d().channelFilter} value={channelFilter()} onChange={setChannelFilter} options={[
          { value: "", label: d().allChannels },
          { value: "instagram", label: "Instagram" },
          { value: "messenger", label: "Messenger" },
          { value: "whatsapp", label: "WhatsApp" },
        ]} />
        <Select ariaLabel={d().stateFilter}
          value={stateFilter() === "waiting" ? "" : stateFilter()}
          onChange={setStateFilter} options={[
            { value: "", label: d().allStates },
            { value: "bot", label: d().bot },
            { value: "human", label: d().human },
          ]} />
      </div>

      <div class="triage-grid">
        <div class="conv-list" role="list">
          <Show when={!loading() && ordered().length === 0}>
            <div class="empty-state">
              <p class="empty">{hasFilters() ? d().emptyConvFiltered : d().emptyConv}</p>
              <Show when={hasFilters()} fallback={
                <button type="button" class="btn btn-coral" onClick={() => props.onNavigate("channels")}>
                  {d().connectChannel}
                </button>
              }>
                <button type="button" class="btn btn-soft" onClick={() => {
                  setChannelFilter(""); setStateFilter(""); setQuery(""); void load();
                }}>{d().clearFilters}</button>
              </Show>
            </div>
          </Show>
          <For each={ordered()}>{(conv) => (
            <button type="button" role="listitem"
              class={selected() === conv.id ? "conv active" : "conv"}
              onClick={() => { setDrawerOpen(true); void open(conv.id); }}>
              <span class={`conv-trail trail-${conv.channelKind}`} aria-hidden="true">
                <span class={`trail-node node-${conv.channelKind}`} />
              </span>
              <span class="conv-main">
                <span class="conv-top">
                  <strong>{conv.customerName}</strong>
                  <span class="conv-channel">{channelLabel(conv.channelKind)}</span>
                  <Show when={conv.unread > 0}><span class="unread">{conv.unread}</span></Show>
                  <span class={conv.state === "waiting" ? "conv-wait conv-wait-urgent num" : "conv-wait num"}>
                    {formatWait(conv.lastAt, props.locale)}
                  </span>
                </span>
                <span class="conv-text">{conv.lastText}</span>
                <span class="conv-seals">
                  <Seal text={stateLabel(conv.state)} tone={conv.state} />
                  <Show when={conv.lastRule}><Seal text={`${d().ruleSeal}: ${conv.lastRule}`} /></Show>
                  <Show when={conv.paused}>
                    <span class="seal-icon seal-icon-paused" title={d().pausedSeal}
                      role="img" aria-label={d().pausedSeal}>
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <rect x="2" y="1.5" width="3" height="9" rx="0.5" fill="currentColor" />
                        <rect x="7" y="1.5" width="3" height="9" rx="0.5" fill="currentColor" />
                      </svg>
                    </span>
                  </Show>
                  <Show when={conv.labels}>
                    <span class="seal-icon" title={conv.labels} role="img"
                      aria-label={`${d().labelsBtn}: ${conv.labels}`}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path d="M12 2H2v10l9.3 9.3a1 1 0 0 0 1.4 0l8.6-8.6a1 1 0 0 0 0-1.4L12 2z" />
                        <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
                      </svg>
                    </span>
                  </Show>
                </span>
              </span>
            </button>
          )}</For>
        </div>

        <div class="conv-detail">
          <Show when={detail()} fallback={<p class="empty">{d().selectConv}</p>}>
            {(det) => {
              const ctx = () => contextualAction(det().conversation);
              return (
                <>
                  <header class="detail-head">
                    <div>
                      <h2>{det().conversation.customerName}</h2>
                      <p class="muted">{channelLabel(det().conversation.channelKind)} · {d().intent}: {det().conversation.intent}
                        {" "}· {det().conversation.channelConnected ? d().connected : d().disconnected}</p>
                      <Show when={det().conversation.labels || det().conversation.paused}>
                        <div class="detail-labels">
                          <Show when={det().conversation.paused}>
                            <Seal text={d().pausedSeal} tone="paused" />
                          </Show>
                          <Show when={det().conversation.labels}>
                            <button type="button" class="label-chip-btn" onClick={() => setLabelsOpen(true)}>
                              <Seal text={det().conversation.labels} tone="label" />
                            </button>
                          </Show>
                        </div>
                      </Show>
                    </div>
                    <div class="detail-actions">
                      <button type="button" class="btn btn-soft detail-close"
                        aria-label={d().close} onClick={() => setDrawerOpen(false)}>×</button>
                      <button type="button" class="btn btn-soft" onClick={() => ctx().run()}>
                        {ctx().label}
                      </button>
                      <Popover open={labelsOpen()} onOpenChange={setLabelsOpen}
                        trigger={
                          <ActionMenu label={d().moreActions} items={secondaryActions(det().conversation)} />
                        }>
                        <form class="pop-form" onSubmit={(e) => {
                          e.preventDefault();
                          void act(async () => {
                            await post(`/api/conversations/${det().conversation.id}/state`, { labels: labels() });
                            setLabelsOpen(false);
                          }, d().save);
                        }}>
                          <label class="field"><span class="field-label">{d().labels}</span>
                            <input value={labels()} onInput={(e) => setLabels(e.currentTarget.value)} /></label>
                          <div class="pop-actions">
                            <button type="button" class="btn btn-soft" onClick={() => setLabelsOpen(false)}>{d().cancel}</button>
                            <button type="submit" class="btn btn-coral">{d().save}</button>
                          </div>
                        </form>
                      </Popover>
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
                </>
              );
            }}
          </Show>
        </div>
      </div>
    </section>
  );
}
