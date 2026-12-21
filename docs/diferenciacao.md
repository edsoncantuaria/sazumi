# Sazumi — diferenciação visual

## Conceito
Central serena de DMs: campo claro, uma única pontuação quente (o selo âmbar da regra) e o canal como contexto primário. Na landing, tipo grande partido ("A DM chega" / "A regra decide") em volta de um quadro central com três cartões de canal em leque; o campo de teste executa o mesmo motor de regras do servidor.

## Fingerprint (6 dimensões) — registrado antes do mockup em `projeto.json`
1. Layout: manchete à esquerda + campo de teste, prova central partida, bandas assimétricas; app com coluna de canais + lista/fio.
2. Tipografia: Funnel Display + Funnel Sans + Spline Sans Mono.
3. Cor/campo: claro `#F4F6F8`, azul-caneta só em ação, âmbar só no selo.
4. Forma: raio ≤ 6px, hairline, linhas de caixa de entrada; avatar e marca circulares.
5. Navegação: coluna de canais com status/contagem + flyout de estado; barra inferior padrão no celular.
6. Movimento: SplitText por palavra, ScrollFloat, leque que reordena, DM → selo → resposta; só transform/opacity.

Comparação com os vizinhos em `SAZUMI-NOTAS.md` (≥ 4/6 de diferença contra cada um).

## Referências (padrão, nunca cópia)
Refero "Tatem" (inbox serena), React Bits SplitText/ScrollFloat, Scrolltide "Visor", Landingfolio SaaS/AI, Navbar Gallery Side Bar, CTA Gallery Form.

## Movimento
Manchete revela palavra a palavra; seções flutuam ao entrar; trocar de canal reordena o leque e a prova refaz DM → selo → resposta. Em `prefers-reduced-motion` tudo aparece estático.
