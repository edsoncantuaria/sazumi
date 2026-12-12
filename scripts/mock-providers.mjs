// Local doubles for Meta Graph, OpenRouter, Stripe and Mercado Pago.
// Used only by tests and screenshots; production talks to the real APIs by env.
import { createServer } from "node:http";

export function startMockProviders(port) {
  const captured = [];
  let mpPayment = { status: "approved", external_reference: "", transaction_amount: 0 };
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      let body = {};
      try { body = JSON.parse(raw); } catch { body = { raw }; }
      const url = req.url ?? "";
      const send = (status, data) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(data));
      };
      if (url === "/__captured") return send(200, { captured });
      if (url === "/__reset") { captured.length = 0; return send(200, { ok: true }); }
      if (url === "/__mp-payment") { mpPayment = { ...mpPayment, ...body }; return send(200, { ok: true }); }
      captured.push({ method: req.method, url, body });
      if (url.startsWith("/graph/")) {
        return send(200, { recipient_id: body.recipient?.id ?? body.to ?? "", message_id: "mid.mock" });
      }
      if (url === "/openrouter/chat/completions") {
        const system = body.messages?.[0]?.content ?? "";
        const question = body.messages?.[1]?.content ?? "";
        const known = system.includes("sábado") && question.toLowerCase().includes("sábado");
        return send(200, {
          choices: [{ message: { content: known
            ? "Abrimos sábado das 9h às 13h, como está na minha base."
            : "Não tenho essa informação confirmada; vou chamar uma pessoa da equipe." } }],
        });
      }
      if (url === "/stripe/v1/checkout/sessions") {
        return send(200, { id: "cs_test_rivta", url: `http://127.0.0.1:${port}/checkout/stripe` });
      }
      if (url === "/mp/checkout/preferences") {
        return send(200, { id: "pref_rivta", init_point: `http://127.0.0.1:${port}/checkout/mp` });
      }
      if (url.startsWith("/mp/v1/payments/")) return send(200, mpPayment);
      if (url.startsWith("/checkout/")) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end("<title>Checkout</title><p>checkout</p>");
      }
      return send(404, { error: "not-found" });
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
