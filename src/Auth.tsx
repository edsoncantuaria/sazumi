import { Show, createSignal, type JSX } from "solid-js";
import { api, post, t, type Locale, type User } from "./lib.js";

export function Auth(props: {
  locale: Locale; mode: "login" | "register" | "forgot" | "reset"; resetToken: string;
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
        const r = await post<{ user: User }>("/api/auth/register",
          { name: name(), email: email(), password: password() });
        props.onUser(r.user);
      } else if (props.mode === "login") {
        const r = await post<{ user: User }>("/api/auth/login", { email: email(), password: password() });
        props.onUser(r.user);
      } else if (props.mode === "forgot") {
        await post("/api/auth/forgot", { email: email() });
        setNotice("Se este e-mail tiver conta, o link de recuperação já foi enviado.");
      } else {
        await post("/api/auth/reset", { token: props.resetToken, password: password() });
        setNotice("Senha alterada. Entrar com a nova senha.");
        props.onMode("login");
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : "error";
      setError(d().errors[code] ?? d().errors["error"] ?? code);
    } finally { setBusy(false); }
  }
  void api;
  return (
    <div class="auth-wrap">
      <button type="button" class="btn btn-ghost" onClick={props.onBack}>← Rivta</button>
      <form class="auth-card" onSubmit={(e) => void submit(e)}>
        <h1>{props.mode === "register" ? d().registerTitle : d().loginTitle}</h1>
        <Show when={props.mode === "register"}>
          <label class="field"><span class="field-label">{d().name}</span>
            <input value={name()} onInput={(e) => setName(e.currentTarget.value)} autocomplete="name" required /></label>
        </Show>
        <Show when={props.mode !== "reset"}>
          <label class="field"><span class="field-label">{d().email}</span>
            <input type="email" value={email()} onInput={(e) => setEmail(e.currentTarget.value)} autocomplete="email" required /></label>
        </Show>
        <Show when={props.mode !== "forgot"}>
          <label class="field"><span class="field-label">{d().password}</span>
            <input type="password" value={password()} minlength="8"
              onInput={(e) => setPassword(e.currentTarget.value)}
              autocomplete={props.mode === "register" ? "new-password" : "current-password"} required /></label>
        </Show>
        <Show when={error()}><p class="form-error" role="alert">{error()}</p></Show>
        <Show when={notice()}><p class="form-ok" role="status">{notice()}</p></Show>
        <button type="submit" class="btn btn-coral btn-lg" disabled={busy()}>
          {props.mode === "register" ? d().start : props.mode === "forgot" ? d().forgot : d().enter}
        </button>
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
  );
}
