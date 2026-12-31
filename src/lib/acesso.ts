import { queryOptions } from "@tanstack/react-query";

export const SENHA_MINIMA = 8;

/** Só volta para páginas do próprio site: um link adulterado não leva a pessoa para fora. */
export function caminhoSeguro(valor: unknown): string | undefined {
  if (typeof valor !== "string" || valor.length > 500) return undefined;
  if (!/^\/(?![/\\])/.test(valor) || /[\\\s]/.test(valor)) return undefined;
  return valor;
}

/** O botão do Google só aparece quando ele está ligado no Supabase. */
export const googleLigadoQuery = queryOptions({
  queryKey: ["login-google"],
  staleTime: Infinity,
  retry: 1,
  queryFn: async (): Promise<boolean> => {
    const resposta = await fetch(`${import.meta.env["VITE_SUPABASE_URL"]}/auth/v1/settings`, {
      headers: { apikey: import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string },
    });
    if (!resposta.ok) throw new Error(`settings ${resposta.status}`);
    const dados = (await resposta.json()) as { external?: { google?: boolean } };
    return dados.external?.google === true;
  },
});
