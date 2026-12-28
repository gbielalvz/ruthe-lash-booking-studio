import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { type DadosPix, podeVerPix } from "./pix";

/**
 * Chave Pix para pagar o sinal. Exige sessão e só responde para a dona de um agendamento pendente
 * dentro do prazo (ou para a administradora). Nos demais casos devolve null, sem dizer o motivo.
 */
export const getDadosPixAgendamento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ agendamentoId: z.uuid() }))
  .handler(async ({ data, context }): Promise<DadosPix | null> => {
    const { supabase, userId } = context;
    // Lê com a sessão da cliente, então a RLS também se aplica.
    const [agendamento, papel] = await Promise.all([
      supabase
        .from("agendamentos")
        .select("cliente_id, status, expira_em")
        .eq("id", data.agendamentoId)
        .maybeSingle(),
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle(),
    ]);
    if (agendamento.error) {
      console.error("Falha ao validar o agendamento para o Pix", agendamento.error);
      throw new Error("Não foi possível carregar os dados do Pix.");
    }
    if (!podeVerPix({ agendamento: agendamento.data, userId, admin: !!papel.data })) return null;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const config = await supabaseAdmin
      .from("configuracoes")
      .select("chave_pix, tipo_chave_pix, favorecido")
      .maybeSingle();
    if (config.error) {
      console.error("Falha ao carregar os dados do Pix", config.error);
      throw new Error("Não foi possível carregar os dados do Pix.");
    }
    return config.data;
  });
