import { For, Show, createEffect, createSignal, on, onCleanup, onMount, type JSX } from "solid-js";
import { createMorph, type Morph } from "morphicons/dom";

function useDismiss(ref: () => HTMLElement | undefined, open: () => boolean, close: () => void): void {
  onMount(() => {
    const onDoc = (e: MouseEvent) => {
      const el = ref();
      if (open() && el && !el.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => { if (open() && e.key === "Escape") close(); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    onCleanup(() => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    });
  });
}

/** Chevron de estado (fechado/aberto) com morph de mola; respeita o reduced-motion do sistema. */
export function StateChevron(props: { open: boolean; class?: string }): JSX.Element {
  let path: SVGPathElement | undefined;
  let morph: Morph | undefined;
  onMount(() => {
    if (path) {
      morph = createMorph(path, props.open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6", {
        reducedMotion: "user",
        strokeWidth: 2,
      });
    }
  });
  createEffect(
    on(
      () => props.open,
      (open) => morph?.morphTo(open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"),
      { defer: true },
    ),
  );
  onCleanup(() => morph?.destroy());
  return (
    <svg class={props.class} width="14" height="14" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      style="display:block;flex:none" aria-hidden="true">
      <path ref={path} d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function Info(props: { text: string }): JSX.Element {
  const [open, setOpen] = createSignal(false);
  let root: HTMLSpanElement | undefined;
  useDismiss(() => root, open, () => setOpen(false));
  return (
    <span ref={root} class="info-wrap">
      <button type="button" class="info-btn" aria-label="Info" aria-expanded={open()}
        onClick={() => setOpen(!open())}>i</button>
      <Show when={open()}><span class="info-pop" role="note">{props.text}</span></Show>
    </span>
  );
}

export interface Option { value: string; label: string }
export function Select(props: {
  value: string; options: Option[]; onChange: (v: string) => void; label?: string; ariaLabel?: string;
}): JSX.Element {
  const [open, setOpen] = createSignal(false);
  let root: HTMLSpanElement | undefined;
  useDismiss(() => root, open, () => setOpen(false));
  const current = () => props.options.find((o) => o.value === props.value)?.label ?? props.value;
  return (
    <span ref={root} class="select-wrap">
      <Show when={props.label}><span class="field-label">{props.label}</span></Show>
      <button type="button" class="select-btn" aria-haspopup="listbox" aria-expanded={open()}
        aria-label={props.ariaLabel ? `${props.ariaLabel}: ${current()}` : undefined}
        onClick={() => setOpen(!open())}>
        <span>{current()}</span><StateChevron open={open()} class="chev" />
      </button>
      <Show when={open()}>
        <span class="select-menu" role="listbox" aria-label={props.ariaLabel ?? props.label}>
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

export interface MenuItem { label: string; onClick: () => void; danger?: boolean }
export function ActionMenu(props: { label: string; items: MenuItem[] }): JSX.Element {
  const [open, setOpen] = createSignal(false);
  let root: HTMLSpanElement | undefined;
  useDismiss(() => root, open, () => setOpen(false));
  return (
    <span ref={root} class="menu-wrap">
      <button type="button" class="btn btn-soft menu-trigger" aria-haspopup="menu" aria-expanded={open()}
        aria-label={props.label} onClick={() => setOpen(!open())}>⋯</button>
      <Show when={open()}>
        <div class="menu-pop" role="menu" aria-label={props.label}>
          <For each={props.items}>{(item) => (
            <button type="button" role="menuitem"
              class={item.danger ? "menu-item menu-item-danger" : "menu-item"}
              onClick={() => { setOpen(false); item.onClick(); }}>
              {item.label}
            </button>
          )}</For>
        </div>
      </Show>
    </span>
  );
}

export function Popover(props: {
  open: boolean; onOpenChange: (v: boolean) => void; trigger: JSX.Element; children: JSX.Element;
}): JSX.Element {
  let root: HTMLSpanElement | undefined;
  useDismiss(() => root, () => props.open, () => props.onOpenChange(false));
  return (
    <span ref={root} class="pop-wrap">
      {props.trigger}
      <Show when={props.open}>
        <div class="pop-panel" role="dialog">
          {props.children}
        </div>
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
