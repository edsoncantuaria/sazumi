import { For, Show, createEffect, createSignal, type JSX } from "solid-js";
import {
  api, channelLabel, money, post, t,
  type Brand, type Channel, type Locale, type ShowToast, type User,
} from "./lib.js";
import { ActionMenu, Info, LogoPicker, Modal, Select } from "./ui.js";

export function Channels(props: {
  locale: Locale; brand: Brand; toast: ShowToast;
}): JSX.Element {
  const d = () => t(props.locale);
  const [channels, setChannels] = createSignal<Channel[]>([]);
  const [showForm, setShowForm] = createSignal(false);
  const [kind, setKind] = createSignal("instagram");
  const [externalId, setExternalId] = createSignal("");
  const [displayName, setDisplayName] = createSignal("");
  const [token, setToken] = createSignal("");
  const [appSecret, setAppSecret] = createSignal("");
  async function load(): Promise<void> {
    const r = await api<{ channels: Channel[] }>(`/api/brands/${props.brand.id}/channels`);
    setChannels(r.channels);
  }
  createEffect(() => { void load(); });
  return (
    <section class="panel-section">
      <header class="section-head">
        <h1>{d().channels} <Info text="Só APIs oficiais: Instagram/Messenger pela Meta Graph e WhatsApp Cloud. O token fica cifrado no servidor e nunca volta para a tela. Sem token, o canal fica desconectado e nada é enviado." /></h1>
        <button type="button" class="btn btn-coral" onClick={() => setShowForm(true)}>{d().connectChannel}</button>
      </header>
      <Show when={channels().length > 0} fallback={
        <div class="empty-state">
          <p class="empty">Nenhum canal conectado. Sem canal, regras e base ficam organizadas, mas nada é enviado.</p>
          <button type="button" class="btn btn-coral" onClick={() => setShowForm(true)}>{d().connectChannel}</button>
        </div>
      }>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Canal</th><th>Conta</th><th>Estado</th><th>Webhook</th><th /></tr></thead>
          <tbody>
            <For each={channels()}>{(ch) => (
              <tr>
                <td><strong>{channelLabel(ch.kind)}</strong></td>
                <td>{ch.displayName || ch.externalId}<span class="cell-sub">{ch.externalId}</span></td>
                <td>{ch.hasToken ? d().connected : d().disconnected}
                  <Show when={ch.lastError}><span class="cell-sub cell-bad">{ch.lastError}</span></Show></td>
                <td class="mono">/api/webhooks/{ch.kind === "whatsapp" ? "whatsapp" : "meta"}
                  <span class="cell-sub">verify: {ch.verifyToken}</span></td>
                <td class="row-actions"><Show when={ch.hasToken}>
                  <ActionMenu label={d().moreActions} items={[
                    {
                      label: "Desconectar", danger: true,
                      onClick: () => void (async () => {
                        await api(`/api/channels/${ch.id}`, { method: "DELETE" });
                        props.toast(d().disconnected); await load();
                      })(),
                    },
                  ]} />
                </Show></td>
              </tr>
            )}</For>
          </tbody>
        </table></div>
      </Show>
      <Show when={showForm()}>
        <Modal title={d().connectChannel} onClose={() => setShowForm(false)}>
          <form class="form-grid" onSubmit={(e) => {
            e.preventDefault();
            void (async () => {
              try {
                await post(`/api/brands/${props.brand.id}/channels`, {
                  kind: kind(), externalId: externalId(), displayName: displayName(),
                  token: token(), appSecret: appSecret(),
                });
                setExternalId(""); setDisplayName(""); setToken(""); setAppSecret("");
                setShowForm(false); props.toast(d().connected); await load();
              } catch (err) {
                const code = err instanceof Error ? err.message : "error";
                props.toast(d().errors[code] ?? code, true);
              }
            })();
          }}>
            <Select label="Canal oficial" value={kind()} onChange={setKind} options={[
              { value: "instagram", label: "Instagram" }, { value: "messenger", label: "Messenger" },
              { value: "whatsapp", label: "WhatsApp Cloud" }]} />
            <label class="field"><span class="field-label">ID da conta / phone number ID</span>
              <input value={externalId()} required onInput={(e) => setExternalId(e.currentTarget.value)} /></label>
            <label class="field"><span class="field-label">Nome na triagem</span>
              <input value={displayName()} onInput={(e) => setDisplayName(e.currentTarget.value)} /></label>
            <label class="field"><span class="field-label">Token oficial (fica cifrado)</span>
              <input type="password" value={token()} required autocomplete="off"
                onInput={(e) => setToken(e.currentTarget.value)} /></label>
            <label class="field field-wide"><span class="field-label">App secret (assina o webhook)</span>
              <input type="password" value={appSecret()} autocomplete="off"
                onInput={(e) => setAppSecret(e.currentTarget.value)} /></label>
            <div class="form-actions">
              <button type="button" class="btn btn-soft" onClick={() => setShowForm(false)}>{d().cancel}</button>
              <button type="submit" class="btn btn-coral">{d().connectChannel}</button>
            </div>
          </form>
        </Modal>
      </Show>
    </section>
  );
}

export function BrandSettings(props: {
  locale: Locale; brand: Brand; toast: ShowToast;
  onSaved: (b: Brand) => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [name, setName] = createSignal(props.brand.name);
  const [description, setDescription] = createSignal(props.brand.description);
  const [away, setAway] = createSignal(props.brand.awayMessage);
  const [menu, setMenu] = createSignal(props.brand.menuMessage);
  const [open, setOpen] = createSignal(props.brand.hours.open);
  const [close, setClose] = createSignal(props.brand.hours.close);
  const [aiApproval, setAiApproval] = createSignal(props.brand.aiApproval);
  const [aiEnabled, setAiEnabled] = createSignal(props.brand.aiEnabled);
  const [logoFile, setLogoFile] = createSignal<File | null>(null);
  const [removeLogo, setRemoveLogo] = createSignal(false);
  return (
    <section class="panel-section">
      <header class="section-head"><h1>{d().brand}</h1></header>
      <form class="form-grid" onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          const form = new FormData();
          form.set("name", name()); form.set("description", description());
          form.set("awayMessage", away()); form.set("menuMessage", menu());
          form.set("hours", JSON.stringify({ open: open(), close: close(), days: [1, 2, 3, 4, 5, 6] }));
          form.set("aiApproval", aiApproval() ? "1" : "0");
          form.set("aiEnabled", aiEnabled() ? "1" : "0");
          if (logoFile()) form.set("logo", logoFile() as File);
          if (removeLogo()) form.set("removeLogo", "1");
          try {
            const r = await api<{ brand: Brand }>(`/api/brands/${props.brand.id}`,
              { method: "PATCH", body: form });
            props.onSaved(r.brand); props.toast(d().save);
          } catch (err) {
            const code = err instanceof Error ? err.message : "error";
            props.toast(d().errors[code] ?? code, true);
          }
        })();
      }}>
        <LogoPicker label={d().logo} choose={d().chooseLogo} removeLabel={d().removeLogo}
          currentUrl={props.brand.hasLogo ? `/api/brands/${props.brand.id}/logo` : undefined}
          onFile={(f) => { setLogoFile(f); if (f) setRemoveLogo(false); }}
          onRemove={() => setRemoveLogo(true)} />
        <label class="field"><span class="field-label">{d().brandName}</span>
          <input value={name()} required onInput={(e) => setName(e.currentTarget.value)} /></label>
        <label class="field field-wide"><span class="field-label">O que a marca faz</span>
          <input value={description()} onInput={(e) => setDescription(e.currentTarget.value)} /></label>
        <label class="field"><span class="field-label">Abre às</span>
          <input value={open()} placeholder="09:00" onInput={(e) => setOpen(e.currentTarget.value)} /></label>
        <label class="field"><span class="field-label">Fecha às</span>
          <input value={close()} placeholder="18:00" onInput={(e) => setClose(e.currentTarget.value)} /></label>
        <label class="field field-wide"><span class="field-label">Mensagem de ausência (fora do horário)</span>
          <textarea rows="2" value={away()} onInput={(e) => setAway(e.currentTarget.value)} /></label>
        <label class="field field-wide"><span class="field-label">Menu automático sem regra correspondente</span>
          <textarea rows="2" value={menu()} onInput={(e) => setMenu(e.currentTarget.value)} /></label>
        <label class="check-field"><input type="checkbox" checked={aiEnabled()}
          onChange={(e) => setAiEnabled(e.currentTarget.checked)} />
          Usar IA (OpenRouter) presa à base</label>
        <label class="check-field"><input type="checkbox" checked={aiApproval()}
          onChange={(e) => setAiApproval(e.currentTarget.checked)} />
          Aprovar cada rascunho da IA antes do envio</label>
        <div class="form-actions"><button type="submit" class="btn btn-coral">{d().save}</button></div>
      </form>
    </section>
  );
}

interface BillingData {
  plan: string; providers: { stripe: boolean; mercadopago: boolean };
  subscriptions: { id: number; plan: string; status: string; provider: string; installments: number; totalCents: number; paidCents: number; createdAt: string }[];
  payments: { id: number; amountCents: number; status: string; provider: string; createdAt: string; paidAt: string | null }[];
}
export function Billing(props: {
  locale: Locale; user: User; toast: ShowToast;
}): JSX.Element {
  const d = () => t(props.locale);
  const [data, setData] = createSignal<BillingData | null>(null);
  const [plan, setPlan] = createSignal("solo");
  const [provider, setProvider] = createSignal("mercadopago");
  const [installments, setInstallments] = createSignal("1");
  const [partial, setPartial] = createSignal("");
  createEffect(() => {
    void api<BillingData>("/api/billing").then(setData).catch(() => undefined);
  });
  const prices: Record<string, number> = { solo: 4900, equipe: 12900 };
  return (
    <section class="panel-section">
      <header class="section-head"><h1>{d().billing}</h1></header>
      <p>Plano atual: <strong>{data()?.plan ?? props.user.plan}</strong>
        <Show when={data() && !data()?.providers.stripe && !data()?.providers.mercadopago}>
          {" "}— nenhum provedor de pagamento configurado no servidor; a cobrança fica indisponível até configurar.
        </Show></p>
      <form class="form-grid" onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          try {
            const body: Record<string, unknown> = {
              plan: plan(), provider: provider(), installments: Number(installments()),
            };
            if (partial()) body["amountCents"] = Math.round(Number(partial().replace(",", ".")) * 100);
            const r = await post<{ url: string }>("/api/billing/checkout", body);
            window.location.href = r.url;
          } catch (err) {
            const code = err instanceof Error ? err.message : "error";
            props.toast(d().errors[code] ?? code, true);
          }
        })();
      }}>
        <Select label="Plano" value={plan()} onChange={setPlan} options={[
          { value: "solo", label: `solo — ${money(prices["solo"] ?? 0, props.locale)}${d().perMonth}` },
          { value: "equipe", label: `equipe — ${money(prices["equipe"] ?? 0, props.locale)}${d().perMonth}` }]} />
        <Select label="Forma de pagamento" value={provider()} onChange={setProvider} options={[
          { value: "mercadopago", label: "Mercado Pago" }, { value: "stripe", label: "Stripe" }]} />
        <Select label="Parcelas" value={installments()} onChange={setInstallments}
          options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} />
        <label class="field"><span class="field-label">Pagamento parcial agora (R$, opcional)</span>
          <input inputmode="decimal" value={partial()} placeholder="metade agora, resto depois"
            onInput={(e) => setPartial(e.currentTarget.value)} /></label>
        <div class="form-actions"><button type="submit" class="btn btn-coral">Ir para o pagamento</button></div>
      </form>
      <h3>Histórico e recibos</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Plano</th><th>Estado</th><th>Provedor</th><th>Parcelas</th><th>Total</th><th>Pago</th></tr></thead>
        <tbody>
          <For each={data()?.subscriptions ?? []}>{(s) => (
            <tr><td>{s.plan}</td><td>{s.status}</td><td>{s.provider}</td>
              <td class="num">{s.installments}x</td>
              <td class="num">{money(s.totalCents, props.locale)}</td>
              <td class="num">{money(s.paidCents, props.locale)}</td></tr>
          )}</For>
        </tbody>
      </table></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Pagamento</th><th>Estado</th><th>Provedor</th><th>Valor</th><th>Data</th></tr></thead>
        <tbody>
          <For each={data()?.payments ?? []}>{(p) => (
            <tr><td class="num">#{p.id}</td><td>{p.status}</td><td>{p.provider}</td>
              <td class="num">{money(p.amountCents, props.locale)}</td>
              <td>{(p.paidAt ?? p.createdAt).slice(0, 10)}</td></tr>
          )}</For>
        </tbody>
      </table></div>
    </section>
  );
}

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
  return (
    <section class="panel-section">
      <header class="section-head"><h1>{d().metrics}</h1></header>
      <Show when={data()} fallback={<p class="empty">Carregando números…</p>}>
        {(m) => (
          <div class="metrics-grid">
            <article class="metric"><span class="metric-value num">{m().totals.conversations}</span><span>conversas</span></article>
            <article class="metric"><span class="metric-value num">{m().totals.inbound}</span><span>DMs recebidas</span></article>
            <article class="metric"><span class="metric-value num">{m().totals.outbound}</span><span>respostas enviadas</span></article>
            <article class="metric"><span class="metric-value num">{m().automationRate}%</span><span>resolvido pela automação</span></article>
            <article class="metric"><span class="metric-value num">{m().automated} × {m().human}</span><span>automação × pessoa</span></article>
            <article class="metric"><span class="metric-value num">{m().avgResponseSeconds}s</span><span>tempo médio de resposta</span></article>
            <article class="metric metric-wide"><h3>Por canal</h3>
              <For each={m().byChannel}>{(c) => <p>{channelLabel(c.kind)}: <span class="num">{c.n}</span></p>}</For>
              <Show when={m().byChannel.length === 0}><p class="muted">Sem conversas ainda.</p></Show>
            </article>
            <article class="metric metric-wide"><h3>Por estado</h3>
              <For each={m().byState}>{(s) => <p>{s.state}: <span class="num">{s.n}</span></p>}</For>
            </article>
          </div>
        )}
      </Show>
    </section>
  );
}
