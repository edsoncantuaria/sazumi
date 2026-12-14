import { For, Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { money, t, type Locale } from "./lib.js";
import { LanguagePicker } from "./LanguagePicker.js";
import { Seal } from "./ui.js";

const plans = [
  { id: "free", cents: 0, brands: 1, channels: 1 },
  { id: "solo", cents: 4900, brands: 1, channels: 3 },
  { id: "equipe", cents: 12900, brands: 5, channels: 15 },
];

export function Landing(props: {
  locale: Locale; onLocale: (l: Locale) => void; onStart: () => void; onEnter: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const trailsData = () => [
    { node: "instagram", channel: "Instagram", msg: d().t1msg, seal: d().t1seal, reply: d().t1reply },
    { node: "whatsapp", channel: "WhatsApp", msg: d().t2msg, seal: d().t2seal, reply: d().t2reply },
    { node: "messenger", channel: "Messenger", msg: d().t3msg, seal: d().t3seal, reply: d().t3reply },
  ];

  // teste da regra contra mensagem de exemplo (demonstração local, nada é enviado)
  const [tested, setTested] = createSignal(-1);
  const [runs, setRuns] = createSignal(0);
  const samples = () => [
    { msg: d().t3msg, seal: d().t3seal, reply: d().t3reply, rule: 2 },
    { msg: d().t1msg, seal: d().t1seal, reply: d().t1reply, rule: 0 },
    { msg: d().t2msg, seal: d().t2seal, reply: d().t2reply, rule: 1 },
  ];
  const demoRules = () => [
    { name: d().rule1, seal: d().t1seal },
    { name: d().rule2, seal: d().t2seal },
    { name: d().rule3, seal: d().t3seal },
  ];
  const testedSample = () =>
    tested() >= 0 ? { ...samples()[tested()]!, run: runs() } : undefined;

  function replayRow(e: MouseEvent): void {
    if (reduced()) return;
    const row = e.currentTarget as HTMLElement;
    row.classList.remove("is-run");
    void row.offsetWidth;
    row.classList.add("is-run");
  }
  function testSample(i: number): void {
    setTested(i);
    setRuns(runs() + 1);
  }

  let rootEl: HTMLDivElement | undefined;
  let deskEl: HTMLDivElement | undefined;
  onMount(() => {
    if (reduced()) return;
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) en.target.classList.toggle("is-run", en.isIntersecting);
    }, { threshold: 0.3 });
    deskEl?.querySelectorAll<HTMLElement>(".desk-trail").forEach((el) => io.observe(el));
    rootEl?.classList.add("reveal-armed");
    const ioReveal = new IntersectionObserver((entries) => {
      for (const en of entries) en.target.classList.toggle("in-view", en.isIntersecting);
    }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    rootEl?.querySelectorAll<HTMLElement>(".reveal").forEach((el) => ioReveal.observe(el));
    onCleanup(() => { io.disconnect(); ioReveal.disconnect(); });
  });

  return (
    <div class="landing" ref={rootEl}>
      <header class="land-top">
        <span class="wordmark"><span class="mark" aria-hidden="true">R</span>Rivta</span>
        <span class="land-actions">
          <LanguagePicker value={props.locale}
            onChange={(v) => props.onLocale(v as Locale)} />
          <button type="button" class="btn btn-ghost-light" onClick={props.onEnter}>{d().enter}</button>
        </span>
      </header>
      <main>
        <section class="land-hero">
          <p class="eyebrow">{d().eyebrow}</p>
          <h1>{d().tagline}</h1>
          <p class="hero-sub">{d().heroSub}</p>
          <button type="button" class="btn btn-coral btn-lg" onClick={props.onStart}>{d().start}</button>
        </section>
        <section class="desk" aria-label={d().how} ref={deskEl}>
          <div class="desk-head">
            <span>{d().trail1}</span><span class="desk-arrow" aria-hidden="true">→</span>
            <span>{d().trail2}</span><span class="desk-arrow" aria-hidden="true">→</span>
            <span>{d().trail3}</span>
            <span class="desk-demo">{d().deskDemo}</span>
          </div>
          <For each={trailsData()}>{(trail, i) => (
            <button type="button" class="desk-trail is-run"
              style={{ "--stagger": `${i() * 0.18}s` }}
              onClick={replayRow} aria-label={`${trail.channel} — ${d().replay}`}>
              <span class="trail-channel">
                <span class={`trail-node node-${trail.node}`} aria-hidden="true" />{trail.channel}
              </span>
              <span class="trail-msg">{trail.msg}</span>
              <span class="trail-groove" aria-hidden="true">
                <span class="trail-rail" />
                <span class="trail-runner"><span class="trail-dot" /></span>
              </span>
              <span class="seal seal-rule trail-seal">{trail.seal}</span>
              <span class="trail-reply">{trail.reply}</span>
            </button>
          )}</For>
        </section>

        <section class="drawer reveal">
          <div class="drawer-side">
            <span class="drawer-tab">{d().rules}</span>
            <h2>{d().featRules}</h2>
            <p>{d().featRulesD}</p>
          </div>
          <div class="drawer-body">
            <div class="paper">
              <div class="ruletest">
                <div class="ruletest-rules">
                  <For each={demoRules()}>{(rule, i) => (
                    <div class={tested() === i() ? "demo-rule rule-hit" : "demo-rule"}>
                      <span class="demo-rule-name">{rule.name}</span>
                      <span class="demo-rule-groove" aria-hidden="true" />
                      <span class="demo-rule-seal">{rule.seal}</span>
                    </div>
                  )}</For>
                </div>
                <div class="ruletest-chips" role="group" aria-label={d().simulate}>
                  <For each={samples()}>{(sample, i) => (
                    <button type="button" class={tested() === i() ? "ruletest-chip active" : "ruletest-chip"}
                      aria-pressed={tested() === i()} onClick={() => testSample(i())}>
                      {sample.msg}
                    </button>
                  )}</For>
                </div>
                <p class="ruletest-hint">{tested() === -1 ? d().ruletestHint : d().simulationNote}</p>
                <Show when={testedSample()} keyed>
                  {(s) => (
                    <p class="ruletest-result" role="status">
                      <span class="seal seal-rule ruletest-seal">{s.seal}</span>
                      <span class="ruletest-reply">{s.reply}</span>
                    </p>
                  )}
                </Show>
              </div>
            </div>
          </div>
        </section>

        <section class="drawer reveal">
          <div class="drawer-side">
            <span class="drawer-tab">{d().triage}</span>
            <h2>{d().featInbox}</h2>
            <p>{d().featInboxD}</p>
          </div>
          <div class="drawer-body">
            <div class="paper">
              <p class="paper-tag">{d().deskDemo}</p>
              <div class="paper-conv">
                <span class="trail-node node-instagram" aria-hidden="true" />
                <span class="paper-conv-main">
                  <span class="paper-conv-top"><strong>Marina</strong><span class="paper-conv-ch">Instagram</span></span>
                  <span class="paper-conv-text">{d().t1msg}</span>
                  <span class="conv-seals">
                    <Seal text={d().bot} tone="bot" />
                    <Seal text={d().t1seal} />
                  </span>
                </span>
              </div>
              <div class="paper-conv">
                <span class="trail-node node-whatsapp" aria-hidden="true" />
                <span class="paper-conv-main">
                  <span class="paper-conv-top"><strong>João</strong><span class="paper-conv-ch">WhatsApp</span></span>
                  <span class="paper-conv-text">{d().t2msg}</span>
                  <span class="conv-seals">
                    <Seal text={d().waiting} tone="waiting" />
                    <Seal text={d().t2seal} />
                  </span>
                </span>
              </div>
            </div>
          </div>
        </section>

        <section class="drawer reveal">
          <div class="drawer-side">
            <span class="drawer-tab">{d().base}</span>
            <h2>{d().featAi}</h2>
            <p>{d().featAiD}</p>
          </div>
          <div class="drawer-body">
            <div class="paper">
              <div class="paper-faq">
                <span class="paper-faq-q">{d().t3msg}</span>
                <span class="paper-faq-a">{d().t3reply}</span>
              </div>
              <div class="paper-line">
                <Seal text={d().bot} tone="bot" />
                <span class="paper-line-text">{d().t1msg} → {d().t1reply}</span>
              </div>
              <div class="paper-line">
                <Seal text={d().t2seal} />
                <span class="paper-line-text">{d().t4msg} → {d().t2reply}</span>
              </div>
            </div>
          </div>
        </section>

        <section class="drawer reveal">
          <div class="drawer-side">
            <span class="drawer-tab">{d().channels}</span>
            <h2>{d().featOfficial}</h2>
            <p>{d().featOfficialD}</p>
          </div>
          <div class="drawer-body">
            <div class="api-lines">
              <div class="api-line">
                <span class="trail-node node-instagram" aria-hidden="true" />
                <span class="api-line-name">Instagram · Messenger</span>
                <span class="api-line-groove" aria-hidden="true" />
                <span class="api-line-path">/api/webhooks/meta</span>
              </div>
              <div class="api-line">
                <span class="trail-node node-whatsapp" aria-hidden="true" />
                <span class="api-line-name">WhatsApp Cloud</span>
                <span class="api-line-groove" aria-hidden="true" />
                <span class="api-line-path">/api/webhooks/whatsapp</span>
              </div>
              <span class="api-chip">X-Hub-Signature-256</span>
            </div>
          </div>
        </section>

        <section class="land-pricing reveal">
          <h2>{d().pricing}</h2>
          <div class="price-row">
            <For each={plans}>{(plan) => (
              <article class="price">
                <h3>{plan.id}</h3>
                <p class="price-value">{plan.cents === 0 ? d().free : `${money(plan.cents, props.locale)}${d().perMonth}`}</p>
                <p>{plan.brands} {d().planBrands} · {plan.channels} {d().planChannels}</p>
                <button type="button" class="btn btn-soft" onClick={props.onStart}>{d().start}</button>
              </article>
            )}</For>
          </div>
        </section>
      </main>
      <footer class="land-foot">Rivta — {d().featOfficialD}</footer>
    </div>
  );
}
