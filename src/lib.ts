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
    tagline: "DMs respondidas sem perder o controle",
    heroSub: "Instagram, Messenger e WhatsApp pelas APIs oficiais, regras escritas uma vez e cada conversa na mesa de triagem — com o selo da regra que respondeu.",
    start: "Criar conta", enter: "Entrar", how: "Como funciona",
    trail1: "Chega a DM", trail2: "A regra decide", trail3: "Resposta ou pessoa",
    eyebrow: "Instagram · Messenger · WhatsApp — APIs oficiais",
    deskDemo: "Exemplo", replay: "Reexecutar o percurso",
    t1msg: "Oi! Quanto custa a entrega?", t1seal: "Preço · Regra", t1reply: "A entrega sai por R$ 12 e chega hoje até às 18h.",
    t2msg: "Quero falar com atendente", t2seal: "Humano · Transferência", t2reply: "Uma pessoa da equipe vai continuar o atendimento.",
    t3msg: "Vocês abrem sábado?", t3seal: "Horário · Base", t3reply: "Abrimos sábado das 9h às 13h.",
    rule1: "entrega · preço, frete", rule2: "atendente · pessoa, humano", rule3: "horário · abre, sábado",
    ruletestHint: "Toque numa mensagem de exemplo: a regra que responde leva o carimbo.",
    t4msg: "Qual a política de troca?",
    planBrands: "marca(s)", planChannels: "canal(is)",
    featRules: "Regras próprias, não caixa-preta", featRulesD: "Palavra-chave, intenção, menu, horário e ausência. Teste da regra contra uma mensagem antes de ela valer.",
    featInbox: "Triagem com selo", featInboxD: "Cada conversa mostra canal, estado e qual regra respondeu. Automação pausável conversa a conversa.",
    featAi: "IA presa à base", featAiD: "Com OpenRouter, a resposta sai só do FAQ cadastrado. Sem base, ela chama uma pessoa — nunca inventa preço.",
    featOfficial: "Só API oficial", featOfficialD: "Meta Graph e WhatsApp Cloud, webhook assinado. Nada de scraping, nada contra os termos.",
    pricing: "Planos", perMonth: "/mês", free: "Grátis",
    triage: "Triagem", rules: "Regras", base: "Base", channels: "Canais",
    brand: "Marca", billing: "Assinatura", metrics: "Números",
    allChannels: "Todos os canais", allStates: "Todos os estados", waiting: "Esperando pessoa", bot: "Automação", human: "Com pessoa",
    channelFilter: "Canal", stateFilter: "Estado",
    triageInfo: "Pausar vale só para esta conversa.", close: "Fechar", waitNow: "agora",
    search: "Buscar conversa ou etiqueta", replyPh: "Responder como pessoa nesta conversa…",
    send: "Enviar resposta", pause: "Pausar automação", resume: "Retomar automação",
    handoff: "Assumir conversa", giveBack: "Devolver à automação",
    labels: "Etiquetas (separadas por vírgula)", labelsBtn: "Etiquetas", moreActions: "Mais ações",
    save: "Salvar", cancel: "Cancelar", remove: "Remover", add: "Adicionar", edit: "Editar",
    createRule: "Criar regra", addFaq: "Adicionar pergunta", connectChannel: "Conectar canal",
    clearFilters: "Limpar filtros", openChannels: "Abrir Canais", viewPlans: "Ver Assinatura",
    simulate: "Testar sem enviar", simulatePh: "Mensagem de teste, como cliente…",
    simulationNote: "Simulação — nada foi enviado.",
    name: "Nome", email: "E-mail", password: "Senha", brandName: "Nome da marca",
    createBrand: "Criar marca", logo: "Logo da marca", chooseLogo: "Escolher imagem",
    removeLogo: "Remover logo", logout: "Sair", forgot: "Recuperar senha",
    loginTitle: "Entrar", registerTitle: "Criar conta e mesa de triagem",
    emptyConv: "Nenhuma conversa nesta fila ainda. Conecte um canal oficial para receber DMs aqui.",
    emptyConvFiltered: "Nenhuma conversa corresponde aos filtros ativos.",
    selectConv: "Selecione uma conversa na fila para ver o histórico e o selo da regra.",
    disconnected: "desconectado", connected: "conectado",
    draft: "Rascunho aguardando aprovação", approve: "Aprovar e enviar", discard: "Descartar",
    ruleSeal: "regra", intent: "intenção", pausedSeal: "pausada",
    errors: {
      "invalid-credentials": "E-mail ou senha não conferem.", "email-taken": "Este e-mail já tem conta.",
      "invalid-fields": "Confira os campos e tente de novo.", "smtp-not-configured": "O servidor não tem SMTP configurado; não é possível enviar o e-mail de recuperação.",
      "channel-not-configured": "Este canal está desconectado. Conecte o token oficial em Canais para enviar.",
      "provider-not-configured": "Nenhum provedor de pagamento está configurado no servidor.",
      "encryption-not-configured": "O servidor não tem APP_ENCRYPTION_KEY; token não é guardado sem cifrar.",
      "plan-limit": "O plano atual não cobre mais isso. Ver os planos em Assinatura.",
      "image-invalid": "Essa imagem não é PNG, JPEG, GIF ou WebP válido (máx. 2 MB).",
      "graph-error": "A API oficial recusou o envio. Confira o token do canal.",
      "rate-limited": "Muitas tentativas. Aguardar um pouco e tentar de novo.",
      error: "Algo falhou. Tentar de novo.",
    } as Record<string, string>,
  },
  en: {
    tagline: "DMs answered without losing control",
    heroSub: "Instagram, Messenger and WhatsApp through official APIs, rules written once and every conversation on the triage desk — stamped with the rule that replied.",
    start: "Create account", enter: "Sign in", how: "How it works",
    trail1: "A DM arrives", trail2: "The rule decides", trail3: "Reply or a person",
    eyebrow: "Instagram · Messenger · WhatsApp — official APIs",
    deskDemo: "Example", replay: "Replay the run",
    t1msg: "Hi! How much is delivery?", t1seal: "Price · Rule", t1reply: "Delivery is R$ 12 and arrives today by 6 p.m.",
    t2msg: "I want to talk to a person", t2seal: "Human · Handoff", t2reply: "A person from the team will continue this conversation.",
    t3msg: "Are you open on Saturday?", t3seal: "Hours · Base", t3reply: "We open Saturday from 9 a.m. to 1 p.m.",
    rule1: "delivery · price, shipping", rule2: "agent · person, human", rule3: "hours · open, saturday",
    ruletestHint: "Tap a sample message: the rule that answers gets the stamp.",
    t4msg: "What is the return policy?",
    planBrands: "brand(s)", planChannels: "channel(s)",
    featRules: "Custom rules, no black box", featRulesD: "Keyword, intent, menu, hours and away message. Test a rule against a message before it goes live.",
    featInbox: "Triage with a stamp", featInboxD: "Every conversation shows its channel, state and which rule replied. Automation can be paused per conversation.",
    featAi: "AI bound to the base", featAiD: "With OpenRouter, replies come only from the registered FAQ. No base, it calls a person — never invents a price.",
    featOfficial: "Official APIs only", featOfficialD: "Meta Graph and WhatsApp Cloud, signed webhooks. No scraping, nothing against the terms.",
    pricing: "Plans", perMonth: "/month", free: "Free",
    triage: "Triage", rules: "Rules", base: "Base", channels: "Channels",
    brand: "Brand", billing: "Subscription", metrics: "Numbers",
    allChannels: "All channels", allStates: "All states", waiting: "Waiting for a person", bot: "Automation", human: "With a person",
    channelFilter: "Channel", stateFilter: "State",
    triageInfo: "Pausing applies to this conversation only.", close: "Close", waitNow: "now",
    search: "Search conversation or label", replyPh: "Reply as a person in this conversation…",
    send: "Send reply", pause: "Pause automation", resume: "Resume automation",
    handoff: "Take over", giveBack: "Give back to automation",
    labels: "Labels (comma separated)", labelsBtn: "Labels", moreActions: "More actions",
    save: "Save", cancel: "Cancel", remove: "Remove", add: "Add", edit: "Edit",
    createRule: "Create rule", addFaq: "Add question", connectChannel: "Connect channel",
    clearFilters: "Clear filters", openChannels: "Open Channels", viewPlans: "View Subscription",
    simulate: "Test without sending", simulatePh: "Test message, as a customer…",
    simulationNote: "Simulation — nothing was sent.",
    name: "Name", email: "Email", password: "Password", brandName: "Brand name",
    createBrand: "Create brand", logo: "Brand logo", chooseLogo: "Choose image",
    removeLogo: "Remove logo", logout: "Log out", forgot: "Recover password",
    loginTitle: "Sign in", registerTitle: "Create account and triage desk",
    emptyConv: "No conversations in this queue yet. Connect an official channel to receive DMs here.",
    emptyConvFiltered: "No conversations match the active filters.",
    selectConv: "Select a conversation in the queue to view its history and rule stamp.",
    disconnected: "disconnected", connected: "connected",
    draft: "Draft awaiting approval", approve: "Approve and send", discard: "Discard",
    ruleSeal: "rule", intent: "intent", pausedSeal: "paused",
    errors: {
      "invalid-credentials": "Email or password does not match.", "email-taken": "This email already has an account.",
      "invalid-fields": "Check the fields and try again.", "smtp-not-configured": "The server has no SMTP configured; the recovery email cannot be sent.",
      "channel-not-configured": "This channel is disconnected. Connect the official token in Channels to send.",
      "provider-not-configured": "No payment provider is configured on the server.",
      "encryption-not-configured": "The server has no APP_ENCRYPTION_KEY; tokens are not stored unencrypted.",
      "plan-limit": "The current plan does not cover more of this. See plans in Subscription.",
      "image-invalid": "That image is not a valid PNG, JPEG, GIF or WebP (max 2 MB).",
      "graph-error": "The official API refused the send. Check the channel token.",
      "rate-limited": "Too many attempts. Wait a bit and try again.",
      error: "Something failed. Try again.",
    } as Record<string, string>,
  },
  es: {
    tagline: "DMs respondidas sin perder el control",
    heroSub: "Instagram, Messenger y WhatsApp por las APIs oficiales, reglas escritas una vez y cada conversación en la mesa de triaje — con el sello de la regla que respondió.",
    start: "Crear cuenta", enter: "Entrar", how: "Cómo funciona",
    trail1: "Llega el DM", trail2: "La regla decide", trail3: "Respuesta o una persona",
    eyebrow: "Instagram · Messenger · WhatsApp — APIs oficiales",
    deskDemo: "Ejemplo", replay: "Repetir el recorrido",
    t1msg: "¡Hola! ¿Cuánto cuesta la entrega?", t1seal: "Precio · Regla", t1reply: "La entrega sale por R$ 12 y llega hoy hasta las 18h.",
    t2msg: "Quiero hablar con una persona", t2seal: "Humano · Traslado", t2reply: "Una persona del equipo continuará la atención.",
    t3msg: "¿Abren el sábado?", t3seal: "Horario · Base", t3reply: "Abrimos el sábado de 9h a 13h.",
    rule1: "entrega · precio, envío", rule2: "operador · persona, humano", rule3: "horario · abre, sábado",
    ruletestHint: "Toca un mensaje de ejemplo: la regla que responde recibe el sello.",
    t4msg: "¿Cuál es la política de cambio?",
    planBrands: "marca(s)", planChannels: "canal(es)",
    featRules: "Reglas propias, sin caja negra", featRulesD: "Palabra clave, intención, menú, horario y ausencia. Prueba de la regla contra un mensaje antes de activarla.",
    featInbox: "Triaje con sello", featInboxD: "Cada conversación muestra canal, estado y qué regla respondió. Automatización pausable conversación a conversación.",
    featAi: "IA atada a la base", featAiD: "Con OpenRouter, la respuesta sale solo del FAQ registrado. Sin base, llama a una persona — nunca inventa un precio.",
    featOfficial: "Solo APIs oficiales", featOfficialD: "Meta Graph y WhatsApp Cloud, webhook firmado. Nada de scraping, nada contra los términos.",
    pricing: "Planes", perMonth: "/mes", free: "Gratis",
    triage: "Triaje", rules: "Reglas", base: "Base", channels: "Canales",
    brand: "Marca", billing: "Suscripción", metrics: "Números",
    allChannels: "Todos los canales", allStates: "Todos los estados", waiting: "Esperando persona", bot: "Automatización", human: "Con persona",
    channelFilter: "Canal", stateFilter: "Estado",
    triageInfo: "Pausar vale solo para esta conversación.", close: "Cerrar", waitNow: "ahora",
    search: "Buscar conversación o etiqueta", replyPh: "Responder como persona en esta conversación…",
    send: "Enviar respuesta", pause: "Pausar automatización", resume: "Reanudar automatización",
    handoff: "Asumir conversación", giveBack: "Devolver a la automatización",
    labels: "Etiquetas (separadas por coma)", labelsBtn: "Etiquetas", moreActions: "Más acciones",
    save: "Guardar", cancel: "Cancelar", remove: "Quitar", add: "Agregar", edit: "Editar",
    createRule: "Crear regla", addFaq: "Agregar pregunta", connectChannel: "Conectar canal",
    clearFilters: "Limpiar filtros", openChannels: "Abrir Canales", viewPlans: "Ver Suscripción",
    simulate: "Probar sin enviar", simulatePh: "Mensaje de prueba, como cliente…",
    simulationNote: "Simulación — no se envió nada.",
    name: "Nombre", email: "Correo", password: "Contraseña", brandName: "Nombre de la marca",
    createBrand: "Crear marca", logo: "Logo de la marca", chooseLogo: "Elegir imagen",
    removeLogo: "Quitar logo", logout: "Salir", forgot: "Recuperar contraseña",
    loginTitle: "Entrar", registerTitle: "Crear cuenta y mesa de triaje",
    emptyConv: "Ninguna conversación en esta cola todavía. Conecta un canal oficial para recibir DMs aquí.",
    emptyConvFiltered: "Ninguna conversación coincide con los filtros activos.",
    selectConv: "Selecciona una conversación en la cola para ver el historial y el sello de la regla.",
    disconnected: "desconectado", connected: "conectado",
    draft: "Borrador en espera de aprobación", approve: "Aprobar y enviar", discard: "Descartar",
    ruleSeal: "regla", intent: "intención", pausedSeal: "pausada",
    errors: {
      "invalid-credentials": "El correo o la contraseña no coinciden.", "email-taken": "Este correo ya tiene cuenta.",
      "invalid-fields": "Revisa los campos e inténtalo de nuevo.", "smtp-not-configured": "El servidor no tiene SMTP configurado; no es posible enviar el correo de recuperación.",
      "channel-not-configured": "Este canal está desconectado. Conecta el token oficial en Canales para enviar.",
      "provider-not-configured": "Ningún proveedor de pago está configurado en el servidor.",
      "encryption-not-configured": "El servidor no tiene APP_ENCRYPTION_KEY; los tokens no se guardan sin cifrar.",
      "plan-limit": "El plan actual no cubre más de esto. Ver los planes en Suscripción.",
      "image-invalid": "Esa imagen no es PNG, JPEG, GIF o WebP válido (máx. 2 MB).",
      "graph-error": "La API oficial rechazó el envío. Revisa el token del canal.",
      "rate-limited": "Demasiados intentos. Esperar un poco e intentarlo de nuevo.",
      error: "Algo falló. Intentarlo de nuevo.",
    } as Record<string, string>,
  },
};
export type Dict = typeof dict["pt-BR"];
export const t = (locale: Locale): Dict => dict[locale];
export function money(cents: number, locale: Locale): string {
  const tag = locale === "pt-BR" ? "pt-BR" : locale === "es" ? "es-ES" : "en-US";
  return new Intl.NumberFormat(tag, { style: "currency", currency: "BRL" }).format(cents / 100);
}
export interface ToastAction { label: string; onClick: () => void }
export type ShowToast = (msg: string, bad?: boolean, action?: ToastAction) => void;
export const channelLabel = (kind: string): string =>
  kind === "instagram" ? "Instagram" : kind === "messenger" ? "Messenger" : kind === "whatsapp" ? "WhatsApp" : kind;
export function formatWait(iso: string, locale: Locale): string {
  const ms = Math.max(0, Date.now() - Date.parse(iso));
  if (!Number.isFinite(ms)) return "";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return t(locale).waitNow;
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} d`;
}
