import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarCheck } from "lucide-react";

import {
  AlertaFicha,
  BotoesDoAtendimento,
  descreverAtendimento,
  ErroAoCarregar,
  EsqueletoDaLista,
  nomeDaCliente,
  ObservacaoCliente,
} from "@/components/admin/Atendimento";
import { TituloDaAba } from "@/components/admin/PainelShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { type AcoesAgenda, useAcoesAgenda } from "@/hooks/use-acoes-agenda";
import { useRelogio } from "@/hooks/use-relogio";
import { type AgendamentoAdmin, paraConfirmarQuery } from "@/lib/admin";
import { formatBRL, formatHora, hojeSP } from "@/lib/agenda";
import { nomearDia, prazoDoSinal } from "@/lib/painel";
import { cn } from "@/lib/utils";

/** Só o que espera a Ruthe: conferir o Pix e confirmar. */
export function ConfirmarTab() {
  const agora = useRelogio();
  const acoes = useAcoesAgenda();
  const consulta = useQuery(paraConfirmarQuery);
  const { pendentes = [], vencidos = [] } = consulta.data ?? {};

  return (
    <>
      <TituloDaAba
        titulo="Confirmar"
        apoio="Confira se o Pix caiu na sua conta e confirme. A cliente recebe o aviso na hora."
      />

      <section
        aria-labelledby="esperando"
        className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft"
      >
        <h2 id="esperando" className="sr-only">
          Esperando confirmação
        </h2>
        {consulta.isPending && <EsqueletoDaLista />}
        {consulta.isError && (
          <ErroAoCarregar
            texto="Não foi possível carregar os horários para confirmar."
            onTentar={() => void consulta.refetch()}
          />
        )}
        {consulta.isSuccess && pendentes.length === 0 && <NadaParaConfirmar />}
        {pendentes.length > 0 && (
          <ul className="divide-y divide-border">
            {pendentes.map((a) => (
              <ItemParaConfirmar key={a.id} a={a} agora={agora} acoes={acoes} />
            ))}
          </ul>
        )}
      </section>

      {vencidos.length > 0 && (
        <section className="mt-10">
          <h2 className="text-3xl font-medium text-primary">O prazo venceu</h2>
          <p className="mt-1 max-w-prose leading-relaxed text-muted-foreground">
            Estes horários já voltaram a aparecer livres no site. Se o Pix caiu depois do prazo,
            você ainda pode confirmar.
          </p>
          <ul className="mt-5 divide-y divide-border rounded-2xl border border-border bg-card">
            {vencidos.map((a) => (
              <ItemParaConfirmar key={a.id} a={a} agora={agora} acoes={acoes} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function ItemParaConfirmar({
  a,
  agora,
  acoes,
}: {
  a: AgendamentoAdmin;
  agora: Date;
  acoes: AcoesAgenda;
}) {
  const { nome, complemento } = nomearDia(a.data, hojeSP(agora));
  const prazo = a.status === "pendente" ? prazoDoSinal(a, agora) : null;
  return (
    <li className="grid gap-x-10 gap-y-4 px-4 py-5 sm:px-6 sm:py-6 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h3 className="font-sans text-lg font-semibold leading-snug text-primary">
            {nomeDaCliente(a)}
          </h3>
          <AlertaFicha a={a} />
        </div>
        <p className="mt-1 leading-relaxed text-foreground/85">{descreverAtendimento(a)}</p>
        <p className="mt-1 font-medium leading-relaxed text-primary">
          {nome}, {complemento}, das {formatHora(a.inicio)} às {formatHora(a.fim)}
        </p>
        <ObservacaoCliente a={a} />
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="text-muted-foreground">
            <span className="font-display text-4xl font-semibold leading-none lining-nums tabular-nums text-primary">
              {formatBRL(Number(a.valor_sinal))}
            </span>{" "}
            de sinal
          </p>
          {prazo && (
            <p
              className={cn(
                "text-sm font-semibold tabular-nums",
                prazo.urgente ? "text-destructive" : "text-gold-deep",
              )}
            >
              {prazo.texto}
            </p>
          )}
        </div>
        {prazo && a.expira_em && (
          <>
            <Progress
              value={prazo.restante}
              aria-hidden="true"
              className={cn(
                "mt-2 h-1.5 bg-secondary",
                prazo.urgente ? "[&>div]:bg-destructive" : "[&>div]:bg-gold",
              )}
            />
            <p className="mt-2 text-sm text-muted-foreground">
              Sem confirmação, a reserva vence às {formatHora(a.expira_em)}.
            </p>
          </>
        )}
        <BotoesDoAtendimento agendamento={a} acoes={acoes} agora={agora} className="mt-4" />
      </div>
    </li>
  );
}

function NadaParaConfirmar() {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-gold-soft/60 text-gold-deep">
        <CalendarCheck aria-hidden="true" className="size-6" />
      </span>
      <h2 className="mt-5 text-3xl font-medium text-primary">Nada para confirmar agora</h2>
      <p className="mt-2 max-w-sm leading-relaxed text-muted-foreground">
        Quando uma cliente reservar um horário, ele aparece aqui para você conferir o Pix.
      </p>
      <Button asChild className="mt-6 h-11 rounded-full px-6">
        <Link to="/admin" search={{ aba: "agenda" }}>
          Ver a agenda de hoje
        </Link>
      </Button>
    </div>
  );
}
