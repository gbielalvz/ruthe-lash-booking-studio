import { createFileRoute } from "@tanstack/react-router";

// Chamado a cada 15 minutos pela tarefa agendada da Lovable, com o segredo LOVABLE_CRON_SECRET.
// A resposta traz só contagens por tipo, sem dados pessoais.
export const Route = createFileRoute("/api/cron/notificacoes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const negado = await authenticateCronRequest(request);
        if (negado) return negado;
        const { origemDoSite } = await import("@/lib/notificacoes.server");
        const { rodarNotificacoesProgramadas } = await import("@/lib/notificacoes-cron.server");
        try {
          const resultado = await rodarNotificacoesProgramadas(origemDoSite(request));
          return Response.json(resultado, { status: resultado.ok ? 200 : 503 });
        } catch (e) {
          console.error("Falha na rotina de notificações", e);
          return Response.json({ ok: false, motivo: "erro_interno" }, { status: 500 });
        }
      },
    },
  },
});
