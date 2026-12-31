// `supabaseAdmin` usa a chave secreta e ignora as regras do banco. Só no servidor, e carregado
// dentro dos handlers: const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
import { createClient } from "@supabase/supabase-js";

import type { Database } from "./types";

const semSessao = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/** Age como quem visita o site sem entrar. */
export function criarClientePublico() {
  return createClient<Database>(
    import.meta.env["VITE_SUPABASE_URL"] as string,
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string,
    { auth: semSessao },
  );
}

/** Um valor copiado com a chave escondida (••••) só falharia no envio, sem dizer o motivo. */
export function conferirChave(valor: string | undefined): string {
  const chave = valor?.trim();
  if (!chave) throw new Error("Falta o segredo SUPABASE_SECRET_KEY no servidor.");
  if (!/^sb_secret_[\w-]+$/.test(chave)) {
    throw new Error("O segredo SUPABASE_SECRET_KEY não é uma chave secreta completa do Supabase.");
  }
  return chave;
}

function criar() {
  const chave = conferirChave(process.env["SUPABASE_SECRET_KEY"]);
  return createClient<Database>(import.meta.env["VITE_SUPABASE_URL"] as string, chave, {
    auth: semSessao,
  });
}

let cliente: ReturnType<typeof criar> | undefined;

export const supabaseAdmin = new Proxy({} as ReturnType<typeof criar>, {
  get(_, prop) {
    cliente ??= criar();
    return Reflect.get(cliente, prop, cliente);
  },
});
