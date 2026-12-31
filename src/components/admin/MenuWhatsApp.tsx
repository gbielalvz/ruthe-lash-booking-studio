import { useQuery } from "@tanstack/react-query";
import { ChevronDown, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { type AgendamentoAdmin, dadosDoAtendimento } from "@/lib/admin";
import { hojeSP, somarDias } from "@/lib/agenda";
import {
  linkWhatsAppConfirmacao,
  linkWhatsAppCredito,
  linkWhatsAppLembreteAmanha,
  linkWhatsAppLembreteHoje,
  linkWhatsAppManutencao,
  linkWhatsAppPosCuidados,
  telefoneParaWhatsApp,
} from "@/lib/notificacoes";

interface Opcao {
  rotulo: string;
  href: string | null;
  /** Quando existe, a opção aparece apagada com esta explicação. */
  indisponivel?: string;
}

/** Mensagens prontas conforme a situação do agendamento. A Ruthe revisa e envia no WhatsApp. */
export function MenuWhatsApp({ agendamento: a }: { agendamento: AgendamentoAdmin }) {
  // Só o atendimento concluído oferece o lembrete de manutenção.
  const comManutencao = useQuery({
    queryKey: ["admin-servicos-manutencao"],
    enabled: a.status === "concluido",
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("servicos").select("id, preco_manutencao");
      if (error) throw error;
      return data.filter((s) => s.preco_manutencao !== null).map((s) => s.id);
    },
  });
  const telefone = a.cliente?.telefone ?? "";
  const conversa = telefoneParaWhatsApp(telefone);
  if (!conversa) return null;

  const dados = dadosDoAtendimento(a);
  const origem = window.location.origin;
  const hoje = hojeSP();
  const opcoes: Opcao[] = [];
  if (a.status === "confirmado") {
    opcoes.push(
      {
        rotulo: "Confirmar + pré-cuidados",
        href: linkWhatsAppConfirmacao(telefone, dados),
      },
      {
        rotulo: "Lembrar amanhã (24h)",
        href: linkWhatsAppLembreteAmanha(telefone, dados),
        ...(a.data === somarDias(hoje, 1) ? {} : { indisponivel: "Só na véspera" }),
      },
      {
        rotulo: "Lembrar hoje (2h)",
        href: linkWhatsAppLembreteHoje(telefone, dados),
        ...(a.data === hoje ? {} : { indisponivel: "Só no dia" }),
      },
    );
  }
  if (a.status === "concluido") {
    opcoes.push({
      rotulo: "Enviar 10 cuidados pós",
      href: linkWhatsAppPosCuidados(telefone, dados),
    });
    if (comManutencao.data?.includes(a.servico_id))
      opcoes.push({
        rotulo: "Lembrar manutenção (18d)",
        href: linkWhatsAppManutencao(telefone, dados, origem),
      });
  }
  if (
    a.credito_disponivel &&
    a.credito_usado_em === null &&
    a.credito_expira_em &&
    new Date(a.credito_expira_em) > new Date()
  ) {
    opcoes.push({
      rotulo: "Avisar crédito de 30 dias",
      href: linkWhatsAppCredito(telefone, dados, a.credito_expira_em, origem),
    });
  }

  if (opcoes.length === 0) {
    return (
      <Button asChild variant="outline" className="h-11 rounded-full px-4 sm:px-5">
        <a href={conversa} target="_blank" rel="noopener noreferrer">
          <MessageCircle /> WhatsApp
        </a>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-11 rounded-full px-4 sm:px-5">
          <MessageCircle /> WhatsApp <ChevronDown className="max-sm:hidden" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-60">
        <DropdownMenuGroup>
          {opcoes.map((o) =>
            o.indisponivel || !o.href ? (
              <DropdownMenuItem key={o.rotulo} disabled className="min-h-11 justify-between gap-4">
                {o.rotulo}
                <span className="text-xs">{o.indisponivel}</span>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem key={o.rotulo} asChild className="min-h-11 cursor-pointer">
                <a href={o.href} target="_blank" rel="noopener noreferrer">
                  {o.rotulo}
                </a>
              </DropdownMenuItem>
            ),
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild className="min-h-11 cursor-pointer">
            <a href={conversa} target="_blank" rel="noopener noreferrer">
              Abrir conversa sem mensagem
            </a>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
