import { ChevronDown, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AgendamentoAdmin } from "@/lib/admin";
import { type CorFio, hojeSP, somarDias, type TipoAtendimento } from "@/lib/agenda";
import {
  type DadosAtendimento,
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
export function MenuWhatsApp({
  agendamento: a,
  temManutencao,
}: {
  agendamento: AgendamentoAdmin;
  temManutencao: boolean;
}) {
  const telefone = a.cliente?.telefone ?? "";
  const conversa = telefoneParaWhatsApp(telefone);
  if (!conversa) return null;

  const dados: DadosAtendimento = {
    id: a.id,
    nome: a.cliente?.nome ?? "",
    servico: a.servico_nome,
    tipo: a.tipo as TipoAtendimento,
    cor: a.cor_fio as CorFio | null,
    inicioISO: a.inicio,
    precoTotal: Number(a.preco_total),
    valorSinal: Number(a.valor_sinal),
  };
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
    if (temManutencao)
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
      <Button asChild size="sm" variant="outline" className="rounded-full">
        <a href={conversa} target="_blank" rel="noopener noreferrer">
          <MessageCircle /> WhatsApp
        </a>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" className="rounded-full">
          <MessageCircle /> Enviar WhatsApp <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-60">
        {opcoes.map((o) =>
          o.indisponivel || !o.href ? (
            <DropdownMenuItem key={o.rotulo} disabled className="min-h-10 justify-between gap-4">
              {o.rotulo}
              <span className="text-xs">{o.indisponivel}</span>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={o.rotulo} asChild className="min-h-10 cursor-pointer">
              <a href={o.href} target="_blank" rel="noopener noreferrer">
                {o.rotulo}
              </a>
            </DropdownMenuItem>
          ),
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
          <a href={conversa} target="_blank" rel="noopener noreferrer">
            Abrir conversa sem mensagem
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
