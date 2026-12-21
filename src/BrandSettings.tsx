import { Show, createSignal, type JSX } from "solid-js";
import { api, t, type Brand, type Locale, type ShowToast } from "./lib.js";
import { errorText } from "./errors.js";
import { LogoPicker } from "./ui.js";

export function CreateBrand(props: {
  locale: Locale; toast: ShowToast; onCreated: (b: Brand) => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [name, setName] = createSignal("");
  const [logo, setLogo] = createSignal<File | null>(null);
  return (
    <section class="panel-section create-brand">
      <h1>{d().createBrand}</h1>
      <p class="muted">{d().createBrandHint}</p>
      <form class="form-grid" onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          const form = new FormData();
          form.set("name", name());
          form.set("locale", props.locale);
          form.set("menuMessage", d().defaultMenu);
          form.set("awayMessage", d().defaultAway);
          if (logo()) form.set("logo", logo() as File);
          try {
            const r = await api<{ brand: Brand }>("/api/brands", { method: "POST", body: form });
            props.onCreated(r.brand); props.toast(d().toastBrandSaved);
          } catch (err) { props.toast(errorText(props.locale, err), true); }
        })();
      }}>
        <LogoPicker label={d().logo} choose={d().chooseLogo} removeLabel={d().removeLogo}
          onFile={setLogo} onRemove={() => setLogo(null)} />
        <label class="field"><span class="field-label">{d().brandName}</span>
          <input value={name()} required onInput={(e) => setName(e.currentTarget.value)} /></label>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">{d().createBrand}</button>
        </div>
      </form>
    </section>
  );
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function BrandSettings(props: {
  locale: Locale; brand: Brand; toast: ShowToast; onSaved: (b: Brand) => void;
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
  const [hoursBad, setHoursBad] = createSignal(false);
  return (
    <section class="panel-section">
      <header class="section-head"><h1>{d().brand}</h1></header>
      <form class="form-grid" onSubmit={(e) => {
        e.preventDefault();
        if (!HHMM.test(open()) || !HHMM.test(close())) { setHoursBad(true); props.toast(d().errors["invalid-fields"] ?? "", true); return; }
        setHoursBad(false);
        void (async () => {
          const form = new FormData();
          form.set("name", name()); form.set("description", description());
          form.set("awayMessage", away()); form.set("menuMessage", menu());
          form.set("hours", JSON.stringify({ open: open(), close: close(), days: props.brand.hours.days }));
          form.set("aiApproval", aiApproval() ? "1" : "0");
          form.set("aiEnabled", aiEnabled() ? "1" : "0");
          if (logoFile()) form.set("logo", logoFile() as File);
          if (removeLogo()) form.set("removeLogo", "1");
          try {
            const r = await api<{ brand: Brand }>(`/api/brands/${props.brand.id}`,
              { method: "PATCH", body: form });
            props.onSaved(r.brand); props.toast(d().toastBrandSaved);
          } catch (err) { props.toast(errorText(props.locale, err), true); }
        })();
      }}>
        <LogoPicker label={d().logo} choose={d().chooseLogo} removeLabel={d().removeLogo}
          currentUrl={props.brand.hasLogo ? `/api/brands/${props.brand.id}/logo` : undefined}
          onFile={(f) => { setLogoFile(f); if (f) setRemoveLogo(false); }}
          onRemove={() => setRemoveLogo(true)} />
        <label class="field"><span class="field-label">{d().brandName}</span>
          <input value={name()} required onInput={(e) => setName(e.currentTarget.value)} /></label>
        <label class="field field-wide"><span class="field-label">{d().brandAbout}</span>
          <input value={description()} onInput={(e) => setDescription(e.currentTarget.value)} /></label>
        <label class="field"><span class="field-label">{d().opensAt}</span>
          <input class="mono-input" value={open()} placeholder="09:00" inputmode="numeric" aria-invalid={hoursBad()}
            onInput={(e) => setOpen(e.currentTarget.value)} /></label>
        <label class="field"><span class="field-label">{d().closesAt}</span>
          <input class="mono-input" value={close()} placeholder="18:00" inputmode="numeric" aria-invalid={hoursBad()}
            onInput={(e) => setClose(e.currentTarget.value)} /></label>
        <Show when={hoursBad()}><p class="form-error field-wide" role="alert">HH:MM</p></Show>
        <label class="field field-wide"><span class="field-label">{d().awayMsg}</span>
          <textarea rows="2" value={away()} onInput={(e) => setAway(e.currentTarget.value)} /></label>
        <label class="field field-wide"><span class="field-label">{d().menuMsg}</span>
          <textarea rows="2" value={menu()} onInput={(e) => setMenu(e.currentTarget.value)} /></label>
        <label class="check-field"><input type="checkbox" checked={aiEnabled()}
          onChange={(e) => setAiEnabled(e.currentTarget.checked)} />{d().useAi}</label>
        <label class="check-field"><input type="checkbox" checked={aiApproval()}
          onChange={(e) => setAiApproval(e.currentTarget.checked)} />{d().aiApproval}</label>
        <div class="form-actions"><button type="submit" class="btn btn-primary">{d().save}</button></div>
      </form>
    </section>
  );
}
