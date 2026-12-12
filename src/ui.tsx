import { For, Show, createSignal, type JSX } from "solid-js";

export function Info(props: { text: string }): JSX.Element {
  const [open, setOpen] = createSignal(false);
  return (
    <span class="info-wrap">
      <button type="button" class="info-btn" aria-label="Info" aria-expanded={open()}
        onClick={() => setOpen(!open())}>i</button>
      <Show when={open()}><span class="info-pop" role="note">{props.text}</span></Show>
    </span>
  );
}

export interface Option { value: string; label: string }
export function Select(props: {
  value: string; options: Option[]; onChange: (v: string) => void; label?: string;
}): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const current = () => props.options.find((o) => o.value === props.value)?.label ?? props.value;
  return (
    <span class="select-wrap">
      <Show when={props.label}><span class="field-label">{props.label}</span></Show>
      <button type="button" class="select-btn" aria-haspopup="listbox" aria-expanded={open()}
        onClick={() => setOpen(!open())}>
        <span>{current()}</span><span aria-hidden="true" class="chev">▾</span>
      </button>
      <Show when={open()}>
        <span class="select-menu" role="listbox">
          <For each={props.options}>{(option) => (
            <button type="button" role="option" aria-selected={option.value === props.value}
              class={option.value === props.value ? "select-item active" : "select-item"}
              onClick={() => { props.onChange(option.value); setOpen(false); }}>
              {option.label}
            </button>
          )}</For>
        </span>
      </Show>
    </span>
  );
}

export function Modal(props: {
  title: string; onClose: () => void; children: JSX.Element;
}): JSX.Element {
  return (
    <div class="modal-back" role="presentation" onClick={props.onClose}>
      <div class="modal" role="dialog" aria-modal="true" aria-label={props.title}
        onClick={(e) => e.stopPropagation()}>
        <div class="modal-head"><h2>{props.title}</h2>
          <button type="button" class="ghost-btn" aria-label="×" onClick={props.onClose}>×</button></div>
        {props.children}
      </div>
    </div>
  );
}

export function LogoPicker(props: {
  label: string; choose: string; removeLabel: string; currentUrl?: string;
  onFile: (file: File | null) => void; onRemove: () => void;
}): JSX.Element {
  const [preview, setPreview] = createSignal("");
  let input: HTMLInputElement | undefined;
  return (
    <div class="logo-picker">
      <span class="field-label">{props.label}</span>
      <div class="logo-row">
        <Show when={preview() || props.currentUrl} fallback={<span class="logo-empty" aria-hidden="true">R</span>}>
          <img class="logo-img" src={preview() || props.currentUrl} alt={props.label} />
        </Show>
        <button type="button" class="btn btn-soft" onClick={() => input?.click()}>{props.choose}</button>
        <Show when={preview() || props.currentUrl}>
          <button type="button" class="btn btn-ghost-danger"
            onClick={() => { setPreview(""); props.onFile(null); props.onRemove(); }}>
            {props.removeLabel}
          </button>
        </Show>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/gif,image/webp"
          class="visually-hidden" aria-label={props.label}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0] ?? null;
            props.onFile(file);
            if (file) setPreview(URL.createObjectURL(file));
          }} />
      </div>
    </div>
  );
}

export function Seal(props: { text: string; tone?: string }): JSX.Element {
  return <span class={`seal seal-${props.tone ?? "rule"}`}>{props.text}</span>;
}
