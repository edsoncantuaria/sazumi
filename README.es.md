# Rivta

Respondo mis DMs de Instagram, Messenger y WhatsApp sin perder el control:
solo APIs oficiales, reglas mías y una mesa de triaje donde cada
conversación lleva el sello de la regla que respondió.

![Landing de Rivta](docs/assets/landing.png)
![Mesa de triaje de Rivta](docs/assets/triagem.png)

## Qué hace

- **Canales (solo oficiales):** Instagram y Messenger por la Meta Graph
  API, WhatsApp por la WhatsApp Cloud API. Webhook verificado con
  `X-Hub-Signature-256` y verify token; token y app secret cifrados en
  reposo (AES-256-GCM). Nada de scraping ni automatización en cuenta
  personal. Sin token, el canal queda desconectado y nada se envía ni se
  simula.
- **Reglas:** palabra clave, intención (pregunta/pedido/reclamo/spam/
  humano), menú de opciones, horario de atención, mensaje de ausencia,
  variables (`{{nome}}`, `{{marca}}`, `{{canal}}`), transferencia a una
  persona y pausa por conversación. Pruebo la regla contra un mensaje en
  una simulación etiquetada que nunca envía.
- **IA atada a mi base:** con `OPENROUTER_API_KEY`, la respuesta sale solo
  del FAQ registrado de la marca. Sin respuesta en la base, llama a una
  persona — el precio y la política nunca se inventan. La aprobación de
  borradores es configurable.
- **Mesa de triaje:** conversaciones por vía de canal, estado
  (automatización/esperando/con persona), sello de la regla, etiquetas,
  búsqueda, respuesta manual por la API oficial y métricas reales de la
  base de datos (volumen, tiempo de respuesta, automatización × persona).
- **Cuenta y marca:** registro/login/logout con sesión HttpOnly y scrypt,
  recuperación por SMTP con error claro sin SMTP, logo de la marca con
  validación por magic bytes, vista previa/cambio/eliminación.
- **Cobro:** suscripción Mercado Pago o Stripe, 1–12 cuotas y pago parcial
  (una parte ahora, el resto después), webhook firmado, recibo e historial.
  Sin proveedor, error claro — nunca un checkout falso.
- **Idiomas:** pt-BR, inglés y español, texto en primera persona,
  modal/aviso/selector/archivo propios (cero UI nativa).

![Reglas](docs/assets/regras.png)
![Móvil](docs/assets/mobile.png)

## Stack

SolidJS + Vite + TypeScript, Hono en Node 24, `node:sqlite`, Work Sans.
Identidad: campo azul marino profundo (#0E1E4A) con coral contenido, app
neutra densa, vías por canal que se vuelven la barra inferior en el móvil y
sellos de regla rotados.

## Ejecutar

```bash
npm ci
cp .env.example .env   # completar APP_ENCRYPTION_KEY (32+ caracteres) y proveedores
npm run build
npm start              # http://localhost:8787
```

## Configurar los canales

1. Creo una app Meta con Instagram/Messenger y/o WhatsApp Cloud.
2. En Rivta conecto cada canal con ID de cuenta/phone number, token oficial
   y app secret. Rivta muestra la ruta del webhook y el verify token.
3. Apunto el webhook de Meta a `https://mi-host/api/webhooks/meta`
   (WhatsApp: `/api/webhooks/whatsapp`) con ese verify token.
4. El envío usa `POST /me/messages` (Instagram/Messenger) y
   `POST /{phone-number-id}/messages` (WhatsApp) en la Graph API.

## Verificar

```bash
npm run check
npm test
npm run test:e2e
npm run screenshots
```

English: [README.md](README.md) · Português: [README.pt-BR.md](README.pt-BR.md)

MIT © Edson Cantuaria A. Neto
