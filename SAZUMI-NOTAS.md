# Sazumi — notas da renovação 10/42 (ex-Rivta)

Branch `renovacao-sazumi` a partir de `main` 9226d3e. Sem push, merge, deploy, domínio ou gasto.

## 1. Nome e evidência
- Rivta reprovado na avaliação de nome: `-vt-` travado em pt/ES, vizinhos Rive/Rivet e RIV-TA sueco, saturação de "v" no portfólio.
- **Sazumi** aprovado na avaliação de nome: sa-zu-mi, grafia inequívoca nos três idiomas, sem vizinho forte de software (só projeto pessoal DNS/captcha).
- `sazumi.com.br`: RDAP 404 (aparentemente livre) — **não registrado**. INPI **não verificado**.
- Renome aplicado em: UI, landing, auth, três READMEs, `index.html`/meta/og, favicon, `manifest.webmanifest`, `package.json`, cookie (`sazumi_session`), chave de idioma (`sazumi-locale`), env do banco (`SAZUMI_DB`, padrão `data/sazumi.db`), assunto do e-mail de recuperação, título do checkout (`Sazumi <plano>`), e-mail/seed demo (`demo@sazumi.example`), testes, e2e, capturas, `projeto.json`, docs.

## 2. Pesquisa da categoria (padrão extraído, nada copiado)
Fontes: buscas feitas em 2026-12-21 (páginas oficiais/blogs dos fornecedores; afirmações são do próprio fornecedor).

| Produto | O que faz | Padrão extraído | Como aparece na Sazumi |
|---|---|---|---|
| Manychat ([help](https://help.manychat.com/hc/en-us/articles/14281316989724), [blog](https://manychat.com/blog/what-are-keywords-ig/)) | Automação de DM do Instagram por gatilhos de palavra-chave/comentário, editor de fluxo, modelos prontos | Gatilho por palavra-chave como unidade simples; vários gatilhos por fluxo | Regra por palavra-chave com lista separada por vírgula, canal e prioridade; sem editor de fluxo visual (fora do escopo) |
| Chatfuel ([resenha](https://www.tidio.com/blog/chatfuel-review/)) | Nasceu em bots de Messenger; hoje agente de IA para DMs/comentários, caixa compartilhada | A IA virou o centro do produto | Contraponto: aqui regra decide primeiro e a IA só responde da base cadastrada |
| respond.io ([handover](https://respond.io/blog/customer-message-handovers), [inbox](https://respond.io/team-inbox)) | Caixa multicanal, dono único por conversa, transferência com contexto e notas | Handoff com contexto; um dono por conversa | Assumir / devolver / concluir / reabrir e "Por que esta resposta?" (contexto da regra sob demanda) |
| Trengo ([comparativo](https://sleekflow.io/blog/trengo-alternatives)) | Caixa omnichannel (e-mail, WhatsApp, Messenger, Instagram, voz) | Canal como cabeçalho da fila | Coluna de canais com status e contagem; sem e-mail/voz |
| SleekFlow ([inbox](https://sleekflow.io/en-gb/inbox)) | Caixa unificada WhatsApp/Instagram/Messenger + flow builder e agentes de IA | Roteamento por fluxo e primeira resposta | Regras por canal + menu; roteamento por equipe não existe (registrado como não aplicável) |

## 3. Referências (fonte a fonte)
| Referência | Padrão traduzido | Onde |
|---|---|---|
| Refero Styles "Tatem" | Inbox serena: hierarquia por tamanho/espaçamento, linhas separadas por respiro e hairline, **uma** pontuação quente | App todo; âmbar só no selo da regra; versão clara, Funnel Sans (não Inter) |
| React Bits SplitText + ScrollFloat | Manchete palavra a palavra; blocos flutuando na rolagem | `Landing.tsx` + `landing.css` (código próprio, só transform/opacity, IntersectionObserver) |
| Scrolltide "Visor" (parcial; sem copiar o pago) | Tipo grande partido em volta de quadro central com cartões em leque | Prova central: "A DM chega" / "A regra decide" em volta do quadro com 3 cartões de canal em leque contido |
| Landingfolio SaaS/AI (parcial: exemplo exato inacessível na busca) | Prova do produto como peça central | Prova interativa antes de qualquer seção de texto |
| Navbar Gallery Side Bar (Applore) | Rail rotulado com flyout de filtros | Coluna de canais com contagem; flyout de estado sob o canal ativo |
| CTA Gallery Form | CTA com campo de teste | Campo "Mensagem de um cliente" + "Ver a regra decidir" usa o mesmo `pickRule` do servidor sobre regras de demonstração rotuladas |

## 4. Identidade, ícone, fontes
- Paleta "central serena": fundo `#F4F6F8`, superfície branca, tinta `#16202B`, secundário `#5B6B7A`, traço `#D8DEE6`, azul-caneta `#2451C6` (ação/ativo/link; branco sobre ele ≈ 6,8:1), âmbar-sol `#E8A33D` só no selo da regra (tinta sobre ele ≈ 7,7:1). Verde `#1E7B4F` (conectado) e vermelho `#B42318` (destrutivo) são funcionais. Sem gradiente decorativo, sem sombra decorativa, raio ≤ 6px (avatar e marca são círculos; contato e logo).
- Status = forma (ícone lucide) + cor + rótulo.
- Fontes embutidas via Fontsource (OFL, sem CDN): Funnel Display (títulos), Funnel Sans (interface, peso máx. 600, números tabulares), Spline Sans Mono (horário/canal/código). Work Sans removida. Licenças em `public/licenses/`.
- Ícone: `MessagesSquare` de `lucide-solid` 1.94.0 (ISC), branco em círculo azul-caneta com anel âmbar fino — mesmo desenho em `public/favicon.svg`, `Mark.tsx` (landing, login, app), `icon-192/512.png`, `og.png` (gerados por `scripts/brand-assets.mjs`). `morphicons` removido; nenhum SVG artesanal de UI restou (bandeiras são flag-icons embutidas).
- Canais usam glifos genéricos do lucide (Camera/MessageCircle/Phone): lucide 1.x não traz ícones de marca.

### Fingerprint x vizinhos (≥ 4/6 em todos; registrado em `projeto.json` antes do mockup)
| Dimensão | Sazumi | Vizinhos (todos diferem) |
|---|---|---|
| Layout | manchete à esquerda + campo de teste, prova partida com leque, bandas assimétricas | rail, barra, índice, masthead, competência, despacho, mesa, balcão, itinerário |
| Tipografia | Funnel Display + Funnel Sans + Spline Sans Mono | nenhum usa Funnel; trios distintos |
| Cor/campo | claro `#F4F6F8` + azul-caneta + âmbar | Habora azul-noite/cobalto é campo profundo; os demais sálvia, grafite, terracota, vinho, petróleo, ameixa, verde-garrafa, framboesa |
| Forma | hairline, linhas de inbox, raio ≤ 6, selo âmbar retangular | forma parcialmente próxima de Lelko/Vekaro (hairline) — a única dimensão potencialmente compartilhada |
| Navegação | coluna de canais com status/contagem + flyout de estado | nenhum vizinho usa canal como contexto primário |
| Movimento | SplitText + ScrollFloat + leque que reordena | nenhum usa leque/SplitText |
→ 5/6 contra cada vizinho (forma é a única possível sobreposição).

## 5. Validação da navegação (DMs)
DM é conversa por canal: Instagram, Messenger e WhatsApp têm janelas, tokens e falhas próprias, então o **canal é o contexto primário**. A coluna esquerda mostra Todos/Instagram/Messenger/WhatsApp com conectado/desconectado e contagem real de "esperando pessoa" (a exceção acionável); o canal ativo abre um flyout de estado (esperando, automação, com pessoa, concluída). Destinos (Triagem, Regras, Base, Canais, Marca, Números, Assinatura — rotas reais) ficam abaixo; topo fino com busca global, bandeiras e conta. Triagem é lista + fio, com o contexto da regra sob demanda. No celular 390: barra inferior padrão (4 destinos + Mais), chips de canal na triagem e conversa em tela cheia com Voltar. Difere de rail sálvia, barra grafite, índice de prédio, masthead, sidebar de competência, despacho, mesa ameixa, faixa de balcão e itinerário.

## 6. Matriz de funcionalidades (nada removido)
| Funcionalidade | Estado |
|---|---|
| Canais Instagram/Messenger (Graph) e WhatsApp Cloud, webhook X-Hub-Signature-256 + verify token, token/secret AES-256-GCM, desconectado sem token | mantido |
| Regras palavra-chave/intenção/menu/horário/ausência/variáveis/transferência | mantido; + pausar/retomar regra, PATCH parcial |
| Pausa por conversa, simulação rotulada que não envia | mantido; + relógio do teste (`at`) |
| IA presa ao FAQ (OPENROUTER_API_KEY por env), sem resposta chama pessoa, aprovação de rascunho | mantido (persona/comportamento intactos) |
| Triagem por canal/estado/selo/etiquetas/busca/resposta manual/métricas | mantido; + concluir/reabrir, contexto da regra, vazio guiado, contagens por canal |
| Conta, sessão HttpOnly + scrypt, recuperação SMTP, logo magic bytes | mantido; + cookie `Secure` em https |
| Cobrança MP/Stripe 1–12x parcial webhook assinado | mantido; + recibo, cancelar cobrança aberta |
| Exportação | novo: CSV ×5 + backup JSON |
| pt/en/es por bandeira, zero UI nativa | mantido; textos internos agora completos nos 3 idiomas |
Planos e preços inalterados (`shared/core.ts`).

## 7. Dores sistêmicas corrigidas
1. `PATCH /api/rules/:id` zerava gatilho/resposta/ativa quando o campo vinha ausente → mantém o valor atual (teste na jornada).
2. Salvar a marca sobrescrevia os dias de atendimento com seg–sáb → preserva `hours.days`; horário `HH:MM` validado no cliente.
3. Telas de Regras/Base/Canais/Marca/Assinatura/Números/Auth tinham texto fixo em português e os códigos de erro `not-found`, `unauthorized`, `token-invalid`, `smtp-error`, `provider-error`, `plan-invalid` sem tradução → tudo em `src/i18n.{pt,en,es}.ts`, com teste de paridade de chaves.
4. Mensagens padrão de menu/ausência da marca nasciam sempre em pt → seguem o idioma da interface.
5. Remover FAQ e desconectar canal não pediam confirmação → `ConfirmDialog` (alertdialog); modais agora têm foco inicial, Esc, trap de Tab e devolvem o foco.
6. Sem como concluir conversa, cancelar cobrança aberta, baixar recibo ou exportar → implementados.
7. Retorno do checkout (`?billing=`) não dava feedback → toast e abre Assinatura.
8. Cookie sem `Secure` em https; seed demo podia rodar em produção → corrigidos.
9. Descoberto na captura: login inalcançável na landing 390 (botão escondido) → botão Entrar fica visível.

## 8. Checklist sistêmico (evidência)
| Item | Evidência |
|---|---|
| Landing → cadastro → onboarding vazio guiado → operação → assinatura → exportação → sair/voltar | `e2e/flow.spec.ts` "fluxo completo" |
| Canal conectado aparece na triagem e no filtro; contagem de esperando | `test/journey.test.ts` (overview, filtro por canal), e2e coluna de canais |
| Regra criada aparece na simulação e decide DM de teste com selo; pausar/retomar regra | journey "regra criada decide…", "pausar a regra…" |
| Pausar/retomar conversa | journey "pausar a conversa para de responder" |
| Webhook assinado → fila; assumir, responder manual, pausar, transferir, concluir, reabrir | journey "transferir, responder manual, concluir e reabrir" + e2e |
| FAQ criado alimenta a IA presa; sem resposta chama pessoa sem inventar | journey "base criada alimenta a IA presa" |
| Menu/horário/ausência no relógio do teste | journey (`at` domingo 03:00 → away; quarta 10:00 → menu); e2e relógio |
| Cobrança 1–12x/parcial, recibo, cancelar aberta sem apagar pago, assinatura inválida 400, sem provedor erro claro | journey bloco "cobrança" |
| CSV e backup isolados por conta, sem senha/sessão/token/secret | journey "CSV e backup…" e "outra conta…"; e2e backup |
| Relogar persiste; isolamento 401/404; token/secret não voltam | journey "relogar persiste", "outra conta…", lista de canais |
| Erro de formulário mantém o digitado | e2e "recuperação sem SMTP" |
| Mobile 390 sem rolagem horizontal nas tarefas principais | e2e "mobile 390" (landing, onboarding, triagem, detalhe, Regras/Base/Canais/Assinatura) |
| Idiomas internos completos | `test/support.test.ts` paridade de chaves + e2e troca para ES |
| Env produção documentada; seed recusado; cookie Secure; provedores só por env; dublê só em teste | `.env.example`, README, `seed-demo.mjs`, journey (Secure), `scripts/mock-providers.mjs` usado só por e2e/capturas |
| Sem token nada envia nem simula em silêncio | journey (sem canal, canal desconectado: 503 e nenhuma chamada Graph) |
| **Cancelar/remarcar** | Aplicado ao que existe: cobrança aberta, pausa/retomada de automação e de conversa. **Não se aplica:** remarcar (não há agenda neste produto) |

## 9. QA (2026-12-21, Node 24.22.3)
- `npm run check` → tsc (web + server) e eslint sem erros.
- `npm test` → **38/38** testes em 4 arquivos (core 10, support 4, api 9, journey 15).
- `npm run build` → ok (JS 157 kB, CSS 31,5 kB).
- `npm run test:e2e` → **4/4** (Chromium 160, `npx playwright install chromium` necessário nesta máquina).
- `node scripts/screenshots.mjs` → capturas 1440/1366/768/390 (landing, triagem, regras) olhadas: landing 1440 + full-page, triagem 1440/390, regras 1440, landing 390, og.png.
- Arquivos de produção ≤ 346 linhas (`Triage.tsx`); sem `any`.
- Greps: anti-IA no diff limpo; "rivta" só nestas notas (ver §11). Não rodado: axe automatizado (sem dependência instalada); contraste conferido por cálculo (§4).

## 10. Pendências
- Registrar domínio e checar INPI (dependem de OK do Edson).
- Renomear o repo no GitHub e mergear (orquestrador).
- Landingfolio: exemplo exato não acessível; adotado só o princípio.
- Foto/avatar de contato: as cargas Meta usadas aqui não trazem foto; o avatar é de iniciais. Se a Graph passar a fornecer `profile_pic`, entra no `Avatar`.
- Lista de bandas da landing mostra planos de `shared/core.ts` (mesma fonte do servidor); não há endpoint público de planos.
- Instalações existentes: o banco padrão mudou de `data/rivta.db` para `data/sazumi.db` (mover o arquivo ou definir `SAZUMI_DB`); cookie e chave de idioma renomeados invalidam sessões e preferência salvas uma vez.

## 11. Resíduos internos e históricos
- Nomes internos mantidos de propósito: variáveis de template `{{nome}}`, `{{marca}}`, `{{canal}}` (compatibilidade com regras já gravadas) e nomes de regra embutidos (`humano`, `menu`, `ausencia`, `base`, `ia-base`, `sem-regra`, `spam`) gravados no histórico de conversas; textos do motor em pt (persona atual) como "já chamei uma pessoa da {{marca}}" — fala simulada, comportamento preservado.
- "Rivta"/"rivta": histórico do git (commits antigos), diretório de trabalho `rivta-renovacao`, `RIVTA-PROMPT.txt` (briefing do orquestrador, não versionado) e estas notas. Nenhum outro arquivo versionado contém o nome.
- Arquivos de trabalho do orquestrador ficaram fora do commit.

## 12. Auditoria de design 11 (21/12/2026)

Branch `auditoria-design-11` a partir de `main` c2bea58. Sem push, merge, deploy ou gasto. Identidade intacta; nada de funcionalidade removida.

### Numeração fora da navegação (regra 21/12/2026)
- Coluna de canais e flyout de estado não mostram mais contador (os três pontos de `App.tsx`): "Todos", canais e linhas do flyout ficam sem dígito; o botão do canal ativo nem abre o flyout com números. `title` nativo removido.
- Espera acionável virou ponto de status sem número (` .wait-dot`, tinta `--ink`, 8 px — mesma cor de espera já usada no produto, como no ponto da barra inferior), em "Todos" e no canal com espera.
- `aria-label` sem número: "Instagram · conectado · Esperando pessoa" (e "Todos · Esperando pessoa" só quando há espera). Chave `waitingCount` saiu dos três dicionários (não havia outro uso).
- Não mexido de propósito: chip "Esperando pessoa N" da tela de Triagem e não-lidos dentro da lista de conversas (números de domínio, vivem na tela); barra inferior continua com ponto sem número.

### Colapso da navegação (rail)
- Botão próprio no topo da coluna (`PanelLeftClose`/`PanelLeft` de `lucide-solid` 1.94.0), `aria-expanded` + `aria-label` novo nos três idiomas (`sideCollapse`/`sideExpand`, sem primeira pessoa, paridade mantida).
- Estado persiste em `localStorage` na chave própria `sazumi-rail` (`"1"`/`"0"`), lido no arranque.
- Rail de 64 px: ícones de canal/destino e ponto de espera ficam visíveis e ancorados; rótulos saem por opacidade + deslize e ficam ocultos visualmente, com o nome preservado para leitor de tela via `aria-label` nos botões; títulos de seção viram visualmente ocultos; flyout de estados some no rail (filtro continua no combobox da Triagem).
- Só desktop: abaixo de 900 px a coluna já some inteira e o botão vai junto; mobile 390 com barra inferior intacta.

### Zero UI nativa: interruptor próprio
- `Switch` novo em `src/ui.tsx`: `button role="switch"` com `aria-checked`, `aria-label`, `disabled` suportado, foco visível do sistema, knob desliza só com `transform` (160 ms, `--ease` do produto), identidade azul-caneta (`--blue` ligado, `--surface-2` desligado).
- Substituídos os três checkboxes nativos com `accent-color`: regra ativa (`Rules.tsx`), IA e aprovação de rascunho (`BrandSettings.tsx`). `.check-field input` saiu do CSS.
- Varredura: sem `<select>`, `alert/confirm/prompt`, `input date/time/color/range`, radio nem `title` nativo no app; input file continua oculto atrás de botão próprio; combobox/modais próprios mantidos.

### Microanimação registrada (para o próximo não repetir finalidade/referência)
- Referência: designspells.com, feitiço nº 282 — "Sidebar animations in Roomsmith". Padrão traduzido (sem copiar código ou interface): a coluna anima ao recolher/expandir com os ícones ancorados; os rótulos esmaecem e deslizam (opacity + translateX, 180 ms no rail e 200 ms na largura, easing `--ease` do produto); só transform/opacity nas transições dos rótulos. Finalidade: orientar o colapso em rail introduzido nesta auditoria — não reutilizar como outra animação de sidebar.
- `prefers-reduced-motion`: o bloqueio global de `base.css` (`animation`/`transition` = none) já cobre as transições novas (largura, rótulos, knob); com movimento reduzido o colapso fica instantâneo.

### Controles auditados (adendo 05:14 — nada com cara padrão de navegador/SO)
| Controle | Estados conferidos/corrigidos |
|---|---|
| input/textarea | hover (borda `--ink-2`), disabled (fundo acinzentado, clique desativado), placeholder (`--ink-2`, opaco), `aria-invalid` agora também em textarea com foco avermelhado |
| input nativo escondido | spinners do `type=number` e botão limpar do `type=search` removidos via CSS (UI nativa do navegador) |
| button | `.btn-danger:hover` (novo token `--danger-hover`), `.btn-ghost-danger:hover`, `.link-btn:disabled`, `.info-btn:hover`, `.toast-action:hover` + foco branco |
| combobox próprio | `.select-btn` com borda azul em aberto (`aria-expanded`) e disabled; `.select-item`/`.menu-item` com foco visível e disabled |
| switch | hover, foco, disabled no novo componente |
| chip/exception-chip | hover sem estado ativo (borda/fundo) |
| lang | `.lang-btn:hover`, `.lang-option:focus-visible` |
| menu/abas/flyout | `.fly-row` com foco visível (fundo), hover já existente |
| modal, tooltip, file, calendário, radio | modal próprio mantido (foco/Esc/trap); tooltip é o `info-pop` próprio (sem `title` nativo); file segue atrás de botão próprio; não há input de data nem radio no produto (nada a fazer) |
| landing | botões de FAQ com hover e foco visível |

### QA desta auditoria (Node 24.22.3)
- `npm run check` → tsc (web + server) e eslint sem erros.
- `npm test` → **38/38** (core 10, support 4, api 9, journey 15).
- `npm run build` → ok (JS 158,7 kB, CSS 35,2 kB).
- `npm run test:e2e` → **5/5** (4 existentes + novo "painel: coluna de canais sem números, rail persistente e interruptor próprio", que cobre sidebar sem dígito, colapso/expandir com persistência e alternância do switch; nenhuma asserção enfraquecida — a checagem de contador virou "nenhum dígito na coluna", mais forte).
- `npm run screenshots` → capturas regeneradas (1440/1366/768/390; `capturas/` e `docs/assets/`); landing 1440, triagem 1440/390 e rail recolhido inspecionados: sem quebra.
