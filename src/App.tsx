import { For, Show, createEffect, createSignal, onMount, type JSX } from "solid-js";
import { api, post, t, type Brand, type Locale, type User } from "./lib.js";
import { Landing } from "./Landing.js";
import { Auth } from "./Auth.js";
import { Triage } from "./Triage.js";
import { Base, Rules } from "./Rules.js";
import { Billing, BrandSettings, Channels, Metrics } from "./Manage.js";
import { LogoPicker, Select } from "./ui.js";

type View = "landing" | "auth" | "app";
type Section = "triage" | "rules" | "base" | "channels" | "brand" | "metrics" | "billing";

export function App(): JSX.Element {
  const [locale, setLocale] = createSignal<Locale>(
    (localStorage.getItem("rivta-locale") as Locale | null) ?? "pt-BR");
  const [view, setView] = createSignal<View>("landing");
  const [authMode, setAuthMode] = createSignal<"login" | "register" | "forgot" | "reset">("login");
  const [user, setUser] = createSignal<User | null>(null);
  const [brands, setBrands] = createSignal<Brand[]>([]);
  const [brandId, setBrandId] = createSignal(0);
  const [section, setSection] = createSignal<Section>("triage");
  const [channelFilter, setChannelFilter] = createSignal("");
  const [toast, setToast] = createSignal("");
  const [toastBad, setToastBad] = createSignal(false);
  const resetToken = new URLSearchParams(window.location.search).get("reset") ?? "";
  const d = () => t(locale());
  const brand = () => brands().find((b) => b.id === brandId()) ?? brands()[0];

  function showToast(msg: string, bad = false): void {
    setToast(msg); setToastBad(bad);
    window.setTimeout(() => setToast(""), 4200);
  }
  async function loadBrands(): Promise<void> {
    const r = await api<{ brands: Brand[] }>("/api/brands");
    setBrands(r.brands);
    if (r.brands[0] && !brandId()) setBrandId(r.brands[0].id);
  }
  onMount(() => {
    if (resetToken) { setAuthMode("reset"); setView("auth"); }
    void api<{ user: User }>("/api/auth/me")
      .then(async (r) => { setUser(r.user); await loadBrands(); setView("app"); })
      .catch(() => undefined);
  });
  createEffect(() => { localStorage.setItem("rivta-locale", locale()); document.documentElement.lang = locale(); });

  const sections = (): { id: Section; label: string }[] => [
    { id: "triage", label: d().triage }, { id: "rules", label: d().rules },
    { id: "base", label: d().base }, { id: "channels", label: d().channels },
    { id: "brand", label: d().brand }, { id: "metrics", label: d().metrics },
    { id: "billing", label: d().billing },
  ];
  const trails = [
    { kind: "", label: () => d().allChannels },
    { kind: "instagram", label: () => "Instagram" },
    { kind: "messenger", label: () => "Messenger" },
    { kind: "whatsapp", label: () => "WhatsApp" },
  ];

  return (
    <>
      <Show when={view() === "landing"}>
        <Landing locale={locale()} onLocale={setLocale}
          onStart={() => { setAuthMode("register"); setView("auth"); }}
          onEnter={() => { setAuthMode("login"); setView("auth"); }} />
      </Show>
      <Show when={view() === "auth"}>
        <Auth locale={locale()} mode={authMode()} resetToken={resetToken}
          onMode={setAuthMode} onBack={() => setView("landing")}
          onUser={(u) => { setUser(u); void loadBrands(); setView("app"); }} />
      </Show>
      <Show when={view() === "app" && user()}>
        <div class="shell">
          <aside class="rail" aria-label={d().channels}>
            <span class="wordmark wordmark-dark"><span class="mark" aria-hidden="true">R</span>Rivta</span>
            <div class="rail-trails">
              <For each={trails}>{(trail) => (
                <button type="button"
                  class={channelFilter() === trail.kind ? "trail-btn active" : "trail-btn"}
                  aria-pressed={channelFilter() === trail.kind}
                  onClick={() => { setChannelFilter(trail.kind); setSection("triage"); }}>
                  <span class={`trail-node node-${trail.kind || "all"}`} aria-hidden="true" />
                  <span class="trail-btn-label">{trail.label()}</span>
                </button>
              )}</For>
            </div>
            <nav class="rail-nav" aria-label="Rivta">
              <For each={sections()}>{(s) => (
                <button type="button" class={section() === s.id ? "rail-link active" : "rail-link"}
                  aria-current={section() === s.id ? "page" : undefined}
                  onClick={() => setSection(s.id)}>{s.label}</button>
              )}</For>
            </nav>
            <div class="rail-foot">
              <Select value={locale()} onChange={(v) => setLocale(v as Locale)} options={[
                { value: "pt-BR", label: "Português" }, { value: "en", label: "English" },
                { value: "es", label: "Español" }]} />
              <span class="rail-user">{user()?.name} · {user()?.plan}</span>
              <button type="button" class="btn btn-soft" onClick={() => void (async () => {
                await post("/api/auth/logout", {}); setUser(null); setView("landing");
              })()}>{d().logout}</button>
            </div>
          </aside>
          <main class="main">
            <Show when={brands().length > 1}>
              <Select label={d().brand} value={String(brand()?.id ?? "")}
                onChange={(v) => setBrandId(Number(v))}
                options={brands().map((b) => ({ value: String(b.id), label: b.name }))} />
            </Show>
            <Show when={brand()} fallback={
              <CreateBrand locale={locale()} toast={showToast}
                onCreated={(b) => { setBrands([b]); setBrandId(b.id); }} />
            }>
              {(b) => (
                <>
                  <Show when={section() === "triage"}>
                    <Triage locale={locale()} brand={b()} channelFilter={channelFilter()} toast={showToast} />
                  </Show>
                  <Show when={section() === "rules"}><Rules locale={locale()} brand={b()} toast={showToast} /></Show>
                  <Show when={section() === "base"}><Base locale={locale()} brand={b()} toast={showToast} /></Show>
                  <Show when={section() === "channels"}><Channels locale={locale()} brand={b()} toast={showToast} /></Show>
                  <Show when={section() === "brand"}>
                    <BrandSettings locale={locale()} brand={b()} toast={showToast}
                      onSaved={(saved) => setBrands(brands().map((x) => x.id === saved.id ? saved : x))} />
                  </Show>
                  <Show when={section() === "metrics"}><Metrics locale={locale()} brand={b()} /></Show>
                  <Show when={section() === "billing" && user()}>
                    {(u) => <Billing locale={locale()} user={u()} toast={showToast} />}
                  </Show>
                </>
              )}
            </Show>
          </main>
          <nav class="bottom-bar" aria-label="Rivta">
            <For each={sections().slice(0, 5)}>{(s) => (
              <button type="button" class={section() === s.id ? "bottom-link active" : "bottom-link"}
                aria-current={section() === s.id ? "page" : undefined}
                onClick={() => setSection(s.id)}>{s.label}</button>
            )}</For>
          </nav>
        </div>
      </Show>
      <Show when={toast()}>
        <div class={toastBad() ? "toast toast-bad" : "toast"} role="status">{toast()}</div>
      </Show>
    </>
  );
}

function CreateBrand(props: {
  locale: Locale; toast: (msg: string, bad?: boolean) => void; onCreated: (b: Brand) => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [name, setName] = createSignal("");
  const [logo, setLogo] = createSignal<File | null>(null);
  return (
    <section class="panel-section create-brand">
      <h2>{d().createBrand}</h2>
      <p class="muted">Minha marca é quem responde: logo, horário, menu e ausência vivem nela.</p>
      <form class="form-grid" onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          const form = new FormData();
          form.set("name", name());
          form.set("locale", props.locale);
          form.set("menuMessage", "Oi, {{nome}}! Digite 1 para preços, 2 para horários ou 3 para falar com uma pessoa.");
          form.set("awayMessage", "Oi, {{nome}}! Agora estamos fora do horário da {{marca}}. Deixe sua mensagem que respondo no próximo horário de atendimento.");
          if (logo()) form.set("logo", logo() as File);
          try {
            const r = await api<{ brand: Brand }>("/api/brands", { method: "POST", body: form });
            props.onCreated(r.brand); props.toast(d().save);
          } catch (err) {
            const code = err instanceof Error ? err.message : "error";
            props.toast(d().errors[code] ?? code, true);
          }
        })();
      }}>
        <LogoPicker label={d().logo} choose={d().chooseLogo} removeLabel={d().removeLogo}
          onFile={setLogo} onRemove={() => setLogo(null)} />
        <label class="field"><span class="field-label">{d().brandName}</span>
          <input value={name()} required onInput={(e) => setName(e.currentTarget.value)} /></label>
        <button type="submit" class="btn btn-coral">{d().createBrand}</button>
      </form>
    </section>
  );
}
