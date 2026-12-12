import { For, type JSX } from "solid-js";
import { money, t, type Locale } from "./lib.js";
import { Select } from "./ui.js";

const plans = [
  { id: "free", cents: 0, brands: 1, channels: 1 },
  { id: "solo", cents: 4900, brands: 1, channels: 3 },
  { id: "equipe", cents: 12900, brands: 5, channels: 15 },
];

export function Landing(props: {
  locale: Locale; onLocale: (l: Locale) => void; onStart: () => void; onEnter: () => void;
}): JSX.Element {
  const d = () => t(props.locale);
  const trails = () => [
    { channel: "Instagram", msg: "Oi! Quanto custa a entrega?", seal: "preço · regra", reply: "A entrega sai por R$ 12 e chega hoje até às 18h." },
    { channel: "WhatsApp", msg: "Quero falar com atendente", seal: "humano · transferência", reply: "Já chamei uma pessoa da equipe para continuar com você." },
    { channel: "Messenger", msg: "Vocês abrem sábado?", seal: "horário · base", reply: "Abrimos sábado das 9h às 13h." },
  ];
  return (
    <div class="landing">
      <header class="land-top">
        <span class="wordmark"><span class="mark" aria-hidden="true">R</span>Rivta</span>
        <span class="land-actions">
          <Select value={props.locale} onChange={(v) => props.onLocale(v as Locale)}
            options={[{ value: "pt-BR", label: "Português" }, { value: "en", label: "English" }, { value: "es", label: "Español" }]} />
          <button type="button" class="btn btn-ghost-light" onClick={props.onEnter}>{d().enter}</button>
        </span>
      </header>
      <section class="land-hero">
        <p class="eyebrow">Instagram · Messenger · WhatsApp — APIs oficiais</p>
        <h1>{d().tagline}</h1>
        <p class="hero-sub">{d().heroSub}</p>
        <button type="button" class="btn btn-coral btn-lg" onClick={props.onStart}>{d().start}</button>
      </section>
      <section class="desk" aria-label={d().how}>
        <div class="desk-head">
          <span>{d().trail1}</span><span class="desk-arrow" aria-hidden="true">→</span>
          <span>{d().trail2}</span><span class="desk-arrow" aria-hidden="true">→</span>
          <span>{d().trail3}</span>
        </div>
        <For each={trails()}>{(trail) => (
          <div class="trail">
            <span class="trail-channel">{trail.channel}</span>
            <span class="trail-line" aria-hidden="true"><span class="trail-dot" /></span>
            <span class="trail-msg">{trail.msg}</span>
            <span class="seal seal-rule">{trail.seal}</span>
            <span class="trail-reply">{trail.reply}</span>
          </div>
        )}</For>
      </section>
      <section class="land-feats">
        <For each={[
          [d().featRules, d().featRulesD], [d().featInbox, d().featInboxD],
          [d().featAi, d().featAiD], [d().featOfficial, d().featOfficialD],
        ]}>{([title, body]) => (
          <article class="feat"><h2>{title}</h2><p>{body}</p></article>
        )}</For>
      </section>
      <section class="land-pricing">
        <h2>{d().pricing}</h2>
        <div class="price-row">
          <For each={plans}>{(plan) => (
            <article class="price">
              <h3>{plan.id}</h3>
              <p class="price-value">{plan.cents === 0 ? d().free : `${money(plan.cents, props.locale)}${d().perMonth}`}</p>
              <p>{plan.brands} marca(s) · {plan.channels} canal(is)</p>
              <button type="button" class="btn btn-coral" onClick={props.onStart}>{d().start}</button>
            </article>
          )}</For>
        </div>
      </section>
      <footer class="land-foot">Rivta — {d().featOfficialD}</footer>
    </div>
  );
}
