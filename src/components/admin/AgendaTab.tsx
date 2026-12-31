import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "react-day-picker/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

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
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type AcoesAgenda, useAcoesAgenda } from "@/hooks/use-acoes-agenda";
import { useRelogio } from "@/hooks/use-relogio";
import { agendaQuery, type AgendamentoAdmin, bloqueiosQuery } from "@/lib/admin";
import {
  diaDaSemana,
  formatBRL,
  formatData,
  formatDataDia,
  formatHora,
  hojeSP,
  restanteNoEstudio,
  somarDias,
} from "@/lib/agenda";
import {
  DIAS_NA_FAIXA,
  type DiaDaFaixa,
  diaVazio,
  montarFaixa,
  nomearDia,
  resumirAtendimentos,
} from "@/lib/painel";
import { cn } from "@/lib/utils";

export type VisaoAgenda = "dia" | "semana" | "mes";

/** O que fica no endereço da página. Sem `data`, a agenda acompanha o dia de hoje. */
export interface BuscaAgenda {
  data?: string;
  visao?: Exclude<VisaoAgenda, "dia">;
}

const VISOES = [
  { id: "dia", rotulo: "Dia" },
  { id: "semana", rotulo: "Semana" },
  { id: "mes", rotulo: "Mês" },
] as const;

const TEXTO_DIA_VAZIO = {
  Livre: "Nenhum horário marcado para este dia.",
  Bloqueado: "Você bloqueou este dia. Nenhum horário marcado.",
  Fechado: "O estúdio não abre neste dia.",
} as const;

function intervalo(visao: VisaoAgenda, ref: string): { de: string; ate: string } {
  if (visao === "dia") return { de: ref, ate: ref };
  if (visao === "semana") {
    const de = somarDias(ref, -((diaDaSemana(ref) + 6) % 7));
    return { de, ate: somarDias(de, 6) };
  }
  const [ano = 0, mes = 1] = ref.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const prefixo = ref.slice(0, 8);
  return { de: `${prefixo}01`, ate: `${prefixo}${String(ultimo).padStart(2, "0")}` };
}

function mover(visao: VisaoAgenda, ref: string, sentido: 1 | -1): string {
  if (visao === "dia") return somarDias(ref, sentido);
  if (visao === "semana") return somarDias(ref, 7 * sentido);
  const [ano = 0, mes = 1] = ref.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1 + sentido, 1, 15)).toISOString().slice(0, 10);
}

function tituloDoPeriodo(visao: "semana" | "mes", de: string, ate: string): string {
  if (visao === "semana")
    return `${formatDataDia(de, "curta").slice(0, 5)} a ${formatDataDia(ate, "curta")}`;
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${de}T12:00:00Z`));
}

export function AgendaTab({
  data,
  visao = "dia",
  onMudar,
}: {
  data: string | undefined;
  visao: VisaoAgenda | undefined;
  onMudar: (busca: BuscaAgenda) => void;
}) {
  const agora = useRelogio();
  const hoje = hojeSP(agora);
  const acoes = useAcoesAgenda();
  const [mostrarCancelados, setMostrarCancelados] = useState(false);
  const ref = data ?? hoje;
  const fimDaFaixa = somarDias(hoje, DIAS_NA_FAIXA - 1);
  const { de, ate } = intervalo(visao, ref);

  // A faixa já traz os próximos dias: trocar de dia dentro dela não espera a rede.
  const naFaixa = visao === "dia" && ref >= hoje && ref <= fimDaFaixa;
  const proximos = useQuery({ ...agendaQuery(hoje, fimDaFaixa), enabled: visao === "dia" });
  const periodo = useQuery({ ...agendaQuery(de, ate), enabled: !naFaixa });
  const consulta = naFaixa ? proximos : periodo;
  const { data: bloqueios = [] } = useQuery(bloqueiosQuery(hoje));

  const doPeriodo = (consulta.data ?? []).filter((a) => a.data >= de && a.data <= ate);
  const cancelados = doPeriodo.filter((a) => a.status === "cancelado");
  const lista = mostrarCancelados ? doPeriodo : doPeriodo.filter((a) => a.status !== "cancelado");
  const dias = visao === "dia" ? [ref] : [...new Set(lista.map((a) => a.data))];

  const irPara = (novaData: string, novaVisao: VisaoAgenda = visao) =>
    onMudar({
      ...(novaData === hoje ? {} : { data: novaData }),
      ...(novaVisao === "dia" ? {} : { visao: novaVisao }),
    });

  const navegacao = (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        variant="outline"
        className="size-11 rounded-full p-0"
        aria-label={visao === "dia" ? "Dia anterior" : "Período anterior"}
        onClick={() => irPara(mover(visao, ref, -1))}
      >
        <ChevronLeft />
      </Button>
      <Button
        variant="outline"
        className="size-11 rounded-full p-0"
        aria-label={visao === "dia" ? "Próximo dia" : "Próximo período"}
        onClick={() => irPara(mover(visao, ref, 1))}
      >
        <ChevronRight />
      </Button>
      <EscolherData data={ref} onEscolher={(d) => irPara(d, "dia")} />
    </div>
  );

  return (
    <>
      <TituloDaAba titulo="Agenda">
        <ToggleGroup
          type="single"
          value={visao}
          onValueChange={(v) => v && irPara(ref, v as VisaoAgenda)}
          aria-label="Como ver a agenda"
          className="rounded-full border border-border bg-card p-1"
        >
          {VISOES.map((v) => (
            <ToggleGroupItem
              key={v.id}
              value={v.id}
              className="h-9 rounded-full px-4 text-muted-foreground hover:text-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {v.rotulo}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </TituloDaAba>

      {visao === "dia" ? (
        <FaixaDeDias
          dias={montarFaixa(hoje, proximos.data ?? [], bloqueios)}
          carregando={!proximos.data}
          escolhido={ref}
          onEscolher={(d) => irPara(d)}
        />
      ) : (
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-3xl font-medium first-letter:uppercase text-primary">
            {tituloDoPeriodo(visao, de, ate)}
          </h2>
          {navegacao}
        </div>
      )}

      {visao !== "dia" && consulta.isSuccess && lista.length === 0 && (
        <Folha>
          <p className="px-6 py-14 text-center text-muted-foreground">
            Nenhum atendimento neste período.
          </p>
        </Folha>
      )}
      {visao !== "dia" && !consulta.isSuccess && (
        <Folha>
          <EstadoDaConsulta erro={consulta.isError} onTentar={() => void consulta.refetch()} />
        </Folha>
      )}

      <div className="flex flex-col gap-6">
        {dias.map((dia) => {
          const doDia = lista.filter((a) => a.data === dia);
          const { nome, complemento } = nomearDia(dia, hoje);
          return (
            <Folha key={visao === "dia" ? "dia" : dia}>
              <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-gold/60 px-4 py-4 sm:px-6 sm:py-5">
                <h2
                  className={cn(
                    "font-medium leading-tight text-primary",
                    visao === "dia" ? "text-3xl sm:text-4xl" : "text-2xl",
                  )}
                >
                  {nome}
                </h2>
                {visao === "dia" && navegacao}
                <div className="col-span-2 mt-1" aria-live={visao === "dia" ? "polite" : undefined}>
                  <p className="text-foreground/85">{complemento}</p>
                  <p className="text-sm text-muted-foreground">
                    {resumirAtendimentos(doDia.filter((a) => a.status !== "cancelado"))}
                  </p>
                </div>
              </header>
              {bloqueios
                .filter((b) => b.data === dia)
                .map((b) => (
                  <p
                    key={b.id}
                    className="border-b border-border bg-secondary/60 px-4 py-3 text-sm text-primary sm:px-6"
                  >
                    {b.dia_inteiro
                      ? "Dia bloqueado"
                      : `Bloqueado das ${(b.hora_inicio ?? "").slice(0, 5)} às ${(b.hora_fim ?? "").slice(0, 5)}`}
                    {b.motivo && `: ${b.motivo}`}
                  </p>
                ))}
              {visao === "dia" && !consulta.isSuccess && (
                <EstadoDaConsulta
                  erro={consulta.isError}
                  onTentar={() => void consulta.refetch()}
                />
              )}
              {consulta.isSuccess && doDia.length === 0 && (
                <p className="px-6 py-14 text-center text-muted-foreground">
                  {TEXTO_DIA_VAZIO[diaVazio(dia, bloqueios)]}
                </p>
              )}
              {doDia.length > 0 && (
                <ol className="divide-y divide-border">
                  {doDia.map((a) => (
                    <LinhaDaAgenda key={a.id} a={a} agora={agora} acoes={acoes} />
                  ))}
                </ol>
              )}
            </Folha>
          );
        })}
      </div>

      {cancelados.length > 0 && (
        <Button
          variant="ghost"
          className="mt-4 h-11 rounded-full px-5"
          aria-pressed={mostrarCancelados}
          onClick={() => setMostrarCancelados((v) => !v)}
        >
          {mostrarCancelados
            ? "Esconder cancelados"
            : `Mostrar ${cancelados.length} ${cancelados.length === 1 ? "cancelado" : "cancelados"}`}
        </Button>
      )}
    </>
  );
}

function Folha({ children }: { children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      {children}
    </section>
  );
}

function EstadoDaConsulta({ erro, onTentar }: { erro: boolean; onTentar: () => void }) {
  return erro ? (
    <ErroAoCarregar texto="Não foi possível carregar a agenda." onTentar={onTentar} />
  ) : (
    <EsqueletoDaLista />
  );
}

/** Hoje, amanhã, depois de amanhã e os dias seguintes, com quantos horários cada um tem. */
function FaixaDeDias({
  dias,
  carregando,
  escolhido,
  onEscolher,
}: {
  dias: readonly DiaDaFaixa[];
  carregando: boolean;
  escolhido: string;
  onEscolher: (data: string) => void;
}) {
  const faixa = useRef<HTMLDivElement>(null);
  // Mantém o dia escolhido à vista quando ele muda pelas setas ou pelo calendário.
  useEffect(() => {
    const el = faixa.current;
    const item = el?.querySelector<HTMLElement>("[data-state=on]");
    if (el && item) el.scrollLeft = item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2;
  }, [escolhido]);

  return (
    <ToggleGroup
      ref={faixa}
      type="single"
      value={escolhido}
      onValueChange={(v) => v && onEscolher(v)}
      aria-label="Escolher o dia"
      className="relative -mx-4 mb-4 justify-start gap-2 overflow-x-auto overscroll-x-contain px-4 pb-2 pt-1 motion-safe:scroll-smooth sm:-mx-6 sm:px-6"
    >
      {dias.map((d) => (
        <ToggleGroupItem
          key={d.data}
          value={d.data}
          className={cn(
            "h-auto min-w-19 shrink-0 cursor-pointer flex-col gap-0.5 rounded-xl border border-border bg-card px-3 py-2.5 hover:border-gold hover:bg-card hover:text-primary focus-visible:ring-2 lg:flex-auto",
            "data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground",
            d.clientes === 0 && "text-muted-foreground",
          )}
        >
          <span className="whitespace-nowrap text-sm font-medium">{d.rotulo}</span>
          <span className="font-display text-3xl font-semibold leading-none">{d.dia}</span>
          <span className="whitespace-nowrap text-xs font-normal">
            {carregando ? "…" : d.situacao}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

function EscolherData({ data, onEscolher }: { data: string; onEscolher: (data: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const dia = new Date(`${data}T12:00:00`);
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="outline" className="size-11 rounded-full p-0" aria-label="Escolher data">
          <CalendarDays />
        </Button>
      </DialogTrigger>
      <DialogContent className="w-fit max-w-[calc(100%-2rem)]" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-medium tracking-normal text-primary">
            Escolher data
          </DialogTitle>
        </DialogHeader>
        <Calendar
          mode="single"
          locale={ptBR}
          selected={dia}
          defaultMonth={dia}
          onSelect={(d) => {
            if (!d) return;
            onEscolher(format(d, "yyyy-MM-dd"));
            setAberto(false);
          }}
          className="p-0 [--cell-size:2.6rem]"
        />
      </DialogContent>
    </Dialog>
  );
}

/** Uma linha da agenda: a hora à esquerda da margem dourada, o atendimento à direita. */
function LinhaDaAgenda({
  a,
  agora,
  acoes,
}: {
  a: AgendamentoAdmin;
  agora: Date;
  acoes: AcoesAgenda;
}) {
  const total = Number(a.preco_total);
  const sinal = Number(a.valor_sinal);
  const situacaoDoSinal = a.credito_origem_id
    ? "pago com crédito"
    : a.sinal_pago
      ? "pago"
      : "não confirmado";
  return (
    <li
      className={cn(
        "relative grid grid-cols-[4.75rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)]",
        a.status === "cancelado" && "bg-muted/60",
      )}
    >
      <p className="py-5 pl-4 pr-2 sm:pl-6">
        <span className="block font-display text-2xl font-semibold leading-none lining-nums tabular-nums text-primary sm:text-3xl">
          {formatHora(a.inicio)}
        </span>
        <span className="mt-1 block text-xs tabular-nums text-muted-foreground sm:text-sm">
          até {formatHora(a.fim)}
        </span>
      </p>
      <div className="min-w-0 border-l border-gold/50 py-5 pl-4 pr-4 sm:pl-6 sm:pr-6 lg:flex lg:items-center lg:justify-between lg:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 max-sm:pr-9">
            <h3 className="min-w-0 font-sans text-lg font-semibold leading-snug text-primary">
              {nomeDaCliente(a)}
            </h3>
            <StatusBadge agendamento={a} />
            <AlertaFicha a={a} />
          </div>
          <p className="mt-1 leading-relaxed text-foreground/85">{descreverAtendimento(a)}</p>
          {a.status !== "cancelado" && (
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              <strong className="font-semibold text-primary">
                {formatBRL(restanteNoEstudio(total, sinal))} no dia
              </strong>
              , de um total de {formatBRL(total)}. Sinal de {formatBRL(sinal)} {situacaoDoSinal}.
            </p>
          )}
          {a.status === "pendente" && a.expira_em && (
            <p className="mt-1 text-sm text-gold-deep">
              A reserva vence às {formatHora(a.expira_em)} se o sinal não for confirmado.
            </p>
          )}
          {a.credito_disponivel && a.credito_expira_em && (
            <p className="mt-1 text-sm text-gold-deep">
              Cliente com crédito do sinal até {formatData(a.credito_expira_em, "curta")}.
            </p>
          )}
          <ObservacaoCliente a={a} />
        </div>
        <BotoesDoAtendimento
          agendamento={a}
          acoes={acoes}
          agora={agora}
          className="mt-4 shrink-0 lg:mt-0"
          classNameMais="max-sm:absolute max-sm:right-2 max-sm:top-2.5"
        />
      </div>
    </li>
  );
}
