import { pickRule, type ChannelKind, type RuleLike } from "../shared/core.js";
import type { Dict } from "./i18n.js";

/** Regras de demonstração da landing, avaliadas pelo mesmo `pickRule` do servidor. Nada é enviado. */
const DEMO_RULES: RuleLike[] = [
  { id: 1, name: "s1", kind: "keyword", action: "reply", priority: 10, active: 1, channelKind: "all", response: "",
    trigger: "entrega, frete, preco, delivery, shipping, price, envio, precio" },
  { id: 2, name: "s2", kind: "keyword", action: "handoff", priority: 5, active: 1, channelKind: "all", response: "",
    trigger: "atendente, pessoa, humano, agent, person, human, operador, persona" },
  { id: 3, name: "s3", kind: "keyword", action: "reply", priority: 10, active: 1, channelKind: "all", response: "",
    trigger: "sabado, horario, abre, abrem, saturday, hours, open" },
];

export interface DemoResult { matched: boolean; handoff: boolean; rule: string; reply: string }
export function runDemo(text: string, channel: ChannelKind, d: Dict): DemoResult {
  const rule = pickRule(DEMO_RULES, text, channel);
  if (!rule) return { matched: false, handoff: true, rule: "", reply: d.resNoRule };
  const copy = { s1: [d.s1rule, d.s1reply], s2: [d.s2rule, d.s2reply], s3: [d.s3rule, d.s3reply] } as const;
  const [name, reply] = copy[rule.name as "s1" | "s2" | "s3"];
  return { matched: true, handoff: rule.action === "handoff", rule: name, reply };
}
