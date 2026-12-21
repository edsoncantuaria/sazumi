# Sazumi

DMs de Instagram, Messenger y WhatsApp respondidos sin perder el control: solo
APIs oficiales, reglas escritas una vez y un triaje donde cada conversación
muestra la regla que respondió — o espera a una persona.

![Landing de Sazumi](docs/assets/landing.png)
![Triaje de Sazumi](docs/assets/triagem.png)

## Qué hace

- **Solo canales oficiales.** Instagram y Messenger por la Meta Graph API,
  WhatsApp por la WhatsApp Cloud API. El webhook exige `X-Hub-Signature-256`
  válido y verify token; tokens y app secrets quedan cifrados (AES-256-GCM) y
  nunca vuelven a la pantalla. Sin token el canal queda desconectado y no se
  envía ni se simula nada.
- **Reglas.** Palabra clave, intención, menú, horario, ausencia, variables
  (`{{nome}}`, `{{marca}}`, `{{canal}}`), traspaso a una persona, pausa por regla
  y por conversación. La simulación rotulada (con reloj de prueba) decide sin
  enviar nunca.
- **IA atada a la base.** Con `OPENROUTER_API_KEY`, la respuesta sale solo del
  FAQ de la marca; sin respuesta, llama a una persona; aprobación de borrador
  configurable.
- **Triaje por canal.** Columna con Instagram / Messenger / WhatsApp, estado de
  conexión y conteo real de quienes esperan; asumir, responder por la API
  oficial, pausar automatización, concluir y reabrir, etiquetas, contexto
  "¿por qué esta respuesta?" y números reales.
- **Cuenta.** Registro, login, logout (sesión HttpOnly, scrypt), recuperación por
  SMTP con error claro sin SMTP, logo de la marca con verificación de magic bytes.
- **Cobro.** Mercado Pago o Stripe, 1–12 cuotas, pago parcial, webhook firmado,
  recibo, historial y cancelación del cobro abierto sin borrar pagos confirmados.
  Sin proveedor, error claro, nunca un checkout falso.
- **Exportación.** CSV (conversaciones, mensajes, reglas, base, cobros) y copia
  JSON de la cuenta — nunca contraseña, sesión, token ni secret.
- **Idiomas.** pt-BR, inglés y español (banderas), sin UI nativa del navegador.

![Reglas](docs/assets/regras.png)
![Móvil](docs/assets/mobile.png)

## Stack

SolidJS + Vite + TypeScript, Hono en Node 24, `node:sqlite`. Funnel Display,
Funnel Sans y Spline Sans Mono incluidas con Fontsource (OFL); iconos de
`lucide-solid` (ISC). Sin CDN.

## Ejecutar

```bash
npm ci
cp .env.example .env   # APP_ENCRYPTION_KEY (32+ caracteres), APP_URL, proveedores
npm run build
npm start              # http://localhost:8787
```

Producción: `NODE_ENV=production`, `APP_URL` https (la cookie de sesión recibe
`Secure`), `SAZUMI_DB` en volumen persistente y claves de proveedor solo por
entorno. `scripts/seed-demo.mjs` se niega a correr en producción.

## Conectar los canales

1. Crear una app Meta con Instagram/Messenger y/o WhatsApp Cloud.
2. En Sazumi → Canales, indicar ID de la cuenta / phone number ID, token oficial
   y app secret. La pantalla muestra la ruta del webhook y el verify token.
3. Apuntar el webhook de Meta a `https://tu-host/api/webhooks/meta`
   (WhatsApp: `/api/webhooks/whatsapp`).

## Cómo probar

```bash
npm run check      # typecheck + lint
npm test           # 38 pruebas (reglas, API, recorrido integrado), sin red
npm run test:e2e   # 4 flujos en Chromium con dobles (npx playwright install chromium)
npm run screenshots
```

## Docs

[Decisiones](docs/decisions.md) · [Seguridad](SECURITY.md) ·
[Contribuir](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) ·
[English](README.md) · [Português](README.pt-BR.md)

MIT © Edson Cantuaria A. Neto
