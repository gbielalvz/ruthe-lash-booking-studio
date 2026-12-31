import type { User } from "@supabase/supabase-js";
import { createContext, useContext } from "react";

export interface Sessao {
  user: { id: string; name: string; email: string; image: string | null };
}

export interface EstadoSessao {
  data: Sessao | null;
  /** Ainda não se sabe se há alguém conectada (inclui a página que vem pronta do servidor). */
  isPending: boolean;
}

export const SessaoContext = createContext<EstadoSessao>({ data: null, isPending: true });

export const useSessao = () => useContext(SessaoContext);

/** Nome e foto vêm do cadastro ou do Google e servem só para exibir, nunca para dar permissão. */
export function lerSessao(user: User): Sessao {
  const texto = (chave: string) => {
    const valor: unknown = user.user_metadata[chave];
    return typeof valor === "string" ? valor : "";
  };
  return {
    user: {
      id: user.id,
      name: texto("full_name") || texto("name"),
      email: user.email ?? "",
      image: texto("avatar_url") || null,
    },
  };
}
