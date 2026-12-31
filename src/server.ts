import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntry: ServerEntry | undefined;

// Cache the loaded module, not the pending import: on Workers a promise shared across
// requests never settles if the request that created it is cancelled.
async function getServerEntry(): Promise<ServerEntry> {
  if (serverEntry) return serverEntry;
  const m = await import("@tanstack/react-start/server-entry");
  serverEntry = (m.default ?? m) as ServerEntry;
  return serverEntry;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/** A cópia de teste não disputa com o site oficial nos resultados de busca. */
function foraDoGoogle(response: Response): Response {
  if (process.env["COPIA_DE_TESTE"] !== "sim") return response;
  const copia = new Response(response.body, response);
  copia.headers.set("X-Robots-Tag", "noindex, nofollow");
  return copia;
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return foraDoGoogle(await normalizeCatastrophicSsrResponse(response));
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },

  /** Avisos programados. Os horários ficam em `triggers`, no cloudflare.config.ts. */
  async scheduled() {
    const { enderecoFixo } = await import("./lib/origem.server");
    const { rodarNotificacoesProgramadas } = await import("./lib/notificacoes-cron.server");
    const origem = enderecoFixo();
    if (!origem) throw new Error("Falta SITE_URL no cloudflare.config.ts.");
    const resultado = await rodarNotificacoesProgramadas(origem);
    // Só contagens por tipo, sem dados pessoais.
    console.log("Avisos programados", JSON.stringify(resultado));
    if (!resultado.ok) throw new Error("A rotina de avisos terminou com falhas.");
  },
};
