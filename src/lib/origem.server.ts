import { getRequest } from "@tanstack/react-start/server";

/**
 * Endereço público do site, para links que saem dele (Telegram, prévia do link). A rotina agendada
 * chama o site por outro endereço, então vale primeiro o que a Lovable informa.
 */
export function origemDoSite(request: Request = getRequest()): string {
  const publico = process.env["LOVABLE_SITE_URL"];
  if (publico) return publico.replace(/\/+$/, "");
  const url = new URL(request.url);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return local ? url.origin : `https://${url.host}`;
}
