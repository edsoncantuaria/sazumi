import { For, Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { Check } from "lucide-solid";
import { Chevron } from "./ui.js";
import brFlag from "./assets/flags/br.svg";
import usFlag from "./assets/flags/us.svg";
import esFlag from "./assets/flags/es.svg";

// Bandeiras flag-icons 4x3 (lipis, MIT) embutidas no repo: pt-BR=Brasil, EN=EUA, ES=Espanha.
const FLAGS: Record<string, string> = { PT: brFlag, EN: usFlag, ES: esFlag };

export interface LanguageOption { value: string; code: string; name: string }

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { value: "pt-BR", code: "PT", name: "Português" },
  { value: "en", code: "EN", name: "English" },
  { value: "es", code: "ES", name: "Español" },
];

export function LanguagePicker(props: {
  value: string; onChange: (value: string) => void;
  align?: "start" | "end"; drop?: "down" | "up"; label?: string;
}): JSX.Element {
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;
  const current = () => LANGUAGE_OPTIONS.find((o) => o.value === props.value) ?? { value: props.value, code: "PT", name: props.value };
  const label = () => props.label ?? (props.value === "en" ? "Language" : props.value === "es" ? "Idioma" : "Idioma");
  onMount(() => {
    const onDoc = (e: MouseEvent) => {
      if (open() && root && !root.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    onCleanup(() => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    });
  });
  return (
    <div ref={root}
      class={`lang-picker${props.align === "start" ? " lang-picker-start" : ""}${props.drop === "up" ? " lang-picker-up" : ""}`}>
      <button type="button" class="lang-btn" aria-haspopup="listbox" aria-expanded={open()}
        aria-label={`${label()}: ${current().name}`}
        onClick={() => setOpen(!open())}>
        <img class="lang-flag" src={FLAGS[current().code]} alt="" width={20} height={15} />
        <span class="lang-code">{current().code}</span>
        <Chevron open={open()} />
      </button>
      <Show when={open()}>
        <ul class="lang-list" role="listbox" aria-label={label()}>
          <For each={LANGUAGE_OPTIONS}>{(option) => (
            <li>
              <button type="button" role="option" aria-selected={option.value === props.value}
                aria-label={option.name}
                class={option.value === props.value ? "lang-option is-active" : "lang-option"}
                onClick={() => { props.onChange(option.value); setOpen(false); }}>
                <img class="lang-flag" src={FLAGS[option.code]} alt="" width={20} height={15} />
                <span class="lang-code">{option.code}</span>
                <span class="lang-check" aria-hidden="true"><Show when={option.value === props.value}><Check size={13} /></Show></span>
              </button>
            </li>
          )}</For>
        </ul>
      </Show>
    </div>
  );
}
