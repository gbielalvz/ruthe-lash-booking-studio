import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { type AgendamentoAdmin, CHAVE_AGENDA, dadosDoAtendimento } from "@/lib/admin";
import { textoDoErro } from "@/lib/erros";
import { linkWhatsAppConfirmacao, primeiroNome } from "@/lib/notificacoes";
import { notificarCancelamento, notificarSinalConfirmado } from "@/lib/notificacoes.functions";

const DIAS_DE_CREDITO = 30;

interface Alteracao {
  agendamento: AgendamentoAdmin;
  patch: TablesUpdate<"agendamentos">;
  aoSalvar: () => void;
  /** Aviso à cliente, enviado em segundo plano. */
  avisar?: typeof notificarCancelamento;
}

function mostrarConfirmado(a: AgendamentoAdmin) {
  const nome = primeiroNome(a.cliente?.nome ?? "");
  const conversa = linkWhatsAppConfirmacao(a.cliente?.telefone ?? "", dadosDoAtendimento(a));
  toast.success(nome ? `Horário de ${nome} confirmado` : "Horário confirmado", {
    description: "Sinal recebido e horário garantido.",
    duration: 10_000,
    ...(conversa
      ? {
          action: {
            label: "Enviar WhatsApp",
            onClick: () => window.open(conversa, "_blank", "noopener,noreferrer"),
          },
        }
      : {}),
  });
}

/** O que a Ruthe faz com um agendamento, nas abas Confirmar e Agenda. */
export function useAcoesAgenda() {
  const queryClient = useQueryClient();
  const { mutate, isPending, variables } = useMutation({
    mutationFn: async ({ agendamento, patch }: Alteracao) => {
      const { error } = await supabase.from("agendamentos").update(patch).eq("id", agendamento.id);
      if (error) {
        throw new Error(
          error.code === "23P01"
            ? "Este horário já foi ocupado por outro agendamento."
            : error.message,
        );
      }
    },
    onSuccess: async (_d, v) => {
      v.aoSalvar();
      // Se falhar, a rotina programada recupera.
      if (v.avisar) {
        void v.avisar({ data: { agendamentoId: v.agendamento.id } }).catch(() => undefined);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [CHAVE_AGENDA] }),
        queryClient.invalidateQueries({ queryKey: ["admin-cliente"] }),
        queryClient.invalidateQueries({ queryKey: ["ocupados"] }),
      ]);
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  return {
    ocupado: isPending,
    /** Id do agendamento que está sendo salvo agora. */
    salvando: isPending ? variables.agendamento.id : null,

    /** Também serve para uma reserva vencida: ela volta a valer se o horário continuar livre. */
    confirmar: (agendamento: AgendamentoAdmin) =>
      mutate({
        agendamento,
        aoSalvar: () => mostrarConfirmado(agendamento),
        avisar: notificarSinalConfirmado,
        patch: {
          status: "confirmado",
          sinal_pago: true,
          sinal_confirmado_em: new Date().toISOString(),
          expira_em: null,
          motivo_cancelamento: null,
          cancelado_em: null,
        },
      }),

    concluir: (agendamento: AgendamentoAdmin) =>
      mutate({
        agendamento,
        aoSalvar: () => toast.success("Atendimento concluído."),
        patch: { status: "concluido" },
      }),

    registrarFalta: (agendamento: AgendamentoAdmin) =>
      mutate({
        agendamento,
        aoSalvar: () => toast.success("Falta registrada. O sinal não é reembolsado."),
        patch: {
          status: "cancelado",
          motivo_cancelamento: "falta",
          cancelado_em: new Date().toISOString(),
        },
      }),

    cancelar: (agendamento: AgendamentoAdmin, manterCredito: boolean) =>
      mutate({
        agendamento,
        aoSalvar: () => toast.success("Agendamento cancelado."),
        avisar: notificarCancelamento,
        patch: {
          status: "cancelado",
          motivo_cancelamento: "estudio",
          cancelado_em: new Date().toISOString(),
          credito_disponivel: manterCredito,
          credito_expira_em: manterCredito
            ? new Date(Date.now() + DIAS_DE_CREDITO * 86_400_000).toISOString()
            : null,
        },
      }),
  };
}

export type AcoesAgenda = ReturnType<typeof useAcoesAgenda>;
