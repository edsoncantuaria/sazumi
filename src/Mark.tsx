import { MessagesSquare } from "lucide-solid";
import type { JSX } from "solid-js";

/** Marca Sazumi: MessagesSquare (lucide, ISC) branco em círculo azul-caneta com anel âmbar fino. */
export function Mark(props: { size?: number }): JSX.Element {
  const size = () => props.size ?? 28;
  return (
    <span class="mark" aria-hidden="true" style={{ width: `${size()}px`, height: `${size()}px` }}>
      <MessagesSquare size={Math.round(size() * 0.52)} stroke-width={2} />
    </span>
  );
}
export function Wordmark(props: { size?: number }): JSX.Element {
  return <span class="wordmark"><Mark size={props.size} />Sazumi</span>;
}
