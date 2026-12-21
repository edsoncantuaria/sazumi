# Sazumi

DMs de Instagram, Messenger e WhatsApp respondidas sem perder o controle: só
APIs oficiais, regras escritas uma vez e uma triagem em que cada conversa mostra
a regra que respondeu — ou espera uma pessoa.

![Landing da Sazumi](docs/assets/landing.png)
![Triagem da Sazumi](docs/assets/triagem.png)

## O que faz

- **Só canais oficiais.** Instagram e Messenger pela Meta Graph API, WhatsApp
  pela WhatsApp Cloud API. Webhook exige `X-Hub-Signature-256` válido e verify
  token; tokens e app secrets ficam cifrados (AES-256-GCM) e nunca voltam à
  tela. Sem token o canal fica desconectado e nada é enviado nem simulado.
- **Regras.** Palavra-chave, intenção, menu, horário, ausência, variáveis
  (`{{nome}}`, `{{marca}}`, `{{canal}}`), transferência para pessoa, pausa por
  regra e por conversa. A simulação rotulada (com relógio de teste) decide sem
  nunca enviar.
- **IA presa à base.** Com `OPENROUTER_API_KEY`, a resposta sai só do FAQ da
  marca; sem resposta, chama uma pessoa; aprovação de rascunho configurável.
- **Triagem por canal.** Coluna com Instagram / Messenger / WhatsApp, status de
  conexão e contagem real de quem espera; assumir, responder pela API oficial,
  pausar automação, concluir e reabrir, etiquetas, contexto "por que esta
  resposta?" e números reais.
- **Conta.** Cadastro, login, logout (sessão HttpOnly, scrypt), recuperação por
  SMTP com erro claro sem SMTP, logo da marca com checagem de magic bytes.
- **Cobrança.** Mercado Pago ou Stripe, 1–12 parcelas, pagamento parcial,
  webhook assinado, recibo, histórico e cancelamento da cobrança aberta sem
  apagar pagamento confirmado. Sem provedor, erro claro, nunca checkout falso.
- **Exportação.** CSV (conversas, mensagens, regras, base, cobranças) e backup
  JSON da conta — nunca senha, sessão, token ou secret.
- **Idiomas.** pt-BR, inglês e espanhol (bandeiras), sem UI nativa do navegador.

![Regras](docs/assets/regras.png)
![Celular](docs/assets/mobile.png)

## Stack

SolidJS + Vite + TypeScript, Hono em Node 24, `node:sqlite`. Funnel Display,
Funnel Sans e Spline Sans Mono embutidas via Fontsource (OFL); ícones do
`lucide-solid` (ISC). Sem CDN.

## Rodar

```bash
npm ci
cp .env.example .env   # APP_ENCRYPTION_KEY (32+ caracteres), APP_URL, provedores
npm run build
npm start              # http://localhost:8787
```

Produção: `NODE_ENV=production`, `APP_URL` https (cookie de sessão ganha
`Secure`), `SAZUMI_DB` em volume persistente e chaves de provedor só por
ambiente. `scripts/seed-demo.mjs` recusa rodar em produção.

## Conectar os canais

1. Criar um app Meta com Instagram/Messenger e/ou WhatsApp Cloud.
2. Em Sazumi → Canais, informar ID da conta / phone number ID, token oficial e
   app secret. A tela mostra o caminho do webhook e o verify token.
3. Apontar o webhook da Meta para `https://seu-host/api/webhooks/meta`
   (WhatsApp: `/api/webhooks/whatsapp`).

## Como testar

```bash
npm run check      # typecheck + lint
npm test           # 38 testes (regras, API, jornada integrada), sem rede
npm run test:e2e   # 4 fluxos no Chromium com dublês (npx playwright install chromium)
npm run screenshots
```

## Docs

[Decisões](docs/decisions.md) · [Segurança](SECURITY.md) ·
[Contribuir](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) ·
[English](README.md) · [Español](README.es.md)

MIT © Edson Cantuaria A. Neto
