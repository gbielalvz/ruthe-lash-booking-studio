import { createMiddleware } from "@tanstack/react-start";

import { supabase } from "./client";

/** Envia a sessão junto com cada chamada ao servidor. Registrado em `src/start.ts`. */
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
  },
);
