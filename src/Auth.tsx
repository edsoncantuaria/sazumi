import { Show, createSignal, type JSX } from "solid-js";
import { ArrowLeft } from "lucide-solid";
import { post, t, type Locale, type User } from "./lib.js";
import { errorText } from "./errors.js";
import { LanguagePicker } from "./LanguagePicker.js";
import { Wordmark } from "./Mark.js";
import { ChannelGlyph } from "./ui.js";

type Mode = "login" | "register" | "forgot" | "reset";

export function Auth(props: {
  locale: Locale; onLocale: (l: Locale) => void; mode: Mode; resetToken: string;
  onMode: (m: "login" | "register" | "forgot") => void; onUser: (u: User) => void; onBack: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [name, setName] = createSignal("");
  const [email, setEmail] = createSignal("");
  const [password, setPassword] = createSignal("");
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");
  const [busy, setBusy] = createSignal(false);

  async function submit(e: Event): Promise<void> {
    e.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      if (props.mode === "register") {
        const r = await post<{ user: User }>("/api/auth/register", { name: name(), email: email(), password: password() });
        props.onUser(r.user);
      } else if (props.mode === "login") {
        const r = await post<{ user: User }>("/api/auth/login", { email: email(), password: password() });
        props.onUser(r.user);
      } else if (props.mode === "forgot") {
        await post("/api/auth/forgot", { email: email() });
        setNotice(d().noticeForgot);
      } else {
        await post("/api/auth/reset", { token: props.resetToken, password: password() });
        setPassword(""); props.onMode("login"); setNotice(d().noticeReset);
      }
    } catch (err) { setError(errorText(props.locale, err)); }
    finally { setBusy(false); }
  }
  const title = () => ({ register: d().registerTitle, login: d().loginTitle, forgot: d().forgotTitle, reset: d().resetTitle })[props.mode];
  const cta = () => ({ register: d().start, login: d().enter, forgot: d().sendLink, reset: d().save })[props.mode];
  return (
    <div class="auth">
      <aside class="auth-aside">
        <Wordmark size={30} />
        <div class="auth-copy">
          <h2>{d().authAsideTitle}</h2>
          <p>{d().authAsideText}</p>
          <ul class="auth-channels">
            <li><ChannelGlyph kind="instagram" size={16} />Instagram</li>
            <li><ChannelGlyph kind="messenger" size={16} />Messenger</li>
            <li><ChannelGlyph kind="whatsapp" size={16} />WhatsApp Cloud</li>
          </ul>
        </div>
      </aside>
      <div class="auth-main">
        <div class="auth-bar">
          <button type="button" class="btn btn-quiet" onClick={props.onBack}><ArrowLeft size={15} />{d().backToSite}</button>
          <LanguagePicker align="end" value={props.locale} label={d().language} onChange={(v) => props.onLocale(v as Locale)} />
        </div>
        <form class="auth-card" onSubmit={(e) => void submit(e)}>
          <h1>{title()}</h1>
          <Show when={props.mode === "register"}>
            <label class="field"><span class="field-label">{d().name}</span>
              <input value={name()} onInput={(e) => setName(e.currentTarget.value)} autocomplete="name" required /></label>
          </Show>
          <Show when={props.mode !== "reset"}>
            <label class="field"><span class="field-label">{d().email}</span>
              <input type="email" value={email()} onInput={(e) => setEmail(e.currentTarget.value)} autocomplete="email" required /></label>
          </Show>
          <Show when={props.mode !== "forgot"}>
            <label class="field"><span class="field-label">{props.mode === "reset" ? d().newPassword : d().password}</span>
              <input type="password" value={password()} minlength="8"
                onInput={(e) => setPassword(e.currentTarget.value)}
                autocomplete={props.mode === "login" ? "current-password" : "new-password"} required /></label>
          </Show>
          <Show when={error()}><p class="form-error" role="alert">{error()}</p></Show>
          <Show when={notice()}><p class="form-ok" role="status">{notice()}</p></Show>
          <button type="submit" class="btn btn-primary btn-lg" disabled={busy()}>{cta()}</button>
          <div class="auth-links">
            <Show when={props.mode !== "login"}>
              <button type="button" class="link-btn" onClick={() => props.onMode("login")}>{d().enter}</button>
            </Show>
            <Show when={props.mode !== "register"}>
              <button type="button" class="link-btn" onClick={() => props.onMode("register")}>{d().start}</button>
            </Show>
            <Show when={props.mode === "login"}>
              <button type="button" class="link-btn" onClick={() => props.onMode("forgot")}>{d().forgot}</button>
            </Show>
          </div>
        </form>
      </div>
    </div>
  );
}
