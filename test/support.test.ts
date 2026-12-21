import { describe, expect, it } from "vitest";
import { toCsv } from "../server/exports.js";
import { runDemo } from "../src/landing-demo.js";
import { t } from "../src/i18n.js";

describe("toCsv", () => {
  it("escapa aspas, vírgulas e quebras de linha", () => {
    expect(toCsv(["a", "b"], [["x,y", 'diz "oi"'], ["l1\nl2", null]])).toBe('a,b\n"x,y","diz ""oi"""\n"l1\nl2",\n');
  });
  it("neutraliza fórmulas de planilha", () => {
    expect(toCsv(["a"], [["=SOMA(A1)"], ["+1"], ["@x"]])).toBe("a\n'=SOMA(A1)\n'+1\n'@x\n");
  });
});

describe("landing demo", () => {
  it("usa o mesmo motor de regras e nunca inventa resposta", () => {
    const pt = t("pt-BR");
    expect(runDemo("Quanto custa a entrega?", "instagram", pt)).toMatchObject({ matched: true, rule: pt.s1rule });
    expect(runDemo("Quero falar com atendente", "whatsapp", pt)).toMatchObject({ matched: true, handoff: true });
    expect(runDemo("Vocês abrem sábado?", "messenger", pt).rule).toBe(pt.s3rule);
    expect(runDemo("qual a cor do céu", "instagram", pt)).toMatchObject({ matched: false, handoff: true });
    expect(runDemo("How much is shipping?", "instagram", t("en")).rule).toBe(t("en").s1rule);
  });
});

describe("i18n", () => {
  it("os três idiomas têm exatamente as mesmas chaves", () => {
    const keys = (o: object): string[] => Object.keys(o).sort();
    expect(keys(t("en"))).toEqual(keys(t("pt-BR")));
    expect(keys(t("es"))).toEqual(keys(t("pt-BR")));
    expect(keys(t("en").errors)).toEqual(keys(t("pt-BR").errors));
    expect(keys(t("es").errors)).toEqual(keys(t("pt-BR").errors));
  });
});
