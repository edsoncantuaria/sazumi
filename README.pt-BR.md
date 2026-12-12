# Rivta

Eu respondo minhas DMs do Instagram, Messenger e WhatsApp sem perder o
controle: só APIs oficiais, regras minhas e uma mesa de triagem onde cada
conversa carrega o selo da regra que respondeu.

![Landing do Rivta](docs/assets/landing.png)
![Mesa de triagem do Rivta](docs/assets/triagem.png)

## O que ele faz

- **Canais (só oficiais):** Instagram e Messenger pela Meta Graph API,
  WhatsApp pela WhatsApp Cloud API. Webhook verificado com
  `X-Hub-Signature-256` e verify token; token e app secret cifrados em
  repouso (AES-256-GCM). Nada de scraping nem automação em conta pessoal.
  Sem token, o canal fica desconectado e nada é enviado nem simulado.
- **Regras:** palavra-chave, intenção (pergunta/pedido/reclamação/spam/
  humano), menu de opções, horário de atendimento, mensagem de ausência,
  variáveis (`{{nome}}`, `{{marca}}`, `{{canal}}`), transferência para
  pessoa e pausa por conversa. Testo a regra contra uma mensagem digitada
  numa simulação rotulada que nunca envia.
- **IA presa à minha base:** com `OPENROUTER_API_KEY`, a resposta sai só do
  FAQ cadastrado da marca. Sem resposta na base, chama uma pessoa — preço e
  política nunca são inventados. Aprovação de rascunho é configurável.
- **Mesa de triagem:** conversas por trilha de canal, estado
  (automação/esperando/com pessoa), selo da regra, etiquetas, busca,
  resposta manual pela API oficial e métricas reais do banco (volume, tempo
  de resposta, automação × pessoa).
- **Conta e marca:** cadastro/login/logout com sessão HttpOnly e scrypt,
  recuperação por SMTP com erro claro sem SMTP, logo da marca com validação
  por magic bytes, prévia/troca/remoção.
- **Cobrança:** assinatura Mercado Pago ou Stripe, 1–12x e pagamento
  parcial (uma parte agora, o resto depois), webhook assinado, recibo e
  histórico. Sem provedor, erro claro — nunca checkout falso.
- **Idiomas:** pt-BR, inglês e espanhol, copy em primeira pessoa, modal/
  aviso/seletor/arquivo próprios (zero UI nativa).

![Regras](docs/assets/regras.png)
![Celular](docs/assets/mobile.png)

## Stack

SolidJS + Vite + TypeScript, Hono no Node 24, `node:sqlite`, Work Sans.
Identidade: campo azul-marinho profundo (#0E1E4A) com coral contido, app
neutro denso, trilhas por canal que viram a barra inferior no celular e
selos de regra rotacionados.

## Rodar

```bash
npm ci
cp .env.example .env   # preencher APP_ENCRYPTION_KEY (32+ caracteres) e provedores
npm run build
npm start              # http://localhost:8787
```

## Configurar os canais

1. Crio um app Meta com Instagram/Messenger e/ou WhatsApp Cloud.
2. No Rivta, conecto cada canal com ID da conta/phone number, token oficial
   e app secret. O Rivta mostra o caminho do webhook e o verify token.
3. Aponto o webhook da Meta para `https://meu-host/api/webhooks/meta`
   (WhatsApp: `/api/webhooks/whatsapp`) com esse verify token.
4. O envio usa `POST /me/messages` (Instagram/Messenger) e
   `POST /{phone-number-id}/messages` (WhatsApp) na Graph API.

## Verificar

```bash
npm run check
npm test
npm run test:e2e
npm run screenshots
```

English: [README.md](README.md) · Español: [README.es.md](README.es.md)

MIT © Edson Cantuaria A. Neto
