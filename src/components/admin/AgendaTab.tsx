import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Carregando } from "@/components/AcessoRestrito";
import { MenuWhatsApp } from "@/components/admin/MenuWhatsApp";
import { StatusBadge } from "@/components/StatusBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { type AgendamentoAdmin, listarAgendaAdmin } from "@/lib/admin";
import {
  type CorFio,
  diaDaSemana,
  formatBRL,
  formatData,
  formatDataDia,
  formatHora,
  hojeSP,
  restanteNoEstudio,
  ROTULO_COR,
  ROTULO_TIPO,
  somarDias,
  type TipoAtendimento,
} from "@/lib/agenda";
import { notificarCancelamento, notificarSinalConfirmado } from "@/lib/notificacoes.functions";
import { cn } from "@/lib/utils";

type Visao = "hoje" | "semana" | "mes";

function intervalo(visao: Visao, ref: string): { de: string; ate: string } {
  if (visao === "hoje") return { de: ref, ate: ref };
  if (visao === "semana") {
    const de = somarDias(ref, -((diaDaSemana(ref) + 6) % 7));
    return { de, ate: somarDias(de, 6) };
  }
  const [ano = 0, mes = 1] = ref.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const prefixo = ref.slice(0, 8);
  return { de: `${prefixo}01`, ate: `${prefixo}${String(ultimo).padStart(2, "0")}` };
}

function mover(visao: Visao, ref: string, sentido: 1 | -1): string {
  if (visao === "hoje") return somarDias(ref, sentido);
  if (visao === "semana") return somarDias(ref, 7 * sentido);
  const [ano = 0, mes = 1] = ref.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1 + sentido, 1, 15));
  return d.toISOString().slice(0, 10);
}

/** `dataInicial` vem do link de uma notificação e abre a agenda no dia do atendimento. */
export function AgendaTab({ dataInicial }: { dataInicial?: string | undefined }) {
  const queryClient = useQueryClient();
  const [visao, setVisao] = useState<Visao>("hoje");
  const [ref, setRef] = useState(() => dataInicial ?? hojeSP());
  const [mostrarCancelados, setMostrarCancelados] = useState(false);
  const [cancelando, setCancelando] = useState<AgendamentoAdmin | null>(null);
  const [gerarCredito, setGerarCredito] = useState(true);
  const { de, ate } = intervalo(visao, ref);

  const agenda = useQuery({
    queryKey: ["admin-agenda", de, ate],
    queryFn: () => listarAgendaAdmin(de, ate),
    refetchInterval: 60_000,
  });
  const servicos = useQuery({
    queryKey: ["admin-servicos-manutencao"],
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("servicos").select("id, preco_manutencao");
      if (error) throw error;
      return new Set(data.filter((s) => s.preco_manutencao !== null).map((s) => s.id));
    },
  });

  const atualizar = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: TablesUpdate<"agendamentos">;
      mensagem: string;
      avisar?: typeof notificarCancelamento;
    }) => {
      const { error } = await supabase.from("agendamentos").update(patch).eq("id", id);
      if (error) {
        throw new Error(
          error.code === "23P01"
            ? "Este horário já foi ocupado por outro agendamento."
            : error.message,
        );
      }
    },
    onSuccess: async (_d, v) => {
      toast.success(v.mensagem);
      // Aviso à cliente em segundo plano; se falhar, a rotina programada recupera.
      if (v.avisar) void v.avisar({ data: { agendamentoId: v.id } }).catch(() => undefined);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-agenda"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-cliente"] }),
        queryClient.invalidateQueries({ queryKey: ["ocupados"] }),
      ]);
    },
    onError: (e) => toast.error(e.message),
  });

  const agora = new Date().toISOString();
  const confirmar = (a: AgendamentoAdmin) =>
    atualizar.mutate({
      id: a.id,
      mensagem: "Sinal confirmado. Horário garantido para a cliente.",
      avisar: notificarSinalConfirmado,
      patch: {
        status: "confirmado",
        sinal_pago: true,
        sinal_confirmado_em: agora,
        expira_em: null,
        motivo_cancelamento: null,
        cancelado_em: null,
      },
    });
  const concluir = (a: AgendamentoAdmin) =>
    atualizar.mutate({
      id: a.id,
      mensagem: "Atendimento concluído.",
      patch: { status: "concluido" },
    });
  const falta = (a: AgendamentoAdmin) =>
    atualizar.mutate({
      id: a.id,
      mensagem: "Falta registrada. O sinal não é reembolsado.",
      patch: { status: "cancelado", motivo_cancelamento: "falta", cancelado_em: agora },
    });

  const lista = (agenda.data ?? []).filter((a) => mostrarCancelados || a.status !== "cancelado");
  const dias = [...new Set(lista.map((a) => a.data))];
  const titulo =
    visao === "hoje"
      ? formatDataDia(ref)
      : visao === "semana"
        ? `${formatDataDia(de, "curta")} a ${formatDataDia(ate, "curta")}`
        : new Intl.DateTimeFormat("pt-BR", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(`${de}T12:00:00Z`));
  const podeCredito =
    !!cancelando && cancelando.sinal_pago && cancelando.credito_origem_id === null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div
          role="tablist"
          aria-label="Visão da agenda"
          className="inline-flex rounded-full border border-border bg-card p-1"
        >
          {(["hoje", "semana", "mes"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={visao === v}
              onClick={() => {
                setVisao(v);
                if (v === "hoje") setRef(hojeSP());
              }}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium",
                visao === v
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-primary",
              )}
            >
              {v === "hoje" ? "Hoje" : v === "semana" ? "Semana" : "Mês"}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 items-center justify-center gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Período anterior"
            onClick={() => setRef((r) => mover(visao, r, -1))}
          >
            <ChevronLeft />
          </Button>
          <p className="min-w-0 truncate text-center font-display text-xl font-semibold first-letter:uppercase text-primary">
            {titulo}
          </p>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Próximo período"
            onClick={() => setRef((r) => mover(visao, r, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="ver-cancelados"
            checked={mostrarCancelados}
            onCheckedChange={(v) => setMostrarCancelados(v === true)}
          />
          <Label htmlFor="ver-cancelados" className="text-sm font-normal">
            Mostrar cancelados
          </Label>
        </div>
      </div>

      {agenda.isPending && <Carregando />}
      {agenda.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar a agenda.{" "}
          <button type="button" className="underline" onClick={() => void agenda.refetch()}>
            Tentar novamente
          </button>
        </p>
      )}
      {agenda.isSuccess && lista.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Nenhum agendamento neste período.
        </p>
      )}

      {dias.map((dia) => (
        <section key={dia}>
          {visao !== "hoje" && (
            <h3 className="mb-2 text-xl font-semibold first-letter:uppercase text-primary">
              {formatDataDia(dia)}
            </h3>
          )}
          <ul className="space-y-3">
            {lista
              .filter((a) => a.data === dia)
              .map((a) => {
                const expirado = a.status === "cancelado" && a.motivo_cancelamento === "expirado";
                return (
                  <li
                    key={a.id}
                    className={cn(
                      "rounded-2xl border bg-card p-4",
                      a.possuiAlerta ? "border-destructive/50" : "border-border",
                      a.status === "cancelado" && "opacity-70",
                    )}
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
                      <div className="text-center">
                        <p className="font-display text-2xl font-semibold tabular-nums text-primary">
                          {formatHora(a.inicio)}
                        </p>
                        <p className="text-xs tabular-nums text-muted-foreground">
                          até {formatHora(a.fim)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="min-w-0 truncate font-semibold text-primary">
                            {a.cliente?.nome || "Cliente sem nome"}
                          </p>
                          <StatusBadge agendamento={a} />
                          {a.possuiAlerta && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-destructive-foreground">
                              <AlertTriangle className="h-3 w-3" /> Atenção na Anamnese
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-foreground/85">
                          {a.servico_nome} · {ROTULO_TIPO[a.tipo as TipoAtendimento]}
                          {a.cor_fio ? ` · ${ROTULO_COR[a.cor_fio as CorFio]}` : ""}
                          {a.mimo_incluso ? ` · Mimo: ${a.mimo_incluso}` : ""}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Total {formatBRL(Number(a.preco_total))} · sinal{" "}
                          {formatBRL(Number(a.valor_sinal))}{" "}
                          {a.credito_origem_id
                            ? "(crédito)"
                            : a.sinal_pago
                              ? "(pago)"
                              : "(aguardando)"}{" "}
                          · receber no dia{" "}
                          {formatBRL(
                            restanteNoEstudio(Number(a.preco_total), Number(a.valor_sinal)),
                          )}
                        </p>
                        {a.status === "pendente" && a.expira_em && (
                          <p className="text-xs text-gold-deep">
                            Reserva expira às {formatHora(a.expira_em)} se o sinal não for
                            confirmado.
                          </p>
                        )}
                        {a.credito_disponivel && a.credito_expira_em && (
                          <p className="text-xs text-gold-deep">
                            Cliente com crédito do sinal até{" "}
                            {formatData(a.credito_expira_em, "curta")}.
                          </p>
                        )}
                        {a.observacao_cliente && (
                          <p className="mt-1 text-sm italic text-muted-foreground">
                            “{a.observacao_cliente}”
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                          {a.status === "pendente" && (
                            <Button
                              size="sm"
                              className="rounded-full"
                              disabled={atualizar.isPending}
                              onClick={() => confirmar(a)}
                            >
                              Confirmar
                            </Button>
                          )}
                          {expirado && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="rounded-full"
                              disabled={atualizar.isPending}
                              onClick={() => confirmar(a)}
                            >
                              Recebi o sinal: reativar e confirmar
                            </Button>
                          )}
                          {a.status === "confirmado" && (
                            <>
                              <Button
                                size="sm"
                                className="rounded-full"
                                disabled={atualizar.isPending}
                                onClick={() => concluir(a)}
                              >
                                Concluir
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="rounded-full"
                                disabled={atualizar.isPending}
                                onClick={() => falta(a)}
                              >
                                Registrar falta
                              </Button>
                            </>
                          )}
                          {(a.status === "pendente" || a.status === "confirmado") && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="rounded-full text-destructive hover:text-destructive"
                              onClick={() => {
                                setGerarCredito(true);
                                setCancelando(a);
                              }}
                            >
                              Cancelar
                            </Button>
                          )}
                          <MenuWhatsApp
                            agendamento={a}
                            temManutencao={servicos.data?.has(a.servico_id) ?? false}
                          />
                          <Button asChild size="sm" variant="ghost" className="rounded-full">
                            <Link to="/admin" search={{ aba: "clientes", cliente: a.cliente_id }}>
                              Ficha da cliente
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}

      <AlertDialog open={cancelando !== null} onOpenChange={(o) => !o && setCancelando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl">
              Cancelar este agendamento?
            </AlertDialogTitle>
            <AlertDialogDescription>
              O horário volta a ficar disponível no site. O registro continua no histórico da
              cliente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {podeCredito && cancelando && (
            <div className="flex items-start gap-3 rounded-xl bg-secondary p-3">
              <Checkbox
                id="gerar-credito"
                checked={gerarCredito}
                onCheckedChange={(v) => setGerarCredito(v === true)}
                className="mt-0.5"
              />
              <Label htmlFor="gerar-credito" className="text-sm font-normal leading-relaxed">
                Manter o sinal de {formatBRL(Number(cancelando.valor_sinal))} como crédito para a
                cliente remarcar uma vez em até 30 dias.
              </Label>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!cancelando) return;
                const credito = podeCredito && gerarCredito;
                atualizar.mutate({
                  id: cancelando.id,
                  mensagem: "Agendamento cancelado.",
                  avisar: notificarCancelamento,
                  patch: {
                    status: "cancelado",
                    motivo_cancelamento: "estudio",
                    cancelado_em: new Date().toISOString(),
                    credito_disponivel: credito,
                    credito_expira_em: credito
                      ? new Date(Date.now() + 30 * 86_400_000).toISOString()
                      : null,
                  },
                });
                setCancelando(null);
              }}
            >
              Cancelar agendamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
