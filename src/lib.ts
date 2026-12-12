export type Locale = "pt-BR" | "en" | "es";
export interface User { id: number; name: string; email: string; plan: string }
export interface Brand {
  id: number; name: string; description: string; locale: string;
  hours: { open: string; close: string; days: number[] };
  awayMessage: string; menuMessage: string; aiApproval: boolean; aiEnabled: boolean; hasLogo: boolean;
}
export interface Channel {
  id: number; kind: string; externalId: string; displayName: string; status: string;
  lastError: string; hasToken: boolean; hasAppSecret: boolean; verifyToken: string;
}
export interface Rule {
  id: number; name: string; kind: string; trigger: string; response: string;
  action: string; channelKind: string; priority: number; active: boolean;
}
export interface Faq { id: number; question: string; answer: string }
export interface Conversation {
  id: number; channelKind: string; channelName: string; customerName: string; externalId: string;
  state: string; paused: boolean; labels: string; intent: string; unread: number;
  lastRule: string; lastAt: string; lastText: string; lastSender: string;
}
export interface Message {
  id: number; direction: string; sender: string; text: string;
  ruleName: string; status: string; createdAt: string;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "error");
  return data;
}
export const post = <T,>(path: string, body: unknown): Promise<T> =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });

const dict = {
  "pt-BR": {
    tagline: "Eu respondo minhas DMs sem perder o controle",
    heroSub: "Conecto Instagram, Messenger e WhatsApp pelas APIs oficiais, escrevo minhas regras uma vez e vejo cada conversa na mesa de triagem — com o selo da regra que respondeu.",
    start: "Criar minha conta", enter: "Entrar na minha mesa", how: "Como eu trabalho",
    trail1: "Chega a DM", trail2: "Minha regra decide", trail3: "Respondo ou chamo uma pessoa",
    featRules: "Regras minhas, não caixa-preta", featRulesD: "Palavra-chave, intenção, menu, horário e ausência. Testo a regra contra uma mensagem antes de ela valer.",
    featInbox: "Triagem com selo", featInboxD: "Cada conversa mostra canal, estado e qual regra respondeu. Pauso a automação conversa a conversa.",
    featAi: "IA presa à minha base", featAiD: "Com OpenRouter, a resposta sai só do meu FAQ cadastrado. Sem base, ela chama uma pessoa — nunca inventa preço.",
    featOfficial: "Só API oficial", featOfficialD: "Meta Graph e WhatsApp Cloud, webhook assinado. Nada de scraping, nada contra os termos.",
    pricing: "Planos", perMonth: "/mês", free: "Grátis",
    triage: "Triagem", rules: "Minhas regras", base: "Minha base", channels: "Meus canais",
    brand: "Minha marca", billing: "Minha assinatura", metrics: "Meus números",
    allChannels: "Todos os canais", waiting: "Esperando pessoa", bot: "Automação", human: "Com pessoa",
    search: "Buscar conversa ou etiqueta", replyPh: "Escrevo como pessoa nesta conversa…",
    send: "Enviar pelo canal", pause: "Pausar automação", resume: "Retomar automação",
    handoff: "Assumir conversa", giveBack: "Devolver à automação", labels: "Etiquetas (separadas por vírgula)",
    save: "Salvar", cancel: "Cancelar", remove: "Remover", add: "Adicionar", edit: "Editar",
    simulate: "Testar sem enviar", simulatePh: "Digito uma mensagem como se fosse um cliente…",
    simulationNote: "Simulação — nada foi enviado.",
    name: "Meu nome", email: "Meu e-mail", password: "Minha senha", brandName: "Nome da minha marca",
    createBrand: "Criar minha marca", logo: "Logo da minha marca", chooseLogo: "Escolher imagem",
    removeLogo: "Remover logo", logout: "Sair", forgot: "Esqueci minha senha",
    loginTitle: "Volto para minha mesa", registerTitle: "Começo minha mesa de triagem",
    emptyConv: "Nenhuma conversa nesta trilha ainda. Quando uma DM chegar pelo webhook oficial, ela aparece aqui.",
    disconnected: "desconectado", connected: "conectado",
    draft: "Rascunho esperando minha aprovação", approve: "Aprovar e enviar", discard: "Descartar",
    ruleSeal: "regra", intent: "intenção",
    errors: {
      "invalid-credentials": "E-mail ou senha não conferem.", "email-taken": "Este e-mail já tem conta.",
      "invalid-fields": "Confira os campos e tente de novo.", "smtp-not-configured": "O servidor não tem SMTP configurado; não consigo enviar o e-mail de recuperação.",
      "channel-not-configured": "Este canal está desconectado. Conecto o token oficial em Meus canais para enviar.",
      "provider-not-configured": "Nenhum provedor de pagamento está configurado no servidor.",
      "encryption-not-configured": "O servidor não tem APP_ENCRYPTION_KEY; não guardo token sem cifrar.",
      "plan-limit": "Meu plano atual não cobre mais isso. Vejo os planos em Minha assinatura.",
      "image-invalid": "Essa imagem não é PNG, JPEG, GIF ou WebP válido (máx. 2 MB).",
      "graph-error": "A API oficial recusou o envio. Confira o token do canal.",
      "rate-limited": "Muitas tentativas. Espero um pouco e tento de novo.",
      error: "Algo falhou. Tento de novo.",
    } as Record<string, string>,
  },
  en: {
    tagline: "I answer my DMs without losing control",
    heroSub: "I connect Instagram, Messenger and WhatsApp through official APIs, write my rules once and see every conversation on the triage desk — stamped with the rule that replied.",
    start: "Create my account", enter: "Open my desk", how: "How I work",
    trail1: "A DM arrives", trail2: "My rule decides", trail3: "I reply or call a person",
    featRules: "My rules, no black box", featRulesD: "Keyword, intent, menu, hours and away message. I test a rule against a message before it goes live.",
    featInbox: "Triage with a stamp", featInboxD: "Every conversation shows its channel, state and which rule replied. I pause automation per conversation.",
    featAi: "AI bound to my base", featAiD: "With OpenRouter, replies come only from my registered FAQ. No base, it calls a person — never invents a price.",
    featOfficial: "Official APIs only", featOfficialD: "Meta Graph and WhatsApp Cloud, signed webhooks. No scraping, nothing against the terms.",
    pricing: "Plans", perMonth: "/month", free: "Free",
    triage: "Triage", rules: "My rules", base: "My base", channels: "My channels",
    brand: "My brand", billing: "My subscription", metrics: "My numbers",
    allChannels: "All channels", waiting: "Waiting for a person", bot: "Automation", human: "With a person",
    search: "Search conversation or label", replyPh: "I write as a person in this conversation…",
    send: "Send through the channel", pause: "Pause automation", resume: "Resume automation",
    handoff: "Take over", giveBack: "Give back to automation", labels: "Labels (comma separated)",
    save: "Save", cancel: "Cancel", remove: "Remove", add: "Add", edit: "Edit",
    simulate: "Test without sending", simulatePh: "I type a message as if I were a customer…",
    simulationNote: "Simulation — nothing was sent.",
    name: "My name", email: "My email", password: "My password", brandName: "My brand name",
    createBrand: "Create my brand", logo: "My brand logo", chooseLogo: "Choose image",
    removeLogo: "Remove logo", logout: "Log out", forgot: "I forgot my password",
    loginTitle: "Back to my desk", registerTitle: "Start my triage desk",
    emptyConv: "No conversation on this trail yet. When a DM arrives through the official webhook, it shows up here.",
    disconnected: "disconnected", connected: "connected",
    draft: "Draft waiting for my approval", approve: "Approve and send", discard: "Discard",
    ruleSeal: "rule", intent: "intent",
    errors: {
      "invalid-credentials": "Email or password does not match.", "email-taken": "This email already has an account.",
      "invalid-fields": "Check the fields and try again.", "smtp-not-configured": "The server has no SMTP configured; I cannot send the recovery email.",
      "channel-not-configured": "This channel is disconnected. I connect the official token in My channels to send.",
      "provider-not-configured": "No payment provider is configured on the server.",
      "encryption-not-configured": "The server has no APP_ENCRYPTION_KEY; I do not store tokens unencrypted.",
      "plan-limit": "My current plan does not cover more of this. I check plans in My subscription.",
      "image-invalid": "That image is not a valid PNG, JPEG, GIF or WebP (max 2 MB).",
      "graph-error": "The official API refused the send. Check the channel token.",
      "rate-limited": "Too many attempts. I wait a bit and try again.",
      error: "Something failed. I try again.",
    } as Record<string, string>,
  },
  es: {
    tagline: "Respondo mis DMs sin perder el control",
    heroSub: "Conecto Instagram, Messenger y WhatsApp por las APIs oficiales, escribo mis reglas una vez y veo cada conversación en la mesa de triaje — con el sello de la regla que respondió.",
    start: "Crear mi cuenta", enter: "Entrar a mi mesa", how: "Cómo trabajo",
    trail1: "Llega el DM", trail2: "Mi regla decide", trail3: "Respondo o llamo a una persona",
    featRules: "Mis reglas, sin caja negra", featRulesD: "Palabra clave, intención, menú, horario y ausencia. Pruebo la regla contra un mensaje antes de activarla.",
    featInbox: "Triaje con sello", featInboxD: "Cada conversación muestra canal, estado y qué regla respondió. Pauso la automatización conversación a conversación.",
    featAi: "IA atada a mi base", featAiD: "Con OpenRouter, la respuesta sale solo de mi FAQ registrado. Sin base, llama a una persona — nunca inventa un precio.",
    featOfficial: "Solo APIs oficiales", featOfficialD: "Meta Graph y WhatsApp Cloud, webhook firmado. Nada de scraping, nada contra los términos.",
    pricing: "Planes", perMonth: "/mes", free: "Gratis",
    triage: "Triaje", rules: "Mis reglas", base: "Mi base", channels: "Mis canales",
    brand: "Mi marca", billing: "Mi suscripción", metrics: "Mis números",
    allChannels: "Todos los canales", waiting: "Esperando persona", bot: "Automatización", human: "Con persona",
    search: "Buscar conversación o etiqueta", replyPh: "Escribo como persona en esta conversación…",
    send: "Enviar por el canal", pause: "Pausar automatización", resume: "Reanudar automatización",
    handoff: "Asumir conversación", giveBack: "Devolver a la automatización", labels: "Etiquetas (separadas por coma)",
    save: "Guardar", cancel: "Cancelar", remove: "Quitar", add: "Agregar", edit: "Editar",
    simulate: "Probar sin enviar", simulatePh: "Escribo un mensaje como si fuera un cliente…",
    simulationNote: "Simulación — no se envió nada.",
    name: "Mi nombre", email: "Mi correo", password: "Mi contraseña", brandName: "Nombre de mi marca",
    createBrand: "Crear mi marca", logo: "Logo de mi marca", chooseLogo: "Elegir imagen",
    removeLogo: "Quitar logo", logout: "Salir", forgot: "Olvidé mi contraseña",
    loginTitle: "Vuelvo a mi mesa", registerTitle: "Empiezo mi mesa de triaje",
    emptyConv: "Ninguna conversación en esta vía todavía. Cuando llegue un DM por el webhook oficial, aparece aquí.",
    disconnected: "desconectado", connected: "conectado",
    draft: "Borrador esperando mi aprobación", approve: "Aprobar y enviar", discard: "Descartar",
    ruleSeal: "regla", intent: "intención",
    errors: {
      "invalid-credentials": "El correo o la contraseña no coinciden.", "email-taken": "Este correo ya tiene cuenta.",
      "invalid-fields": "Revisa los campos e inténtalo de nuevo.", "smtp-not-configured": "El servidor no tiene SMTP configurado; no puedo enviar el correo de recuperación.",
      "channel-not-configured": "Este canal está desconectado. Conecto el token oficial en Mis canales para enviar.",
      "provider-not-configured": "Ningún proveedor de pago está configurado en el servidor.",
      "encryption-not-configured": "El servidor no tiene APP_ENCRYPTION_KEY; no guardo tokens sin cifrar.",
      "plan-limit": "Mi plan actual no cubre más de esto. Reviso los planes en Mi suscripción.",
      "image-invalid": "Esa imagen no es PNG, JPEG, GIF o WebP válido (máx. 2 MB).",
      "graph-error": "La API oficial rechazó el envío. Revisa el token del canal.",
      "rate-limited": "Demasiados intentos. Espero un poco y lo intento de nuevo.",
      error: "Algo falló. Lo intento de nuevo.",
    } as Record<string, string>,
  },
};
export type Dict = typeof dict["pt-BR"];
export const t = (locale: Locale): Dict => dict[locale];
export function money(cents: number, locale: Locale): string {
  const tag = locale === "pt-BR" ? "pt-BR" : locale === "es" ? "es-ES" : "en-US";
  return new Intl.NumberFormat(tag, { style: "currency", currency: "BRL" }).format(cents / 100);
}
export const channelLabel = (kind: string): string =>
  kind === "instagram" ? "Instagram" : kind === "messenger" ? "Messenger" : kind === "whatsapp" ? "WhatsApp" : kind;
