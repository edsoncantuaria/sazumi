import { pt } from "./i18n.pt.js";
import { en } from "./i18n.en.js";
import { es } from "./i18n.es.js";

export type Locale = "pt-BR" | "en" | "es";
export type Dict = typeof pt;
const dict: Record<Locale, Dict> = { "pt-BR": pt, en, es };
export const t = (locale: Locale): Dict => dict[locale];
export const fill = (text: string, vars: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (_m, key: string) => vars[key] ?? "");
