import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { ArrowLeft, Check, CircleCheck, Send, Tag } from "lucide-solid";
import {
  api, channelLabel, formatWait, post, t,
  type Brand, type Conversation, type Locale, type Message, type Overview, type Rule, type ShowToast,
} from "./lib.js";
import { errorText } from "./errors.js";
import type { Filters, Section } from "./App.js";
import { ActionMenu, Avatar, ChannelGlyph, Info, Popover, RuleSeal, Select, StateTag, type MenuItem } from "./ui.js";

interface Detail {
  conversation: {
    id: number; channelKind: string; channelConnected: boolean; customerName: string;
    state: string; paused: boolean; labels: string; intent: string; lastRule: string;
  };
  messages: Message[];
}

const RANK: Record<string, number> = { waiting: 0, human: 1, bot: 2, closed: 3 };
function sortByWaitTime(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => {
    const r = (RANK[a.state] ?? 2) - (RANK[b.state] ?? 2);
    if (r !== 0) return r;
    const ta = Date.parse(a.lastAt) || 0;
    const tb = Date.parse(b.lastAt) || 0;
    return a.state === "waiting" || a.state === "human" ? ta - tb : tb - ta;
  });
}

export function Triage(props: {
  locale: Locale; brand: Brand; toast: ShowToast; onNavigate: (s: Section) => void;
  overview: Overview | null; filters: Filters; onFilters: (f: Filters) => void; onChanged: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [conversations, setConversations] = createSignal<Conversation[]>([]);
  const [selected, setSelected] = createSignal<number>(0);
  const [detail, setDetail] = createSignal<Detail | null>(null);
  const [reply, setReply] = createSignal("");
  const [labels, setLabels] = createSignal("");
  const [labelsOpen, setLabelsOpen] = createSignal(false);
  const [whyOpen, setWhyOpen] = createSignal(false);
  const [rules, setRules] = createSignal<Rule[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [drawerOpen, setDrawerOpen] = createSignal(false);
  const [busy, setBusy] = createSignal(false);

  const ordered = createMemo(() => sortByWaitTime(conversations()));
  const waitingCount = createMemo(() => conversations().filter((c) => c.state === "waiting").length);
  const hasFilters = () => Boolean(props.filters.channel || props.filters.state || props.filters.query);
  const set = (patch: Partial<Filters>) => props.onFilters({ ...props.filters, ...patch });

  async function load(): Promise<void> {
    const params = new URLSearchParams();
    if (props.filters.channel) params.set("channel", props.filters.channel);
    if (props.filters.state) params.set("state", props.filters.state);
    if (props.filters.query) params.set("q", props.filters.query);
    const r = await api<{ conversations: Conversation[] }>(
      `/api/brands/${props.brand.id}/conversations?${params.toString()}`);
    const sorted = sortByWaitTime(r.conversations);
    setConversations(sorted);
    setLoading(false);
    if (!selected() && sorted[0] && window.matchMedia("(min-width: 901px)").matches) void open(sorted[0].id);
  }
  async function open(id: number): Promise<void> {
    setSelected(id); setLabelsOpen(false); setWhyOpen(false);
    const r = await api<Detail>(`/api/conversations/${id}`);
    setDetail(r); setLabels(r.conversation.labels);
  }
  createEffect(() => { void props.filters.channel; void props.filters.state; void props.filters.query; void load(); });
  onMount(() => {
    const timer = window.setInterval(() => void load().catch(() => undefined), 12000);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawerOpen(false); };
    document.addEventListener("keydown", onKey);
    onCleanup(() => { window.clearInterval(timer); document.removeEventListener("keydown", onKey); });
  });

  async function act(fn: () => Promise<unknown>, ok: string): Promise<boolean> {
    setBusy(true);
    try {
      await fn(); props.toast(ok); await load(); if (selected()) await open(selected()); props.onChanged();
      return true;
    } catch (e) {
      const code = e instanceof Error ? e.message : "error";
      const action = code === "channel-not-configured"
        ? { label: d().openChannels, onClick: () => props.onNavigate("channels") }
        : code === "plan-limit"
          ? { label: d().viewPlans, onClick: () => props.onNavigate("billing") }
          : undefined;
      props.toast(errorText(props.locale, e), true, action);
      return false;
    } finally { setBusy(false); }
  }
  const setState = (id: number, body: Record<string, unknown>, ok: string) =>
    act(() => post(`/api/conversations/${id}/state`, body), ok);
  const stateLabel = (s: string) => ({ waiting: d().waiting, human: d().human, closed: d().closed, bot: d().bot } as Record<string, string>)[s] ?? s;
  const senderLabel = (s: string) => ({ bot: d().senderBot, ai: d().senderAi, human: d().senderHuman, customer: d().senderCustomer } as Record<string, string>)[s] ?? s;

  function contextualAction(conv: Detail["conversation"]): { label: string; run: () => void } {
    if (conv.state === "closed") return { label: d().reopen, run: () => void setState(conv.id, { state: "bot" }, d().toastReopened) };
    if (conv.paused) return { label: d().resume, run: () => void setState(conv.id, { paused: false }, d().toastResumed) };
    if (conv.state === "human") return { label: d().giveBack, run: () => void setState(conv.id, { state: "bot" }, d().toastGiven) };
    return { label: d().handoff, run: () => void setState(conv.id, { state: "human" }, d().toastTaken) };
  }
  function secondaryActions(conv: Detail["conversation"]): MenuItem[] {
    const items: MenuItem[] = [
      { label: d().why, onClick: () => void openWhy() },
      { label: d().labelsBtn, onClick: () => setLabelsOpen(true) },
    ];
    if (conv.state !== "closed") {
      items.push(conv.paused
        ? { label: d().resume, onClick: () => void setState(conv.id, { paused: false }, d().toastResumed) }
        : { label: d().pause, onClick: () => void setState(conv.id, { paused: true }, d().toastPaused) });
      items.push({ label: d().finish, onClick: () => void setState(conv.id, { state: "closed" }, d().toastClosed) });
    }
    return items;
  }
  async function openWhy(): Promise<void> {
    if (rules().length === 0) {
      const r = await api<{ rules: Rule[] }>(`/api/brands/${props.brand.id}/rules`).catch(() => ({ rules: [] as Rule[] }));
      setRules(r.rules);
    }
    setWhyOpen(true);
  }
  const whyRule = (name: string) => rules().find((r) => r.name === name);

  return (
    <section class={drawerOpen() ? "triage detail-open" : "triage"}>
      <header class="triage-head">
        <div class="triage-title">
          <h1>{props.filters.channel ? channelLabel(props.filters.channel) : d().triage}</h1>
          <Info label={d().info} text={d().triageInfo} />
        </div>
        <Show when={waitingCount() > 0}>
          <button type="button"
            class={props.filters.state === "waiting" ? "exception-chip active" : "exception-chip"}
            aria-pressed={props.filters.state === "waiting"}
            onClick={() => set({ state: props.filters.state === "waiting" ? "" : "waiting" })}>
            <span>{d().waiting}</span><strong class="num">{waitingCount()}</strong>
          </button>
        </Show>
      </header>

      <div class="triage-tools">
        <div class="channel-chips" role="group" aria-label={d().channelFilter}>
          <For each={[{ id: "", label: d().allChannelsShort }, { id: "instagram", label: "Instagram" },
            { id: "messenger", label: "Messenger" }, { id: "whatsapp", label: "WhatsApp" }]}>{(c) => (
            <button type="button" class={props.filters.channel === c.id ? "chip active" : "chip"}
              aria-pressed={props.filters.channel === c.id} onClick={() => set({ channel: c.id })}>{c.label}</button>
          )}</For>
        </div>
        <Select ariaLabel={d().stateFilter} value={props.filters.state === "waiting" ? "waiting" : props.filters.state}
          onChange={(v) => set({ state: v })} options={[
            { value: "", label: d().allStates }, { value: "waiting", label: d().waiting },
            { value: "bot", label: d().bot }, { value: "human", label: d().human }, { value: "closed", label: d().closed },
          ]} />
      </div>

      <div class="triage-grid">
        <div class="conv-list" role="list">
          <Show when={!loading() && ordered().length === 0}>
            <Show when={hasFilters()} fallback={
              <Onboarding locale={props.locale} overview={props.overview} onNavigate={props.onNavigate} />
            }>
              <div class="empty-state">
                <p class="empty">{d().emptyConvFiltered}</p>
                <button type="button" class="btn btn-soft" onClick={() => props.onFilters({ channel: "", state: "", query: "" })}>
                  {d().clearFilters}</button>
              </div>
            </Show>
          </Show>
          <For each={ordered()}>{(conv) => (
            <button type="button" role="listitem"
              class={selected() === conv.id ? "conv active" : "conv"}
              onClick={() => { setDrawerOpen(true); void open(conv.id); }}>
              <Avatar name={conv.customerName} />
              <span class="conv-main">
                <span class="conv-top">
                  <strong>{conv.customerName}</strong>
                  <ChannelGlyph kind={conv.channelKind} size={12} />
                  <span class="conv-channel">{channelLabel(conv.channelKind)}</span>
                  <Show when={conv.unread > 0}><span class="unread num" aria-label={`${conv.unread}`}>{conv.unread}</span></Show>
                  <span class={conv.state === "waiting" ? "conv-wait conv-wait-urgent num" : "conv-wait num"}>
                    {formatWait(conv.lastAt, props.locale)}
                  </span>
                </span>
                <span class="conv-text">{conv.lastText}</span>
                <span class="conv-tags">
                  <StateTag state={conv.state} label={stateLabel(conv.state)} />
                  <Show when={conv.paused}><StateTag state="paused" label={d().pausedSeal} /></Show>
                  <Show when={conv.lastRule}><RuleSeal text={`${d().ruleSeal}: ${conv.lastRule}`} /></Show>
                  <Show when={conv.labels}><span class="label-tag"><Tag size={11} />{conv.labels}</span></Show>
                </span>
              </span>
            </button>
          )}</For>
        </div>

        <div class="conv-detail">
          <Show when={detail()} fallback={<p class="empty">{d().selectConv}</p>}>
            {(det) => {
              const ctx = () => contextualAction(det().conversation);
              const closed = () => det().conversation.state === "closed";
              return (
                <>
                  <header class="detail-head">
                    <button type="button" class="btn btn-quiet detail-back" aria-label={d().back}
                      onClick={() => setDrawerOpen(false)}><ArrowLeft size={18} /></button>
                    <Avatar name={det().conversation.customerName} size={38} />
                    <div class="detail-id">
                      <h2>{det().conversation.customerName}</h2>
                      <p class="muted">{channelLabel(det().conversation.channelKind)} · {d().intent}: {det().conversation.intent}
                        {" "}· {det().conversation.channelConnected ? d().channelOn : d().channelOff}</p>
                    </div>
                    <div class="detail-actions">
                      <button type="button" class="btn btn-soft" disabled={busy()} onClick={() => ctx().run()}>
                        {ctx().label}
                      </button>
                      <Popover open={labelsOpen()} onOpenChange={setLabelsOpen}
                        trigger={<ActionMenu label={d().moreActions} items={secondaryActions(det().conversation)} />}>
                        <form class="pop-form" onSubmit={(e) => {
                          e.preventDefault();
                          void act(async () => {
                            await post(`/api/conversations/${det().conversation.id}/state`, { labels: labels() });
                            setLabelsOpen(false);
                          }, d().toastLabels);
                        }}>
                          <label class="field"><span class="field-label">{d().labels}</span>
                            <input value={labels()} onInput={(e) => setLabels(e.currentTarget.value)} /></label>
                          <div class="pop-actions">
                            <button type="button" class="btn btn-soft" onClick={() => setLabelsOpen(false)}>{d().cancel}</button>
                            <button type="submit" class="btn btn-soft">{d().save}</button>
                          </div>
                        </form>
                      </Popover>
                    </div>
                  </header>
                  <Show when={det().conversation.paused || det().conversation.labels || det().conversation.state !== "bot"}>
                    <div class="detail-tags">
                      <StateTag state={det().conversation.state} label={stateLabel(det().conversation.state)} />
                      <Show when={det().conversation.paused}><StateTag state="paused" label={d().pausedSeal} /></Show>
                      <Show when={det().conversation.lastRule}><RuleSeal text={`${d().ruleSeal}: ${det().conversation.lastRule}`} /></Show>
                      <Show when={det().conversation.labels}>
                        <button type="button" class="label-tag label-tag-btn" onClick={() => setLabelsOpen(true)}>
                          <Tag size={11} />{det().conversation.labels}</button>
                      </Show>
                    </div>
                  </Show>
                  <Show when={whyOpen()}>
                    <aside class="why" aria-label={d().whyTitle}>
                      <h3>{d().whyTitle}</h3>
                      <Show when={det().conversation.lastRule} fallback={<p class="muted">{d().whyNone}</p>}>
                        <p><RuleSeal text={det().conversation.lastRule} /></p>
                        <Show when={whyRule(det().conversation.lastRule)} fallback={
                          <p class="muted">{["menu", "humano", "ausencia", "base", "ia-base", "sem-regra", "spam"].includes(det().conversation.lastRule)
                            ? d().whyBuiltin : d().whyRemoved}</p>
                        }>
                          {(rule) => (
                            <dl class="why-grid">
                              <dt>{d().whyKind}</dt><dd>{rule().kind}</dd>
                              <dt>{d().whyTrigger}</dt><dd class="mono">{rule().trigger || "—"}</dd>
                              <dt>{d().whyAction}</dt><dd>{rule().action}</dd>
                              <dt>{d().whyPriority}</dt><dd class="num">{rule().priority}</dd>
                              <dt>{d().whyChannel}</dt><dd>{rule().channelKind}</dd>
                            </dl>
                          )}
                        </Show>
                      </Show>
                      <button type="button" class="btn btn-quiet" onClick={() => setWhyOpen(false)}>{d().close}</button>
                    </aside>
                  </Show>
                  <div class="messages" aria-live="polite">
                    <For each={det().messages.filter((m) => m.status !== "discarded")}>{(m) => (
                      <div class={`msg msg-${m.direction} ${m.status === "draft" ? "msg-draft" : ""}`}>
                        <p>{m.text}</p>
                        <span class="msg-meta">
                          {senderLabel(m.sender)}{m.ruleName ? ` · ${d().ruleSeal}: ${m.ruleName}` : ""}
                          {m.status === "failed" ? ` · ${d().failed}` : ""}
                        </span>
                        <Show when={m.status === "draft"}>
                          <span class="draft-note">{d().draft}</span>
                          <span class="draft-actions">
                            <button type="button" class="btn btn-soft" disabled={busy()}
                              onClick={() => void act(() => post(
                                `/api/conversations/${det().conversation.id}/approve-draft`,
                                { messageId: m.id, approve: true }), d().toastApproved)}><Check size={14} />{d().approve}</button>
                            <button type="button" class="btn btn-quiet" disabled={busy()}
                              onClick={() => void act(() => post(
                                `/api/conversations/${det().conversation.id}/approve-draft`,
                                { messageId: m.id, approve: false }), d().toastDiscarded)}>{d().discard}</button>
                          </span>
                        </Show>
                      </div>
                    )}</For>
                  </div>
                  <form class="reply-box" onSubmit={(e) => {
                    e.preventDefault();
                    if (!reply().trim()) return;
                    void act(async () => {
                      await post(`/api/conversations/${det().conversation.id}/reply`, { text: reply() });
                      setReply("");
                    }, d().toastReplied);
                  }}>
                    <textarea value={reply()} rows="2" placeholder={d().replyPh} aria-label={d().replyPh}
                      onInput={(e) => setReply(e.currentTarget.value)} />
                    <button type="submit" class="btn btn-primary" disabled={busy()}><Send size={14} />{d().send}</button>
                  </form>
                  <Show when={closed()}><p class="muted closed-note"><CircleCheck size={13} /> {d().closed}</p></Show>
                </>
              );
            }}
          </Show>
        </div>
      </div>
    </section>
  );
}

/** Vazio guiado: cada passo reflete dado real da conta (canal conectado, regra, base). */
function Onboarding(props: { locale: Locale; overview: Overview | null; onNavigate: (s: Section) => void }): JSX.Element {
  const d = () => t(props.locale);
  const steps = (): { done: boolean; title: string; text: string; cta: string; to: Section }[] => [
    { done: (props.overview?.counts.channels ?? 0) > 0, title: d().stepChannel, text: d().stepChannelD, cta: d().connectChannel, to: "channels" },
    { done: (props.overview?.counts.rules ?? 0) > 0, title: d().stepRule, text: d().stepRuleD, cta: d().createRule, to: "rules" },
    { done: (props.overview?.counts.faqs ?? 0) > 0, title: d().stepFaq, text: d().stepFaqD, cta: d().addFaq, to: "base" },
  ];
  const next = () => steps().findIndex((s) => !s.done);
  return (
    <div class="onboard">
      <h2>{d().onboardTitle}</h2>
      <p class="muted">{d().emptyConv} {d().emptyConvHint}</p>
      <p>{d().onboardLead}</p>
      <ol class="steps">
        <For each={steps()}>{(step, i) => (
          <li class={step.done ? "step done" : "step"}>
            <span class="step-mark" aria-hidden="true">{step.done ? <Check size={13} /> : i() + 1}</span>
            <span class="step-body"><strong>{step.title}</strong><span class="muted">{step.text}</span></span>
            <span class="step-state">{step.done ? d().stepDone : d().stepOpen}</span>
            <Show when={i() === next()}>
              <button type="button" class="btn btn-primary" onClick={() => props.onNavigate(step.to)}>{step.cta}</button>
            </Show>
          </li>
        )}</For>
      </ol>
    </div>
  );
}
