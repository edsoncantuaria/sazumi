import { For, Show, createEffect, createSignal, type JSX } from "solid-js";
import { api, post, t, type Brand, type Faq, type Locale, type Rule, type ShowToast } from "./lib.js";
import { ActionMenu, Info, Modal, Select } from "./ui.js";

export function Rules(props: {
  locale: Locale; brand: Brand; toast: ShowToast;
}): JSX.Element {
  const d = () => t(props.locale);
  const [rules, setRules] = createSignal<Rule[]>([]);
  const [editing, setEditing] = createSignal<Rule | null>(null);
  const [confirmDelete, setConfirmDelete] = createSignal<Rule | null>(null);
  const [form, setForm] = createSignal({
    name: "", kind: "keyword", trigger: "", response: "", action: "reply",
    channelKind: "all", priority: 10, active: true,
  });
  const [simText, setSimText] = createSignal("");
  const [simChannel, setSimChannel] = createSignal("instagram");
  const [simResult, setSimResult] = createSignal("");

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
      : { name: "", kind: "keyword", trigger: "", response: "", action: "reply",
          channelKind: "all", priority: 10, active: true });
  }
  const [showForm, setShowForm] = createSignal(false);
  async function save(e: Event): Promise<void> {
    e.preventDefault();
    try {
      if (editing()) {
        await api(`/api/rules/${editing()?.id}`, { method: "PATCH", body: JSON.stringify(form()) });
      } else {
        await post(`/api/brands/${props.brand.id}/rules`, form());
      }
      setShowForm(false); props.toast(d().save); await load();
    } catch (err) {
      const code = err instanceof Error ? err.message : "error";
      props.toast(d().errors[code] ?? code, true);
    }
  }
  async function simulate(): Promise<void> {
    try {
      const r = await post<{ action: string; text: string; ruleName: string; intent: string }>(
        `/api/brands/${props.brand.id}/simulate`, { text: simText(), channelKind: simChannel() });
      setSimResult(`${d().simulationNote} [${r.action} · ${d().ruleSeal}: ${r.ruleName} · ${d().intent}: ${r.intent}] ${r.text}`);
    } catch (err) {
      const code = err instanceof Error ? err.message : "error";
      props.toast(d().errors[code] ?? code, true);
    }
  }
  return (
    <section class="panel-section">
      <header class="section-head">
        <h1>{d().rules} <Info text="Prioridade menor decide primeiro. Variáveis na resposta: {{nome}}, {{marca}}, {{canal}}. Menu responde quando o cliente digita a opção." /></h1>
        <button type="button" class="btn btn-coral" onClick={() => { startEdit(); setShowForm(true); }}>{d().createRule}</button>
      </header>
      <Show when={rules().length > 0} fallback={
        <div class="empty-state">
          <p class="empty">Nenhuma regra cadastrada ainda.</p>
          <button type="button" class="btn btn-coral" onClick={() => { startEdit(); setShowForm(true); }}>{d().createRule}</button>
        </div>
      }>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Prioridade</th><th>Regra</th><th>Tipo</th><th>Gatilho</th><th>Ação</th><th>Canal</th><th /></tr></thead>
          <tbody>
            <For each={rules()}>{(rule) => (
              <tr class={rule.active ? "" : "row-off"}>
                <td class="num">{rule.priority}</td><td><strong>{rule.name}</strong>
                  <span class="cell-sub">{rule.response}</span></td>
                <td>{({ keyword: "Palavra-chave", intent: "Intenção", menu: "Menu" } as Record<string, string>)[rule.kind] ?? rule.kind}</td>
                <td>{rule.trigger}</td>
                <td>{({ reply: "Responder", handoff: "Transferir", menu: "Enviar menu" } as Record<string, string>)[rule.action] ?? rule.action}</td>
                <td>{rule.channelKind === "all" ? d().allChannels : rule.channelKind}</td>
                <td class="row-actions">
                  <ActionMenu label={d().moreActions} items={[
                    { label: d().edit, onClick: () => { startEdit(rule); setShowForm(true); } },
                    { label: d().remove, danger: true, onClick: () => setConfirmDelete(rule) },
                  ]} />
                </td>
              </tr>
            )}</For>
          </tbody>
        </table></div>
      </Show>

      <div class="sim-box">
        <h3>{d().simulate}</h3>
        <div class="sim-row">
          <Select value={simChannel()} onChange={setSimChannel} options={[
            { value: "instagram", label: "Instagram" }, { value: "messenger", label: "Messenger" },
            { value: "whatsapp", label: "WhatsApp" }]} />
          <input value={simText()} placeholder={d().simulatePh} aria-label={d().simulatePh}
            onInput={(e) => setSimText(e.currentTarget.value)} />
          <button type="button" class="btn btn-soft" onClick={() => void simulate()}>{d().simulate}</button>
        </div>
        <Show when={simResult()}><p class="sim-result" role="status">{simResult()}</p></Show>
      </div>

      <Show when={showForm()}>
        <Modal title={editing() ? d().edit : d().createRule} onClose={() => setShowForm(false)}>
          <form class="form-grid" onSubmit={(e) => void save(e)}>
            <label class="field"><span class="field-label">Nome da regra</span>
              <input value={form().name} required onInput={(e) => setForm({ ...form(), name: e.currentTarget.value })} /></label>
            <Select label="Tipo" value={form().kind} onChange={(v) => setForm({ ...form(), kind: v })} options={[
              { value: "keyword", label: "Palavra-chave" }, { value: "intent", label: "Intenção" },
              { value: "menu", label: "Menu de opções" }]} />
            <label class="field"><span class="field-label">Gatilho (separado por vírgula)</span>
              <input value={form().trigger} placeholder="preço, quanto custa / pedido / 1, 2, 3"
                onInput={(e) => setForm({ ...form(), trigger: e.currentTarget.value })} /></label>
            <Select label="Ação" value={form().action} onChange={(v) => setForm({ ...form(), action: v })} options={[
              { value: "reply", label: "Responder" }, { value: "handoff", label: "Transferir para pessoa" },
              { value: "menu", label: "Enviar menu" }]} />
            <label class="field field-wide"><span class="field-label">Resposta ({"{{nome}}"}, {"{{marca}}"})</span>
              <textarea rows="3" value={form().response}
                onInput={(e) => setForm({ ...form(), response: e.currentTarget.value })} /></label>
            <Select label="Canal" value={form().channelKind} onChange={(v) => setForm({ ...form(), channelKind: v })} options={[
              { value: "all", label: d().allChannels }, { value: "instagram", label: "Instagram" },
              { value: "messenger", label: "Messenger" }, { value: "whatsapp", label: "WhatsApp" }]} />
            <label class="field"><span class="field-label">Prioridade (1 decide primeiro)</span>
              <input type="number" min="1" max="99" value={form().priority}
                onInput={(e) => setForm({ ...form(), priority: Number(e.currentTarget.value) })} /></label>
            <label class="check-field">
              <input type="checkbox" checked={form().active}
                onChange={(e) => setForm({ ...form(), active: e.currentTarget.checked })} />
              Regra ativa
            </label>
            <div class="form-actions">
              <button type="button" class="btn btn-soft" onClick={() => setShowForm(false)}>{d().cancel}</button>
              <button type="submit" class="btn btn-coral">{d().save}</button>
            </div>
          </form>
        </Modal>
      </Show>
      <Show when={confirmDelete()}>
        {(rule) => (
          <Modal title={d().remove} onClose={() => setConfirmDelete(null)}>
            <p>Remover a regra “{rule().name}”? As conversas antigas mantêm o selo dela.</p>
            <div class="form-actions">
              <button type="button" class="btn btn-soft" onClick={() => setConfirmDelete(null)}>{d().cancel}</button>
              <button type="button" class="btn btn-danger" onClick={() => void (async () => {
                await api(`/api/rules/${rule().id}`, { method: "DELETE" });
                setConfirmDelete(null); props.toast(d().remove); await load();
              })()}>{d().remove}</button>
            </div>
          </Modal>
        )}
      </Show>
    </section>
  );
}

export function Base(props: {
  locale: Locale; brand: Brand; toast: ShowToast;
}): JSX.Element {
  const d = () => t(props.locale);
  const [faqs, setFaqs] = createSignal<Faq[]>([]);
  const [showForm, setShowForm] = createSignal(false);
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
        <h1>{d().base} <Info text="É daqui — e só daqui — que a IA pode responder. Preço e política que não estão aqui não são inventados: a conversa vai para uma pessoa." /></h1>
        <button type="button" class="btn btn-coral" onClick={() => setShowForm(true)}>{d().addFaq}</button>
      </header>
      <Show when={faqs().length > 0} fallback={
        <div class="empty-state">
          <p class="empty">Nenhuma pergunta cadastrada na base ainda.</p>
          <button type="button" class="btn btn-coral" onClick={() => setShowForm(true)}>{d().addFaq}</button>
        </div>
      }>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Pergunta</th><th>Resposta confirmada</th><th /></tr></thead>
          <tbody>
            <For each={faqs()}>{(faq) => (
              <tr><td><strong>{faq.question}</strong></td><td>{faq.answer}</td>
                <td class="row-actions">
                  <ActionMenu label={d().moreActions} items={[
                    {
                      label: d().remove, danger: true,
                      onClick: () => void (async () => {
                        await api(`/api/faqs/${faq.id}`, { method: "DELETE" });
                        props.toast(d().remove); await load();
                      })(),
                    },
                  ]} />
                </td></tr>
            )}</For>
          </tbody>
        </table></div>
      </Show>
      <Show when={showForm()}>
        <Modal title={d().addFaq} onClose={() => setShowForm(false)}>
          <form class="form-grid" onSubmit={(e) => {
            e.preventDefault();
            void (async () => {
              try {
                await post(`/api/brands/${props.brand.id}/faqs`, { question: question(), answer: answer() });
                setQuestion(""); setAnswer(""); setShowForm(false); props.toast(d().save); await load();
              } catch (err) {
                const code = err instanceof Error ? err.message : "error";
                props.toast(d().errors[code] ?? code, true);
              }
            })();
          }}>
            <label class="field field-wide"><span class="field-label">Pergunta frequente</span>
              <input value={question()} required onInput={(e) => setQuestion(e.currentTarget.value)} /></label>
            <label class="field field-wide"><span class="field-label">Resposta confirmada</span>
              <textarea rows="3" value={answer()} required onInput={(e) => setAnswer(e.currentTarget.value)} /></label>
            <div class="form-actions">
              <button type="button" class="btn btn-soft" onClick={() => setShowForm(false)}>{d().cancel}</button>
              <button type="submit" class="btn btn-coral">{d().save}</button>
            </div>
          </form>
        </Modal>
      </Show>
    </section>
  );
}
