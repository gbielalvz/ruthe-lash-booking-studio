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
            // Cria o perfil no primeiro acesso e aplica convites de administradora (idempotente).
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
              // Convites: o e-mail convidado recebe o papel uma única vez (convite usado não concede de novo).
              try {
                const email = user.email?.trim().toLowerCase();
                if (!email) return;
                const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                const { data: convite, error } = await supabaseAdmin
                  .from("convites_admin")
                  .select("id, role")
                  .eq("email", email)
                  .is("usado_em", null)
                  .maybeSingle();
                if (error) throw new Error(error.message);
                if (!convite) return;
                const { error: erroPapel } = await supabaseAdmin
                  .from("user_roles")
                  .upsert({ user_id: user.id, role: convite.role }, { onConflict: "user_id,role", ignoreDuplicates: true });
                if (erroPapel) throw new Error(erroPapel.message);
                const { error: erroUso } = await supabaseAdmin
                  .from("convites_admin")
                  .update({ usado_em: new Date().toISOString(), usado_por: user.id })
                  .eq("id", convite.id);
                if (erroUso) throw new Error(erroUso.message);
              } catch (error) {
                console.error("Não foi possível aplicar o convite de administradora", error);
              }
            },
          },
        },
      },
    });
  }
  return instance;
}
