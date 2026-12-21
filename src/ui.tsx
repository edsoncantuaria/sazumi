import { For, Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import {
  Bot, Camera, ChevronDown, CircleCheck, Clock, Ellipsis, Image as ImageIcon, MessageCircle, Pause,
  Phone, UserRound, X,
} from "lucide-solid";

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

/** Chevron de estado: o giro é só transform, desligado em reduced-motion pelo CSS. */
export function Chevron(props: { open: boolean; class?: string }): JSX.Element {
  return (
    <span class={`chev-wrap${props.open ? " is-open" : ""} ${props.class ?? ""}`} aria-hidden="true">
      <ChevronDown size={14} />
    </span>
  );
}

export function Info(props: { text: string; label: string }): JSX.Element {
  const [open, setOpen] = createSignal(false);
  let root: HTMLSpanElement | undefined;
  useDismiss(() => root, open, () => setOpen(false));
  return (
    <span ref={root} class="info-wrap">
      <button type="button" class="info-btn" aria-label={props.label} aria-expanded={open()}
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
        aria-label={props.ariaLabel ? `${props.ariaLabel}: ${current()}` : props.label ? `${props.label}: ${current()}` : undefined}
        onClick={() => setOpen(!open())}>
        <span>{current()}</span><Chevron open={open()} />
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
      <button type="button" class="btn btn-quiet menu-trigger" aria-haspopup="menu" aria-expanded={open()}
        aria-label={props.label} onClick={() => setOpen(!open())}><Ellipsis size={16} /></button>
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
      <Show when={props.open}><div class="pop-panel" role="dialog">{props.children}</div></Show>
    </span>
  );
}

/** Modal do sistema: foco entra no primeiro campo, Esc fecha, foco volta a quem abriu. */
export function Modal(props: {
  title: string; closeLabel: string; onClose: () => void; children: JSX.Element; alert?: boolean;
}): JSX.Element {
  let box: HTMLDivElement | undefined;
  onMount(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first = box?.querySelector<HTMLElement>("input, textarea, select, [data-autofocus], .modal-body button");
    (first ?? box)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
      if (e.key === "Tab" && box) {
        const items = [...box.querySelectorAll<HTMLElement>("button, input, textarea, [href]")]
          .filter((el) => !el.hasAttribute("disabled"));
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl?.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl?.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    onCleanup(() => { document.removeEventListener("keydown", onKey); opener?.focus?.(); });
  });
  return (
    <div class="modal-back" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
      <div ref={box} class="modal" tabindex="-1" role={props.alert ? "alertdialog" : "dialog"}
        aria-modal="true" aria-label={props.title}>
        <div class="modal-head"><h2>{props.title}</h2>
          <button type="button" class="btn btn-quiet" aria-label={props.closeLabel} onClick={props.onClose}>
            <X size={16} /></button></div>
        <div class="modal-body">{props.children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog(props: {
  title: string; text: string; confirm: string; cancel: string; closeLabel: string; danger?: boolean;
  onConfirm: () => void; onClose: () => void;
}): JSX.Element {
  return (
    <Modal title={props.title} closeLabel={props.closeLabel} onClose={props.onClose} alert>
      <p>{props.text}</p>
      <div class="form-actions">
        <button type="button" class="btn btn-soft" data-autofocus onClick={props.onClose}>{props.cancel}</button>
        <button type="button" class={props.danger ? "btn btn-danger" : "btn btn-primary"}
          onClick={props.onConfirm}>{props.confirm}</button>
      </div>
    </Modal>
  );
}

/** Interruptor próprio (zero UI nativa): botão role="switch", knob desliza só com transform. */
export function Switch(props: {
  checked: boolean; label: string; disabled?: boolean; onChange: (v: boolean) => void;
}): JSX.Element {
  return (
    <button type="button" role="switch" aria-checked={props.checked} aria-label={props.label}
      disabled={props.disabled} class={props.checked ? "switch on" : "switch"}
      onClick={() => props.onChange(!props.checked)}>
      <span class="switch-knob" aria-hidden="true" />
    </button>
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
        <Show when={preview() || props.currentUrl} fallback={<span class="logo-empty" aria-hidden="true"><ImageIcon size={18} /></span>}>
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
          class="visually-hidden" aria-label={props.label} tabindex="-1"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0] ?? null;
            props.onFile(file);
            if (file) setPreview(URL.createObjectURL(file));
          }} />
      </div>
    </div>
  );
}

/** Selo âmbar da regra: a única pontuação quente da interface. */
export function RuleSeal(props: { text: string }): JSX.Element {
  return <span class="rule-seal">{props.text}</span>;
}

const STATE_ICON = { waiting: Clock, bot: Bot, human: UserRound, closed: CircleCheck, paused: Pause } as const;
/** Estado = forma + cor + rótulo (nunca só cor). */
export function StateTag(props: { state: string; label: string }): JSX.Element {
  const Icon = STATE_ICON[props.state as keyof typeof STATE_ICON] ?? Bot;
  return <span class={`state-tag state-${props.state}`}><Icon size={12} />{props.label}</span>;
}

export function ChannelGlyph(props: { kind: string; size?: number }): JSX.Element {
  const size = () => props.size ?? 14;
  return (
    <span class={`ch-glyph ch-${props.kind}`} aria-hidden="true">
      {props.kind === "instagram" ? <Camera size={size()} />
        : props.kind === "whatsapp" ? <Phone size={size()} /> : <MessageCircle size={size()} />}
    </span>
  );
}

const initials = (name: string): string =>
  name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase() || "?";
export function Avatar(props: { name: string; size?: number }): JSX.Element {
  const px = () => `${props.size ?? 34}px`;
  return <span class="avatar" aria-hidden="true" style={{ width: px(), height: px() }}>{initials(props.name)}</span>;
}
