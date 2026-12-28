// Created by the Lovable Auth integration. Edit to tune SDK options; it is
// only re-created when deleted.
import { createAuthServer, type AuthServer } from "@lovable.dev/lovable-auth-js/server";

import { AUTH_SETUP } from "@/integrations/auth/setup";

let instance: AuthServer | null = null;

export function getAuth(): AuthServer {
  if (!instance) {
    instance = createAuthServer({
      setup: AUTH_SETUP,
      trustRequestOrigin: true,
      errorURL: "/entrar",
      hooks: {
        session: {
          create: {
            // Cria o perfil da cliente no primeiro acesso (idempotente).
            before: async ({ user }) => {
              try {
                const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                const { error } = await supabaseAdmin.from("profiles").upsert(
                  { user_id: user.id, nome: user.name ?? "", email: user.email ?? null },
                  { onConflict: "user_id", ignoreDuplicates: true },
                );
                if (error) console.error("Não foi possível criar o perfil", error);
              } catch (error) {
                console.error("Não foi possível criar o perfil", error);
              }
            },
          },
        },
      },
    });
  }
  return instance;
}
