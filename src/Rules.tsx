import { For, Show, createEffect, createSignal, type JSX } from "solid-js";
import { api, post, t, type Brand, type Faq, type Locale, type Rule, type ShowToast } from "./lib.js";
import { errorText } from "./errors.js";
import { fill } from "./i18n.js";
import { ActionMenu, ConfirmDialog, Info, Modal, RuleSeal, Select } from "./ui.js";

const EMPTY_RULE = {
  name: "", kind: "keyword", trigger: "", response: "", action: "reply",
  channelKind: "all", priority: 10, active: true,
};
interface SimResult { action: string; text: string; ruleName: string; intent: string }

/** Domingo seguinte às 03:00, no formato naive lido pelo servidor (fora de qualquer horário comercial padrão). */
function closedClock(): string {
  const at = new Date();
  at.setDate(at.getDate() + ((7 - at.getDay()) % 7 || 7));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T03:00`;
}

export function Rules(props: {
  locale: Locale; brand: Brand; toast: ShowToast; onChanged: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [rules, setRules] = createSignal<Rule[]>([]);
  const [editing, setEditing] = createSignal<Rule | null>(null);
  const [confirmDelete, setConfirmDelete] = createSignal<Rule | null>(null);
  const [form, setForm] = createSignal({ ...EMPTY_RULE });
  const [showForm, setShowForm] = createSignal(false);
  const [simText, setSimText] = createSignal("");
  const [simChannel, setSimChannel] = createSignal("instagram");
  const [simClock, setSimClock] = createSignal("now");
  const [simResult, setSimResult] = createSignal<SimResult | null>(null);

  async function load(): Promise<void> {
    const r = await api<{ rules: Rule[] }>(`/api/brands/${props.brand.id}/rules`);
    setRules(r.rules);
  }
  createEffect(() => { void load(); });
  function startEdit(rule?: Rule): void {
    setEditing(rule ?? null);
    setForm(rule
      ? { name: rule.name, kind: rule.kind, trigger: rule.trigger, response: rule.response,
          action: rule.action, channelKind: rule.channelKind, priority: rule.priority, active: rule.active }
      : { ...EMPTY_RULE });
    setShowForm(true);
  }
  async function save(e: Event): Promise<void> {
    e.preventDefault();
    try {
      if (editing()) await api(`/api/rules/${editing()?.id}`, { method: "PATCH", body: JSON.stringify(form()) });
      else await post(`/api/brands/${props.brand.id}/rules`, form());
      setShowForm(false); props.toast(d().toastRuleSaved); await load(); props.onChanged();
    } catch (err) { props.toast(errorText(props.locale, err), true); }
  }
  async function toggle(rule: Rule): Promise<void> {
    try {
      await api(`/api/rules/${rule.id}`, { method: "PATCH", body: JSON.stringify({ active: !rule.active }) });
      props.toast(rule.active ? d().toastRulePaused : d().toastRuleResumed); await load();
    } catch (err) { props.toast(errorText(props.locale, err), true); }
  }
  async function simulate(): Promise<void> {
    if (!simText().trim()) return;
    try {
      setSimResult(await post<SimResult>(`/api/brands/${props.brand.id}/simulate`, {
        text: simText(), channelKind: simChannel(), at: simClock() === "closed" ? closedClock() : undefined,
      }));
    } catch (err) { props.toast(errorText(props.locale, err), true); }
  }
  const kindName = (k: string) => ({ keyword: d().kindKeyword, intent: d().kindIntent, menu: d().kindMenu } as Record<string, string>)[k] ?? k;
  const actionName = (a: string) => ({ reply: d().actReply, handoff: d().actHandoff, menu: d().actMenu } as Record<string, string>)[a] ?? a;
  const channelName = (c: string) => (c === "all" ? d().allChannels : c);
  return (
    <section class="panel-section">
      <header class="section-head">
        <h1>{d().rules} <Info label={d().info} text={d().rulesInfo} /></h1>
        <button type="button" class="btn btn-primary" onClick={() => startEdit()}>{d().createRule}</button>
      </header>
      <Show when={rules().length > 0} fallback={
        <div class="empty-state">
          <p class="empty">{d().noRules}</p>
          <button type="button" class="btn btn-primary" onClick={() => startEdit()}>{d().createRule}</button>
        </div>
      }>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>{d().thPriority}</th><th>{d().thRule}</th><th>{d().thKind}</th><th>{d().thTrigger}</th><th>{d().thAction}</th><th>{d().thChannel}</th><th /></tr></thead>
          <tbody>
            <For each={rules()}>{(rule) => (
              <tr class={rule.active ? "" : "row-off"}>
                <td class="num">{rule.priority}</td>
                <td><strong>{rule.name}</strong>
                  <Show when={!rule.active}> <span class="state-tag state-paused">{d().ruleOff}</span></Show>
                  <span class="cell-sub">{rule.response}</span></td>
                <td>{kindName(rule.kind)}</td><td class="mono">{rule.trigger}</td>
                <td>{actionName(rule.action)}</td><td>{channelName(rule.channelKind)}</td>
                <td class="row-actions">
                  <ActionMenu label={d().moreActions} items={[
                    { label: d().edit, onClick: () => startEdit(rule) },
                    { label: rule.active ? d().pauseRule : d().resumeRule, onClick: () => void toggle(rule) },
                    { label: d().remove, danger: true, onClick: () => setConfirmDelete(rule) },
                  ]} />
                </td>
              </tr>
            )}</For>
          </tbody>
        </table></div>
      </Show>

      <form class="sim-box" onSubmit={(e) => { e.preventDefault(); void simulate(); }}>
        <h3>{d().simulate}</h3>
        <div class="sim-row">
          <Select ariaLabel={d().ruleChannel} value={simChannel()} onChange={setSimChannel} options={[
            { value: "instagram", label: "Instagram" }, { value: "messenger", label: "Messenger" },
            { value: "whatsapp", label: "WhatsApp" }]} />
          <Select ariaLabel={d().simClock} value={simClock()} onChange={setSimClock} options={[
            { value: "now", label: `${d().simClock}: ${d().clockNow}` }, { value: "closed", label: `${d().simClock}: ${d().clockClosed}` }]} />
          <input value={simText()} placeholder={d().simulatePh} aria-label={d().simulatePh}
            onInput={(e) => setSimText(e.currentTarget.value)} />
          <button type="submit" class="btn btn-soft">{d().simulate}</button>
        </div>
        <Show when={simResult()}>
          {(r) => (
            <div class="sim-result" role="status">
              <p class="sim-note">{d().simulationNote}</p>
              <p class="sim-line"><RuleSeal text={`${d().ruleSeal}: ${r().ruleName}`} />
                <span class="muted">{d().simDecision}: {r().action} · {d().intent}: {r().intent}</span></p>
              <p class="sim-reply">{r().text || d().simNone}</p>
            </div>
          )}
        </Show>
      </form>

      <Show when={showForm()}>
        <Modal title={editing() ? d().edit : d().createRule} closeLabel={d().close} onClose={() => setShowForm(false)}>
          <form class="form-grid" onSubmit={(e) => void save(e)}>
            <label class="field"><span class="field-label">{d().ruleName}</span>
              <input value={form().name} required onInput={(e) => setForm({ ...form(), name: e.currentTarget.value })} /></label>
            <Select label={d().ruleKind} value={form().kind} onChange={(v) => setForm({ ...form(), kind: v })} options={[
              { value: "keyword", label: d().kindKeyword }, { value: "intent", label: d().kindIntent },
              { value: "menu", label: d().kindMenu }]} />
            <label class="field"><span class="field-label">{d().ruleTrigger}</span>
              <input value={form().trigger} placeholder={d().ruleTriggerPh}
                onInput={(e) => setForm({ ...form(), trigger: e.currentTarget.value })} /></label>
            <Select label={d().ruleAction} value={form().action} onChange={(v) => setForm({ ...form(), action: v })} options={[
              { value: "reply", label: d().actReply }, { value: "handoff", label: d().actHandoff },
              { value: "menu", label: d().actMenu }]} />
            <label class="field field-wide"><span class="field-label">{d().ruleResponse}</span>
              <textarea rows="3" value={form().response}
                onInput={(e) => setForm({ ...form(), response: e.currentTarget.value })} /></label>
            <Select label={d().ruleChannel} value={form().channelKind} onChange={(v) => setForm({ ...form(), channelKind: v })} options={[
              { value: "all", label: d().allChannels }, { value: "instagram", label: "Instagram" },
              { value: "messenger", label: "Messenger" }, { value: "whatsapp", label: "WhatsApp" }]} />
            <label class="field"><span class="field-label">{d().rulePriority}</span>
              <input type="number" min="1" max="99" value={form().priority}
                onInput={(e) => setForm({ ...form(), priority: Number(e.currentTarget.value) })} /></label>
            <label class="check-field">
              <input type="checkbox" checked={form().active}
                onChange={(e) => setForm({ ...form(), active: e.currentTarget.checked })} />
              {d().ruleActive}
            </label>
            <div class="form-actions">
              <button type="button" class="btn btn-soft" onClick={() => setShowForm(false)}>{d().cancel}</button>
              <button type="submit" class="btn btn-primary">{d().save}</button>
            </div>
          </form>
        </Modal>
      </Show>
      <Show when={confirmDelete()}>
        {(rule) => (
          <ConfirmDialog danger title={d().remove} closeLabel={d().close}
            text={fill(d().removeRuleText, { name: rule().name })} confirm={d().remove} cancel={d().cancel}
            onClose={() => setConfirmDelete(null)}
            onConfirm={() => void (async () => {
              await api(`/api/rules/${rule().id}`, { method: "DELETE" });
              setConfirmDelete(null); props.toast(d().toastRuleRemoved); await load(); props.onChanged();
            })()} />
        )}
      </Show>
    </section>
  );
}

export function Base(props: {
  locale: Locale; brand: Brand; toast: ShowToast; onChanged: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [faqs, setFaqs] = createSignal<Faq[]>([]);
  const [showForm, setShowForm] = createSignal(false);
  const [dropping, setDropping] = createSignal<Faq | null>(null);
  const [question, setQuestion] = createSignal("");
  const [answer, setAnswer] = createSignal("");
  async function load(): Promise<void> {
    const r = await api<{ faqs: Faq[] }>(`/api/brands/${props.brand.id}/faqs`);
    setFaqs(r.faqs);
  }
  createEffect(() => { void load(); });
  return (
    <section class="panel-section">
      <header class="section-head">
        <h1>{d().base} <Info label={d().info} text={d().baseInfo} /></h1>
        <button type="button" class="btn btn-primary" onClick={() => setShowForm(true)}>{d().addFaq}</button>
      </header>
      <Show when={faqs().length > 0} fallback={
        <div class="empty-state">
          <p class="empty">{d().noFaqs}</p>
          <button type="button" class="btn btn-primary" onClick={() => setShowForm(true)}>{d().addFaq}</button>
        </div>
      }>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>{d().faqQuestion}</th><th>{d().faqAnswer}</th><th /></tr></thead>
          <tbody>
            <For each={faqs()}>{(faq) => (
              <tr><td><strong>{faq.question}</strong></td><td>{faq.answer}</td>
                <td class="row-actions">
                  <ActionMenu label={d().moreActions} items={[
                    { label: d().remove, danger: true, onClick: () => setDropping(faq) }]} />
                </td></tr>
            )}</For>
          </tbody>
        </table></div>
      </Show>
      <Show when={showForm()}>
        <Modal title={d().addFaq} closeLabel={d().close} onClose={() => setShowForm(false)}>
          <form class="form-grid" onSubmit={(e) => {
            e.preventDefault();
            void (async () => {
              try {
                await post(`/api/brands/${props.brand.id}/faqs`, { question: question(), answer: answer() });
                setQuestion(""); setAnswer(""); setShowForm(false); props.toast(d().toastFaqSaved);
                await load(); props.onChanged();
              } catch (err) { props.toast(errorText(props.locale, err), true); }
            })();
          }}>
            <label class="field field-wide"><span class="field-label">{d().faqQuestion}</span>
              <input value={question()} required onInput={(e) => setQuestion(e.currentTarget.value)} /></label>
            <label class="field field-wide"><span class="field-label">{d().faqAnswer}</span>
              <textarea rows="3" value={answer()} required onInput={(e) => setAnswer(e.currentTarget.value)} /></label>
            <div class="form-actions">
              <button type="button" class="btn btn-soft" onClick={() => setShowForm(false)}>{d().cancel}</button>
              <button type="submit" class="btn btn-primary">{d().save}</button>
            </div>
          </form>
        </Modal>
      </Show>
      <Show when={dropping()}>
        {(faq) => (
          <ConfirmDialog danger title={d().remove} closeLabel={d().close}
            text={fill(d().removeFaqText, { name: faq().question })} confirm={d().remove} cancel={d().cancel}
            onClose={() => setDropping(null)}
            onConfirm={() => void (async () => {
              await api(`/api/faqs/${faq().id}`, { method: "DELETE" });
              setDropping(null); props.toast(d().toastFaqRemoved); await load(); props.onChanged();
            })()} />
        )}
      </Show>
    </section>
  );
}
