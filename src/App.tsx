import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import {
  BookOpen, ChartNoAxesColumn, CreditCard, Ellipsis, Inbox, ListChecks, LogOut, Palette, PanelLeft,
  PanelLeftClose, Radio, Search,
} from "lucide-solid";
import {
  api, channelLabel, post, t, type Brand, type Locale, type Overview, type ShowToast, type ToastAction, type User,
} from "./lib.js";
import { Landing } from "./Landing.js";
import { Auth } from "./Auth.js";
import { Triage } from "./Triage.js";
import { Base, Rules } from "./Rules.js";
import { Channels } from "./Channels.js";
import { BrandSettings, CreateBrand } from "./BrandSettings.js";
import { Billing } from "./Billing.js";
import { Metrics } from "./Metrics.js";
import { LanguagePicker } from "./LanguagePicker.js";
import { Wordmark } from "./Mark.js";
import { Avatar, ChannelGlyph, Chevron, Popover } from "./ui.js";

type View = "landing" | "auth" | "app";
export type Section = "triage" | "rules" | "base" | "channels" | "brand" | "metrics" | "billing";
export interface Filters { channel: string; state: string; query: string }

const SECTION_ICON = {
  triage: Inbox, rules: ListChecks, base: BookOpen, channels: Radio,
  brand: Palette, metrics: ChartNoAxesColumn, billing: CreditCard,
} as const;
const KINDS = ["instagram", "messenger", "whatsapp"] as const;

export function App(): JSX.Element {
  const [locale, setLocale] = createSignal<Locale>(
    (localStorage.getItem("sazumi-locale") as Locale | null) ?? "pt-BR");
  const [view, setView] = createSignal<View>("landing");
  const [authMode, setAuthMode] = createSignal<"login" | "register" | "forgot" | "reset">("login");
  const [user, setUser] = createSignal<User | null>(null);
  const [brands, setBrands] = createSignal<Brand[]>([]);
  const [brandId, setBrandId] = createSignal(0);
  const [section, setSection] = createSignal<Section>("triage");
  const [filters, setFilters] = createSignal<Filters>({ channel: "", state: "", query: "" });
  const [overview, setOverview] = createSignal<Overview | null>(null);
  const [rail, setRail] = createSignal(localStorage.getItem("sazumi-rail") === "1");
  const [accountOpen, setAccountOpen] = createSignal(false);
  const [moreOpen, setMoreOpen] = createSignal(false);
  const [toast, setToast] = createSignal<{ msg: string; bad: boolean; action?: ToastAction } | null>(null);
  let toastTimer: number | undefined;
  const resetToken = new URLSearchParams(window.location.search).get("reset") ?? "";
  const d = () => t(locale());
  const brand = () => brands().find((b) => b.id === brandId()) ?? brands()[0];

  const showToast: ShowToast = (msg, bad = false, action) => {
    window.clearTimeout(toastTimer);
    setToast({ msg, bad, action });
    toastTimer = window.setTimeout(() => setToast(null), action ? 6500 : 4200);
  };
  async function loadBrands(): Promise<void> {
    const r = await api<{ brands: Brand[] }>("/api/brands");
    setBrands(r.brands);
    if (r.brands[0] && !brandId()) setBrandId(r.brands[0].id);
  }
  async function refreshOverview(): Promise<void> {
    const b = brand();
    if (!b) return;
    try { setOverview(await api<Overview>(`/api/brands/${b.id}/overview`)); } catch { /* sessão caiu */ }
  }
  async function logout(): Promise<void> {
    await post("/api/auth/logout", {});
    setUser(null); setBrands([]); setBrandId(0); setOverview(null);
    setFilters({ channel: "", state: "", query: "" }); setSection("triage"); setView("landing");
  }
  onMount(() => {
    if (resetToken) { setAuthMode("reset"); setView("auth"); }
    const back = new URLSearchParams(window.location.search).get("billing");
    if (back) {
      setSection("billing");
      showToast(back === "ok" ? d().billingOk : d().billingCancel, back !== "ok");
      window.history.replaceState({}, "", window.location.pathname);
    }
    void api<{ user: User }>("/api/auth/me")
      .then(async (r) => { setUser(r.user); await loadBrands(); setView("app"); })
      .catch(() => undefined);
    const timer = window.setInterval(() => { if (view() === "app") void refreshOverview(); }, 15000);
    onCleanup(() => window.clearInterval(timer));
  });
  createEffect(() => { void brand()?.id; void section(); void refreshOverview(); });
  createEffect(() => { localStorage.setItem("sazumi-locale", locale()); document.documentElement.lang = locale(); });
  createEffect(() => { localStorage.setItem("sazumi-rail", rail() ? "1" : "0"); });

  const sections = (): { id: Section; label: string }[] => [
    { id: "triage", label: d().triage }, { id: "rules", label: d().rules },
    { id: "base", label: d().base }, { id: "channels", label: d().channels },
    { id: "brand", label: d().brand }, { id: "metrics", label: d().metrics },
    { id: "billing", label: d().billing },
  ];
  const waitingTotal = () => (overview()?.channels ?? []).reduce((sum, c) => sum + c.waiting, 0);
  const pickChannel = (kind: string): void => {
    setFilters({ ...filters(), channel: kind, state: "" }); setSection("triage");
  };

  return (
    <>
      <Show when={view() === "landing"}>
        <Landing locale={locale()} onLocale={setLocale}
          onStart={() => { setAuthMode("register"); setView("auth"); }}
          onEnter={() => { setAuthMode("login"); setView("auth"); }} />
      </Show>
      <Show when={view() === "auth"}>
        <Auth locale={locale()} onLocale={setLocale} mode={authMode()} resetToken={resetToken}
          onMode={setAuthMode} onBack={() => setView("landing")}
          onUser={(u) => { setUser(u); void loadBrands(); setView("app"); }} />
      </Show>
      <Show when={view() === "app" && user()}>
        <div class="app">
          <header class="topbar">
            <Wordmark size={26} />
            <label class="global-search">
              <Search size={15} aria-hidden="true" />
              <input type="search" value={filters().query} placeholder={d().globalSearch}
                aria-label={d().globalSearch}
                onInput={(e) => { setFilters({ ...filters(), query: e.currentTarget.value }); setSection("triage"); }} />
            </label>
            <span class="topbar-end">
              <LanguagePicker align="end" value={locale()} label={d().language}
                onChange={(v) => setLocale(v as Locale)} />
              <Popover open={accountOpen()} onOpenChange={setAccountOpen} trigger={
                <button type="button" class="account-btn" aria-haspopup="menu" aria-expanded={accountOpen()}
                  aria-label={`${d().account}: ${user()?.name ?? ""}`} onClick={() => setAccountOpen(!accountOpen())}>
                  <Avatar name={user()?.name ?? ""} size={28} />
                  <span class="account-name">{user()?.name}</span><Chevron open={accountOpen()} />
                </button>
              }>
                <div class="account-pop">
                  <p class="account-line"><strong>{user()?.name}</strong>
                    <span class="muted mono">{user()?.email}</span>
                    <span class="plan-tag">{user()?.plan}</span></p>
                  <button type="button" class="menu-item" onClick={() => void logout()}>
                    <LogOut size={14} /> {d().logout}</button>
                </div>
              </Popover>
            </span>
          </header>
          <div class="body">
            <aside class={rail() ? "side rail" : "side"}>
              <button type="button" class="rail-btn" aria-expanded={!rail()}
                aria-label={rail() ? d().sideExpand : d().sideCollapse}
                onClick={() => setRail(!rail())}>
                <Show when={rail()} fallback={<PanelLeftClose size={16} />}><PanelLeft size={16} /></Show>
              </button>
              <nav class="channel-col" aria-label={d().channelsHeading}>
                <h2 class="side-title">{d().channelsHeading}</h2>
                <button type="button" class={section() === "triage" && !filters().channel ? "ch-row active" : "ch-row"}
                  aria-pressed={section() === "triage" && !filters().channel}
                  aria-label={waitingTotal() > 0 ? `${d().allChannelsShort} · ${d().waiting}` : undefined}
                  onClick={() => pickChannel("")}>
                  <span class="ch-ic" aria-hidden="true"><Inbox size={16} /></span>
                  <span class="ch-name">{d().allChannelsShort}</span>
                  <Show when={waitingTotal() > 0}><span class="wait-dot" aria-hidden="true" /></Show>
                </button>
                <For each={KINDS}>{(kind) => {
                  const info = () => overview()?.channels.find((c) => c.kind === kind);
                  const active = () => section() === "triage" && filters().channel === kind;
                  return (
                    <>
                      <button type="button" class={active() ? "ch-row active" : "ch-row"}
                        aria-pressed={active()} aria-label={`${channelLabel(kind)} · ${info()?.connected ? d().channelOn : d().channelOff}${(info()?.waiting ?? 0) > 0 ? ` · ${d().waiting}` : ""}`}
                        onClick={() => pickChannel(active() ? "" : kind)}>
                        <ChannelGlyph kind={kind} />
                        <span class="ch-name">{channelLabel(kind)}
                          <span class={info()?.connected ? "ch-status on" : "ch-status"}>
                            <i aria-hidden="true" />{info()?.connected ? d().channelOn : d().channelOff}</span></span>
                        <Show when={(info()?.waiting ?? 0) > 0}><span class="wait-dot" aria-hidden="true" /></Show>
                      </button>
                      <Show when={active()}>
                        <div class="flyout" role="group" aria-label={d().stateFilter}>
                          <For each={[
                            { id: "", label: d().allStates },
                            { id: "waiting", label: d().waiting },
                            { id: "bot", label: d().bot },
                            { id: "human", label: d().human },
                            { id: "closed", label: d().closed },
                          ]}>{(opt) => (
                            <button type="button" class={filters().state === opt.id ? "fly-row active" : "fly-row"}
                              aria-pressed={filters().state === opt.id}
                              onClick={() => setFilters({ ...filters(), state: opt.id })}>
                              <span>{opt.label}</span>
                            </button>
                          )}</For>
                        </div>
                      </Show>
                    </>
                  );
                }}</For>
              </nav>
              <nav class="dest-col" aria-label={d().destinations}>
                <h2 class="side-title">{d().destinations}</h2>
                <For each={sections()}>{(s) => {
                  const Icon = SECTION_ICON[s.id];
                  return (
                    <button type="button" class={section() === s.id ? "dest active" : "dest"}
                      aria-current={section() === s.id ? "page" : undefined} aria-label={s.label}
                      onClick={() => setSection(s.id)}><Icon size={16} /><span class="dest-label">{s.label}</span></button>
                  );
                }}</For>
              </nav>
            </aside>
            <main class="main" id="main">
              <Show when={brand()} fallback={
                <CreateBrand locale={locale()} toast={showToast}
                  onCreated={(b) => { setBrands([b]); setBrandId(b.id); }} />
              }>
                {(b) => (
                  <>
                    <Show when={section() === "triage"}>
                      <Triage locale={locale()} brand={b()} toast={showToast} onNavigate={setSection}
                        overview={overview()} filters={filters()} onFilters={setFilters} onChanged={() => void refreshOverview()} />
                    </Show>
                    <Show when={section() === "rules"}>
                      <Rules locale={locale()} brand={b()} toast={showToast} onChanged={() => void refreshOverview()} /></Show>
                    <Show when={section() === "base"}>
                      <Base locale={locale()} brand={b()} toast={showToast} onChanged={() => void refreshOverview()} /></Show>
                    <Show when={section() === "channels"}>
                      <Channels locale={locale()} brand={b()} toast={showToast} onChanged={() => void refreshOverview()} /></Show>
                    <Show when={section() === "brand"}>
                      <BrandSettings locale={locale()} brand={b()} toast={showToast}
                        onSaved={(saved) => setBrands(brands().map((x) => x.id === saved.id ? saved : x))} />
                    </Show>
                    <Show when={section() === "metrics"}><Metrics locale={locale()} brand={b()} /></Show>
                    <Show when={section() === "billing" && user()}>
                      {(u) => <Billing locale={locale()} user={u()} toast={showToast}
                        onPlan={(plan) => setUser({ ...u(), plan })} />}
                    </Show>
                  </>
                )}
              </Show>
            </main>
          </div>
          <nav class="bottom-bar" aria-label={d().navMain}>
            <For each={sections().slice(0, 4)}>{(s) => {
              const Icon = SECTION_ICON[s.id];
              return (
                <button type="button" class={section() === s.id ? "bottom-link active" : "bottom-link"}
                  aria-current={section() === s.id ? "page" : undefined}
                  onClick={() => { setMoreOpen(false); setSection(s.id); }}>
                  <Icon size={20} /><span>{s.label}</span>
                  <Show when={s.id === "triage" && waitingTotal() > 0}><i class="bottom-dot" aria-hidden="true" /></Show>
                </button>
              );
            }}</For>
            <button type="button" class={moreOpen() ? "bottom-link active" : "bottom-link"}
              aria-haspopup="menu" aria-expanded={moreOpen()} onClick={() => setMoreOpen(!moreOpen())}>
              <Ellipsis size={20} /><span>{d().more}</span></button>
            <Show when={moreOpen()}>
              <div class="more-sheet" role="menu" aria-label={d().more}>
                <For each={sections().slice(4)}>{(s) => (
                  <button type="button" role="menuitem" class="menu-item"
                    onClick={() => { setMoreOpen(false); setSection(s.id); }}>{s.label}</button>
                )}</For>
                <button type="button" role="menuitem" class="menu-item" onClick={() => void logout()}>{d().logout}</button>
              </div>
            </Show>
          </nav>
        </div>
      </Show>
      <Show when={toast()}>
        {(item) => (
          <div class={item().bad ? "toast toast-bad" : "toast"} role="status">
            <span>{item().msg}</span>
            <Show when={item().action}>
              {(act) => (
                <button type="button" class="toast-action" onClick={() => { act().onClick(); setToast(null); }}>
                  {act().label}
                </button>
              )}
            </Show>
          </div>
        )}
      </Show>
    </>
  );
}
