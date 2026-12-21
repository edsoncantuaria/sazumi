import { For, Show, createEffect, createSignal, type JSX } from "solid-js";
import { Download } from "lucide-solid";
import { api, money, post, t, type Locale, type ShowToast, type User } from "./lib.js";
import { errorText } from "./errors.js";
import { fill } from "./i18n.js";
import { ActionMenu, ConfirmDialog, Modal, Select } from "./ui.js";

interface Sub { id: number; plan: string; status: string; provider: string; installments: number; totalCents: number; paidCents: number; createdAt: string }
interface Pay { id: number; amountCents: number; status: string; provider: string; createdAt: string; paidAt: string | null }
interface BillingData { plan: string; providers: { stripe: boolean; mercadopago: boolean }; subscriptions: Sub[]; payments: Pay[] }
interface Receipt {
  number: string; payer: string; email: string; plan: string; provider: string; amountCents: number;
  installments: number; paidAt: string | null; providerRef: string; subscriptionTotalCents: number; subscriptionPaidCents: number;
}
const PRICES: Record<string, number> = { solo: 4900, equipe: 12900 };

export function Billing(props: {
  locale: Locale; user: User; toast: ShowToast; onPlan: (plan: string) => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const [data, setData] = createSignal<BillingData | null>(null);
  const [plan, setPlan] = createSignal("solo");
  const [provider, setProvider] = createSignal("mercadopago");
  const [installments, setInstallments] = createSignal("1");
  const [partial, setPartial] = createSignal("");
  const [receipt, setReceipt] = createSignal<Receipt | null>(null);
  const [canceling, setCanceling] = createSignal<Sub | null>(null);
  async function load(): Promise<void> {
    const r = await api<BillingData>("/api/billing");
    setData(r); props.onPlan(r.plan);
  }
  createEffect(() => { void load().catch(() => undefined); });
  const statusName = (s: string) => ({
    pending: d().stPending, partial: d().stPartial, paid: d().stPaid, canceled: d().stCanceled, failed: d().stFailed,
  } as Record<string, string>)[s] ?? s;
  async function openReceipt(id: number): Promise<void> {
    try { setReceipt((await api<{ receipt: Receipt }>(`/api/billing/payments/${id}/receipt`)).receipt); }
    catch (err) { props.toast(errorText(props.locale, err), true); }
  }
  const receiptText = (r: Receipt): string => [
    `Sazumi — ${d().receiptTitle}`, `${d().receiptNumber}: ${r.number}`, `${d().receiptPayer}: ${r.payer} <${r.email}>`,
    `${d().thPlan}: ${r.plan}`, `${d().thProvider}: ${r.provider}`, `${d().thValue}: ${money(r.amountCents, props.locale)}`,
    `${d().thInstallments}: ${r.installments}x`, `${d().thDate}: ${r.paidAt ?? ""}`,
    `${d().thPaid}: ${money(r.subscriptionPaidCents, props.locale)} / ${money(r.subscriptionTotalCents, props.locale)}`,
  ].join("\n");
  return (
    <section class="panel-section">
      <header class="section-head"><h1>{d().billing}</h1></header>
      <p>{d().currentPlan}: <strong>{data()?.plan ?? props.user.plan}</strong>
        <Show when={data() && !data()?.providers.stripe && !data()?.providers.mercadopago}>
          {" "}— {d().noProvider}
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
          } catch (err) { props.toast(errorText(props.locale, err), true); }
        })();
      }}>
        <Select label={d().plan} value={plan()} onChange={setPlan} options={[
          { value: "solo", label: `solo — ${money(PRICES["solo"] ?? 0, props.locale)}${d().perMonth}` },
          { value: "equipe", label: `equipe — ${money(PRICES["equipe"] ?? 0, props.locale)}${d().perMonth}` }]} />
        <Select label={d().payMethod} value={provider()} onChange={setProvider} options={[
          { value: "mercadopago", label: "Mercado Pago" }, { value: "stripe", label: "Stripe" }]} />
        <Select label={d().installments} value={installments()} onChange={setInstallments}
          options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} />
        <label class="field"><span class="field-label">{d().partialNow}</span>
          <input inputmode="decimal" value={partial()} placeholder={d().partialPh}
            onInput={(e) => setPartial(e.currentTarget.value)} /></label>
        <div class="form-actions"><button type="submit" class="btn btn-primary">{d().goPay}</button></div>
      </form>
      <h3 class="block-title">{d().history}</h3>
      <Show when={(data()?.subscriptions.length ?? 0) > 0} fallback={<p class="empty">{d().noBilling}</p>}>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>{d().thPlan}</th><th>{d().thStatus}</th><th>{d().thProvider}</th><th>{d().thInstallments}</th>
            <th>{d().thTotal}</th><th>{d().thPaid}</th><th /></tr></thead>
          <tbody>
            <For each={data()?.subscriptions ?? []}>{(s) => (
              <tr><td>{s.plan}</td><td><span class={`bill-st bill-${s.status}`}>{statusName(s.status)}</span></td><td>{s.provider}</td>
                <td class="num">{s.installments}x</td>
                <td class="num">{money(s.totalCents, props.locale)}</td>
                <td class="num">{money(s.paidCents, props.locale)}</td>
                <td class="row-actions"><Show when={s.status === "pending" || s.status === "partial"}>
                  <ActionMenu label={d().moreActions} items={[
                    { label: d().cancelOpen, danger: true, onClick: () => setCanceling(s) }]} />
                </Show></td></tr>
            )}</For>
          </tbody>
        </table></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>{d().thPayment}</th><th>{d().thStatus}</th><th>{d().thProvider}</th><th>{d().thValue}</th><th>{d().thDate}</th><th /></tr></thead>
          <tbody>
            <For each={data()?.payments ?? []}>{(p) => (
              <tr><td class="num">#{p.id}</td><td><span class={`bill-st bill-${p.status}`}>{statusName(p.status)}</span></td><td>{p.provider}</td>
                <td class="num">{money(p.amountCents, props.locale)}</td>
                <td class="num">{(p.paidAt ?? p.createdAt).slice(0, 10)}</td>
                <td class="row-actions"><Show when={p.status === "paid"}>
                  <button type="button" class="btn btn-soft" onClick={() => void openReceipt(p.id)}>{d().receipt}</button>
                </Show></td></tr>
            )}</For>
          </tbody>
        </table></div>
      </Show>
      <Show when={receipt()}>
        {(r) => (
          <Modal title={d().receiptTitle} closeLabel={d().close} onClose={() => setReceipt(null)}>
            <dl class="receipt">
              <dt>{d().receiptNumber}</dt><dd class="mono">{r().number}</dd>
              <dt>{d().receiptPayer}</dt><dd>{r().payer}<span class="cell-sub">{r().email}</span></dd>
              <dt>{d().thPlan}</dt><dd>{r().plan}</dd>
              <dt>{d().thValue}</dt><dd class="num">{money(r().amountCents, props.locale)}</dd>
              <dt>{d().thInstallments}</dt><dd class="num">{r().installments}x</dd>
              <dt>{d().thProvider}</dt><dd>{r().provider}</dd>
              <dt>{d().thDate}</dt><dd class="num">{(r().paidAt ?? "").slice(0, 10)}</dd>
              <dt>{d().thPaid}</dt><dd class="num">{money(r().subscriptionPaidCents, props.locale)} / {money(r().subscriptionTotalCents, props.locale)}</dd>
            </dl>
            <div class="form-actions">
              <a class="btn btn-soft" download={`${r().number}.txt`}
                href={`data:text/plain;charset=utf-8,${encodeURIComponent(receiptText(r()))}`}>
                <Download size={14} />{d().receiptDownload}</a>
            </div>
          </Modal>
        )}
      </Show>
      <Show when={canceling()}>
        {(s) => (
          <ConfirmDialog danger title={d().cancelOpen} closeLabel={d().close}
            text={fill(d().cancelOpenText, { plan: s().plan })} confirm={d().cancelOpen} cancel={d().cancel}
            onClose={() => setCanceling(null)}
            onConfirm={() => void (async () => {
              try {
                await post(`/api/billing/subscriptions/${s().id}/cancel`, {});
                setCanceling(null); props.toast(d().toastCanceled); await load();
              } catch (err) { setCanceling(null); props.toast(errorText(props.locale, err), true); }
            })()} />
        )}
      </Show>
    </section>
  );
}
