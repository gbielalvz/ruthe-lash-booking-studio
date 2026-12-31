import { getRequest } from "@tanstack/react-start/server";

/** Endereço público do site, para links que saem dele (Telegram, prévia do link). */
export function origemDoSite(request: Request = getRequest()): string {
  const url = new URL(request.url);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return enderecoFixo() ?? (local ? url.origin : `https://${url.host}`);
}

/** O endereço definido em `SITE_URL`, no cloudflare.config.ts. A rotina agendada só tem este. */
export function enderecoFixo(): string | undefined {
  return process.env["SITE_URL"]?.replace(/\/+$/, "") || undefined;
}
