import { createClient } from "@supabase/supabase-js";

import type { Database } from "./types";

/** Cliente do navegador. Guarda a sessão no aparelho e a renova sozinho; as regras do banco valem. */
function criar() {
  return createClient<Database>(
    import.meta.env["VITE_SUPABASE_URL"] as string,
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string,
  );
}

let cliente: ReturnType<typeof criar> | undefined;

// Criado só no primeiro uso, para a renderização no servidor não abrir uma sessão.
export const supabase = new Proxy({} as ReturnType<typeof criar>, {
  get(_, prop) {
    cliente ??= criar();
    return Reflect.get(cliente, prop, cliente);
  },
});
