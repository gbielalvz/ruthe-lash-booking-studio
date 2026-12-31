import { createClient } from "@supabase/supabase-js";
import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import type { Database } from "./types";

/** Confere a assinatura e a validade da sessão. O `supabase` do contexto age como a própria pessoa. */
export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const token = /^Bearer (\S+)$/.exec(getRequest().headers.get("authorization") ?? "")?.[1];
    if (!token) throw new Error("Entre na sua conta para continuar.");

    const supabase = createClient<Database>(
      import.meta.env["VITE_SUPABASE_URL"] as string,
      import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string,
      {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      },
    );
    const { data, error } = await supabase.auth.getClaims(token);
    const claims = data?.claims;
    if (error || !claims?.sub || claims.role !== "authenticated") {
      throw new Error("Sua sessão terminou. Entre de novo para continuar.");
    }
    return next({ context: { supabase, userId: claims.sub } });
  },
);
