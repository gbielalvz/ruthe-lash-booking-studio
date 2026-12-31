import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

const entrada = z.object({ agendamentoId: z.uuid() });

type Contexto = { supabase: SupabaseClient<Database>; userId: string };

async function ehAdmin({ supabase, userId }: Contexto): Promise<boolean> {
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return !!data;
}

async function exigirAdmin(contexto: Contexto): Promise<void> {
  if (!(await ehAdmin(contexto))) throw new Error("Acesso restrito à administradora.");
}

const origem = async () => (await import("./origem.server")).origemDoSite();

/** Um aviso que falha só vai para o log: o agendamento já está salvo e não pode ser afetado. */
async function semDerrubar(fn: () => Promise<unknown>): Promise<{ ok: boolean }> {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    console.error("Falha ao enviar notificação", e);
    return { ok: false };
  }
}

/** Depois de `criar_agendamento`. Só a dona do agendamento dispara. */
export const notificarNovoAgendamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(entrada)
  .handler(({ data, context }) =>
    semDerrubar(async () => {
      const s = await import("./notificacoes.server");
      const a = await s.buscarAgendamento(data.agendamentoId);
      if (!a || a.cliente_id !== context.userId) return;
      await s.processarNovoAgendamento(a, await origem());
    }),
  );

/** Depois de a administradora confirmar o sinal. */
export const notificarSinalConfirmado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(entrada)
  .handler(({ data, context }) =>
    semDerrubar(async () => {
      await exigirAdmin(context);
      const s = await import("./notificacoes.server");
      const a = await s.buscarAgendamento(data.agendamentoId);
      if (a) await s.processarSinalConfirmado(a);
    }),
  );

/** Depois de um cancelamento, pela cliente ou pelo estúdio. */
export const notificarCancelamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(entrada)
  .handler(({ data, context }) =>
    semDerrubar(async () => {
      const s = await import("./notificacoes.server");
      const a = await s.buscarAgendamento(data.agendamentoId);
      if (!a || (a.cliente_id !== context.userId && !(await ehAdmin(context)))) return;
      await s.processarCancelamento(a, await origem());
    }),
  );

export interface AlertasEstudio {
  telegramAtivo: boolean;
  resumoAtivo: boolean;
  /** Os dois segredos do Telegram estão preenchidos. */
  configurado: boolean;
  /** A migração das notificações já rodou. */
  disponivel: boolean;
}

export const getAlertasEstudio = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AlertasEstudio> => {
    await exigirAdmin(context);
    const s = await import("./notificacoes.server");
    const { comNotificacoes } = await import("./notificacoes-db");
    const [estudio, tabela] = await Promise.all([
      s.carregarEstudio(),
      comNotificacoes(context.supabase).from("preferencias_notificacao").select("user_id").limit(1),
    ]);
    return {
      telegramAtivo: estudio.telegramAtivo,
      resumoAtivo: estudio.resumoAtivo,
      configurado: s.telegramConfigurado(),
      disponivel: !tabela.error,
    };
  });

/** Grava para todas as administradoras, porque o chat do Telegram é um só. */
export const salvarAlertasEstudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ telegramAtivo: z.boolean(), resumoAtivo: z.boolean() }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const { salvarPreferenciasAdmins } = await import("./notificacoes.server");
    await salvarPreferenciasAdmins(data);
    return { ok: true };
  });

export const testarTelegramAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const s = await import("./notificacoes.server");
    return s.enviarTelegramAdmin(
      {
        titulo: "Alerta de teste",
        mensagem: "Tudo certo! Os avisos da agenda vão chegar por aqui.",
        link: "/admin?aba=confirmar",
      },
      await origem(),
    );
  });
