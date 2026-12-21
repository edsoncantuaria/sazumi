import { For, Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { ArrowRight, Check, Circle, Plus } from "lucide-solid";
import { PLANS, type ChannelKind } from "../shared/core.js";
import { money, t, type Locale } from "./lib.js";
import { runDemo } from "./landing-demo.js";
import { LanguagePicker } from "./LanguagePicker.js";
import { Wordmark } from "./Mark.js";
import { Avatar, ChannelGlyph, RuleSeal, StateTag } from "./ui.js";

const CHANNELS: { kind: ChannelKind; label: string }[] = [
  { kind: "instagram", label: "Instagram" }, { kind: "messenger", label: "Messenger" }, { kind: "whatsapp", label: "WhatsApp" },
];

export function Landing(props: {
  locale: Locale; onLocale: (l: Locale) => void; onStart: () => void; onEnter: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sampleFor = (kind: ChannelKind): string => kind === "instagram" ? d().s1msg : kind === "whatsapp" ? d().s2msg : d().s3msg;
  const handle = (kind: ChannelKind): string =>
    kind === "instagram" ? d().chInstagramHandle : kind === "messenger" ? d().chMessengerHandle : d().chWhatsappHandle;

  const [channel, setChannel] = createSignal<ChannelKind>("instagram");
  const [typed, setTyped] = createSignal("");
  // a prova nasce com a DM de exemplo do canal; vira o texto digitado depois do primeiro teste
  const [sent, setSent] = createSignal<string | null>(null);
  const [runKey, setRunKey] = createSignal(0);
  const [openFaq, setOpenFaq] = createSignal(-1);
  const shown = () => sent() ?? sampleFor(channel());
  const result = () => runDemo(shown(), channel(), d());
  const words = () => d().heroTitle.split(" ");

  function test(text: string, kind: ChannelKind = channel()): void {
    if (!text.trim()) return;
    setChannel(kind); setSent(text.trim()); setRunKey(runKey() + 1);
    document.getElementById("prova")?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
  }
  function pick(kind: ChannelKind): void { setChannel(kind); setSent(null); setTyped(""); setRunKey(runKey() + 1); }

  let rootEl: HTMLDivElement | undefined;
  onMount(() => {
    if (reduced()) return;
    rootEl?.classList.add("armed");
    requestAnimationFrame(() => rootEl?.classList.add("split-go"));
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) { en.target.classList.add("in-view"); io.unobserve(en.target); }
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    rootEl?.querySelectorAll<HTMLElement>(".float").forEach((el) => io.observe(el));
    onCleanup(() => io.disconnect());
  });

  const inboxRows = () => [
    { name: "Marina", kind: "instagram", text: d().s1msg, state: "bot", stateLabel: d().bot, rule: d().s1rule },
    { name: "João", kind: "whatsapp", text: d().s2msg, state: "waiting", stateLabel: d().waiting, rule: d().s2rule },
    { name: "Clara", kind: "messenger", text: d().s3msg, state: "bot", stateLabel: d().bot, rule: d().s3rule },
  ];
  const faqs = () => [
    { q: d().faq1q, a: d().faq1a }, { q: d().faq2q, a: d().faq2a },
    { q: d().faq3q, a: d().faq3a }, { q: d().faq4q, a: d().faq4a },
  ];

  return (
    <div class="landing" ref={rootEl}>
      <a class="skip-link" href="#main">{d().skip}</a>
      <header class="land-top">
        <Wordmark size={30} />
        <nav class="land-nav" aria-label={d().navMain}>
          <a href="#prova">{d().navHow}</a><a href="#planos">{d().navPlans}</a><a href="#perguntas">{d().navFaq}</a>
        </nav>
        <span class="land-actions">
          <LanguagePicker value={props.locale} label={d().language} onChange={(v) => props.onLocale(v as Locale)} />
          <button type="button" class="btn btn-quiet" onClick={props.onEnter}>{d().enter}</button>
          <button type="button" class="btn btn-soft" onClick={props.onStart}>{d().start}</button>
        </span>
      </header>
      <main id="main">
        <section class="l-hero">
          <p class="kicker">{d().heroKicker}</p>
          <h1 class="split" aria-label={d().heroTitle}>
            <For each={words()}>{(word, i) => (
              <><span class="w" aria-hidden="true"><span class="w-in" style={{ "--i": i() }}>{word}</span></span>{" "}</>
            )}</For>
          </h1>
          <p class="hero-sub">{d().heroSub}</p>
          <form class="test-form" onSubmit={(e) => { e.preventDefault(); test(typed() || sampleFor(channel())); }}>
            <label class="test-field">
              <span class="field-label">{d().testLabel}</span>
              <input value={typed()} placeholder={d().testPh} onInput={(e) => setTyped(e.currentTarget.value)} />
            </label>
            <button type="submit" class="btn btn-primary btn-lg">{d().testCta}<ArrowRight size={16} /></button>
          </form>
          <p class="test-note">{d().testNote}</p>
          <div class="test-try" role="group" aria-label={d().testTry}>
            <span>{d().testTry}</span>
            <For each={[d().s1msg, d().s2msg, d().s3msg]}>{(msg) => (
              <button type="button" class="chip" onClick={() => { setTyped(msg); test(msg); }}>{msg}</button>
            )}</For>
          </div>
        </section>

        <section class="visor" id="prova" aria-label={d().navHow}>
          <p class="visor-word visor-left float" aria-hidden="true">{d().proofLeft}</p>
          <div class="visor-frame">
            <div class="fan" role="group" aria-label={d().proofCaption}>
              <For each={CHANNELS}>{(c) => {
                const pos = () => {
                  const order = CHANNELS.map((x) => x.kind);
                  const rel = order.indexOf(c.kind) - order.indexOf(channel());
                  return rel === 0 ? 0 : ((rel + 3) % 3 === 1 ? 1 : -1);
                };
                return (
                  <button type="button" class="fan-card" data-pos={pos()} aria-pressed={channel() === c.kind}
                    onClick={() => pick(c.kind)}>
                    <span class="fan-head"><ChannelGlyph kind={c.kind} size={15} /><strong>{c.label}</strong>
                      <span class="fan-tag">{d().sampleLabel}</span></span>
                    <span class="fan-handle mono">{handle(c.kind)}</span>
                    <span class="fan-dm">{sampleFor(c.kind)}</span>
                  </button>
                );
              }}</For>
            </div>
            <For each={[runKey()]}>{() => (
            <div class="flow" aria-live="polite">
              <div class="flow-step flow-dm" style={{ "--n": 0 }}>
                <Avatar name="Cliente" size={26} /><p>{shown()}</p>
              </div>
              <span class="flow-arrow" aria-hidden="true"><ArrowRight size={16} /></span>
              <div class="flow-step flow-seal" style={{ "--n": 1 }}>
                <Show when={result().matched} fallback={<StateTag state="waiting" label={d().waiting} />}>
                  <RuleSeal text={`${d().resRule}: ${result().rule}`} />
                </Show>
              </div>
              <span class="flow-arrow" aria-hidden="true"><ArrowRight size={16} /></span>
              <div class="flow-step flow-reply" style={{ "--n": 2 }}>
                <span class="flow-who">{result().handoff && result().matched ? d().resPerson : d().resReply}</span>
                <p>{result().reply}</p>
              </div>
            </div>
            )}</For>
          </div>
          <p class="visor-word visor-right float" aria-hidden="true">{d().proofRight}</p>
        </section>

        <section class="band float">
          <div class="band-text"><p class="kicker">{d().sec1Kicker}</p><h2>{d().sec1Title}</h2><p>{d().sec1Text}</p></div>
          <div class="band-proof">
            <For each={[
              { n: d().s1rule, tr: d().demoRule1, a: d().actReply }, { n: d().s2rule, tr: d().demoRule2, a: d().actHandoff },
              { n: d().s3rule, tr: d().demoRule3, a: d().actReply },
            ]}>{(r) => (
              <div class="rule-row"><RuleSeal text={r.n} /><span class="mono">{r.tr}</span><span class="muted">{r.a}</span></div>
            )}</For>
          </div>
        </section>

        <section class="band float">
          <div class="band-text"><p class="kicker">{d().sec2Kicker}</p><h2>{d().sec2Title}</h2><p>{d().sec2Text}</p></div>
          <div class="band-proof inbox-proof">
            <p class="sample-tag">{d().sampleLabel}</p>
            <For each={inboxRows()}>{(r) => (
              <div class="inbox-row">
                <Avatar name={r.name} />
                <span class="inbox-main">
                  <span class="inbox-top"><strong>{r.name}</strong><ChannelGlyph kind={r.kind} size={12} /></span>
                  <span class="inbox-text">{r.text}</span>
                  <span class="conv-tags"><StateTag state={r.state} label={r.stateLabel} /><RuleSeal text={`${d().ruleSeal}: ${r.rule}`} /></span>
                </span>
              </div>
            )}</For>
          </div>
        </section>

        <section class="band float">
          <div class="band-text"><p class="kicker">{d().sec3Kicker}</p><h2>{d().sec3Title}</h2><p>{d().sec3Text}</p></div>
          <div class="band-proof">
            <p class="sample-tag">{d().sampleLabel}</p>
            <div class="faq-pair"><span class="muted">{d().faqQuestion}</span><strong>{d().s3msg}</strong><p>{d().s3reply}</p></div>
            <div class="faq-pair faq-miss"><span class="muted">{d().faqQuestion}</span><strong>{d().resNoRule.split(".")[0]}.</strong>
              <p><StateTag state="waiting" label={d().waiting} /></p></div>
          </div>
        </section>

        <section class="band float">
          <div class="band-text"><p class="kicker">{d().sec4Kicker}</p><h2>{d().sec4Title}</h2><p>{d().sec4Text}</p></div>
          <div class="band-proof">
            <For each={CHANNELS}>{(c) => (
              <div class="chan-row"><ChannelGlyph kind={c.kind} size={15} /><strong>{c.label}</strong>
                <span class="ch-status"><i aria-hidden="true" />{d().chStatusOff}</span>
                <span class="mono muted">/api/webhooks/{c.kind === "whatsapp" ? "whatsapp" : "meta"}</span></div>
            )}</For>
            <p class="muted band-note"><Circle size={11} /> {d().chStatusHint} <span class="mono">X-Hub-Signature-256</span></p>
          </div>
        </section>

        <section class="plans float" id="planos">
          <h2>{d().plansTitle}</h2><p class="muted">{d().plansText}</p>
          <div class="plan-row">
            <For each={PLANS}>{(plan) => (
              <article class="plan">
                <h3>{plan.id}</h3>
                <p class="plan-price num">{plan.priceCents === 0 ? d().free : `${money(plan.priceCents, props.locale)}${d().perMonth}`}</p>
                <p class="muted"><Check size={13} /> {plan.brands} {d().planBrands}</p>
                <p class="muted"><Check size={13} /> {plan.channels} {d().planChannels}</p>
                <button type="button" class="btn btn-soft" onClick={props.onStart}>{d().start}</button>
              </article>
            )}</For>
          </div>
        </section>

        <section class="faq float" id="perguntas">
          <h2>{d().faqTitle}</h2>
          <For each={faqs()}>{(item, i) => (
            <div class={openFaq() === i() ? "faq-item open" : "faq-item"}>
              <button type="button" aria-expanded={openFaq() === i()} onClick={() => setOpenFaq(openFaq() === i() ? -1 : i())}>
                <span>{item.q}</span><Plus size={16} />
              </button>
              <Show when={openFaq() === i()}><p>{item.a}</p></Show>
            </div>
          )}</For>
        </section>

        <section class="final-cta float">
          <h2>{d().ctaTitle}</h2>
          <button type="button" class="btn btn-primary btn-lg" onClick={props.onStart}>{d().start}<ArrowRight size={16} /></button>
        </section>
      </main>
      <footer class="land-foot"><Wordmark size={22} /><span>{d().footNote}</span></footer>
    </div>
  );
}
