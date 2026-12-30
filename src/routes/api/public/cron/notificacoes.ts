import { createFileRoute } from "@tanstack/react-router";

// Chamado pela tarefa agendada da Lovable a cada 30 minutos, das 07:00 às 21:30. Fica em
// /api/public/ porque o agendador só aceita endereços ali; sem o segredo LOVABLE_CRON_SECRET a
// resposta é 401. A resposta traz só contagens por tipo, sem dados pessoais.
export const Route = createFileRoute("/api/public/cron/notificacoes")({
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
