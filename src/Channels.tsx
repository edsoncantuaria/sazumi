import { For, Show, createEffect, createSignal, type JSX } from "solid-js";
import { api, channelLabel, post, t, type Brand, type Channel, type Locale, type ShowToast } from "./lib.js";
import { errorText } from "./errors.js";
import { ActionMenu, ChannelGlyph, ConfirmDialog, Info, Modal, Select } from "./ui.js";
import { fill } from "./i18n.js";

export function Channels(props: {
  locale: Locale; brand: Brand; toast: ShowToast; onChanged: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [channels, setChannels] = createSignal<Channel[]>([]);
  const [showForm, setShowForm] = createSignal(false);
  const [dropping, setDropping] = createSignal<Channel | null>(null);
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
        <h1>{d().channels} <Info label={d().info} text={d().channelsInfo} /></h1>
        <button type="button" class="btn btn-primary" onClick={() => setShowForm(true)}>{d().connectChannel}</button>
      </header>
      <Show when={channels().length > 0} fallback={
        <div class="empty-state">
          <p class="empty">{d().noChannels}</p>
          <button type="button" class="btn btn-primary" onClick={() => setShowForm(true)}>{d().connectChannel}</button>
        </div>
      }>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>{d().thChannel}</th><th>{d().thAccount}</th><th>{d().thStatus}</th><th>{d().thWebhook}</th><th /></tr></thead>
          <tbody>
            <For each={channels()}>{(ch) => (
              <tr>
                <td><span class="cell-ch"><ChannelGlyph kind={ch.kind} /><strong>{channelLabel(ch.kind)}</strong></span></td>
                <td>{ch.displayName || ch.externalId}<span class="cell-sub mono">{ch.externalId}</span></td>
                <td><span class={ch.hasToken ? "ch-status on" : "ch-status"}><i aria-hidden="true" />
                  {ch.hasToken ? d().channelOn : d().channelOff}</span>
                  <Show when={ch.lastError}><span class="cell-sub cell-bad">{ch.lastError}</span></Show></td>
                <td class="mono">/api/webhooks/{ch.kind === "whatsapp" ? "whatsapp" : "meta"}
                  <span class="cell-sub">{d().verify}: {ch.verifyToken}</span></td>
                <td class="row-actions"><Show when={ch.hasToken}>
                  <ActionMenu label={d().moreActions} items={[
                    { label: d().disconnect, danger: true, onClick: () => setDropping(ch) },
                  ]} />
                </Show></td>
              </tr>
            )}</For>
          </tbody>
        </table></div>
      </Show>
      <Show when={showForm()}>
        <Modal title={d().connectChannel} closeLabel={d().close} onClose={() => setShowForm(false)}>
          <form class="form-grid" onSubmit={(e) => {
            e.preventDefault();
            void (async () => {
              try {
                await post(`/api/brands/${props.brand.id}/channels`, {
                  kind: kind(), externalId: externalId(), displayName: displayName(),
                  token: token(), appSecret: appSecret(),
                });
                setExternalId(""); setDisplayName(""); setToken(""); setAppSecret("");
                setShowForm(false); props.toast(d().toastConnected); await load(); props.onChanged();
              } catch (err) { props.toast(errorText(props.locale, err), true); }
            })();
          }}>
            <Select label={d().officialChannel} value={kind()} onChange={setKind} options={[
              { value: "instagram", label: "Instagram" }, { value: "messenger", label: "Messenger" },
              { value: "whatsapp", label: "WhatsApp Cloud" }]} />
            <label class="field"><span class="field-label">{d().accountId}</span>
              <input value={externalId()} required onInput={(e) => setExternalId(e.currentTarget.value)} /></label>
            <label class="field"><span class="field-label">{d().displayName}</span>
              <input value={displayName()} onInput={(e) => setDisplayName(e.currentTarget.value)} /></label>
            <label class="field"><span class="field-label">{d().officialToken}</span>
              <input type="password" value={token()} required autocomplete="off"
                onInput={(e) => setToken(e.currentTarget.value)} /></label>
            <label class="field field-wide"><span class="field-label">{d().appSecret}</span>
              <input type="password" value={appSecret()} autocomplete="off"
                onInput={(e) => setAppSecret(e.currentTarget.value)} /></label>
            <div class="form-actions">
              <button type="button" class="btn btn-soft" onClick={() => setShowForm(false)}>{d().cancel}</button>
              <button type="submit" class="btn btn-primary">{d().connectChannel}</button>
            </div>
          </form>
        </Modal>
      </Show>
      <Show when={dropping()}>
        {(ch) => (
          <ConfirmDialog danger title={d().disconnect} closeLabel={d().close}
            text={fill(d().disconnectText, { name: ch().displayName || channelLabel(ch().kind) })}
            confirm={d().disconnect} cancel={d().cancel} onClose={() => setDropping(null)}
            onConfirm={() => void (async () => {
              await api(`/api/channels/${ch().id}`, { method: "DELETE" });
              setDropping(null); props.toast(d().toastDisconnected); await load(); props.onChanged();
            })()} />
        )}
      </Show>
    </section>
  );
}
