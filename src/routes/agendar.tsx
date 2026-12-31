import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "react-day-picker/locale";
import { Gift, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { CartaoAcesso } from "@/components/AcessoRestrito";
import { AnamneseForm } from "@/components/AnamneseForm";
import { SeloMonograma } from "@/components/Monograma";
import { PageShell } from "@/components/PageShell";
import { FotoServico } from "@/components/ServicoCard";
import { AgendamentoNoSiteNovo } from "@/components/SiteNovo";
import { SoCliente } from "@/components/SoCliente";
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
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";
import {
  calcularSinal,
  type CorFio,
  ehDiaDeAtendimento,
  FIOS_DA_COR,
  formatBRL,
  formatData,
  formatDataDia,
  formatDuracao,
  formatHora,
  gerarHorarios,
  hojeSP,
  type Horario,
  JANELA_AGENDA_DIAS,
  MAX_PENDENTES,
  paraInstante,
  podeCancelarOnline,
  restanteNoEstudio,
  ROTULO_COR,
  ROTULO_TIPO,
  semProprioHorario,
  somarDias,
  type TipoAtendimento,
} from "@/lib/agenda";
import {
  atingiuLimitePendentes,
  creditoDisponivel,
  fichaQuery,
  meusAgendamentosQuery,
  ocupadosQuery,
  perfilQuery,
} from "@/lib/cliente-queries";
import { textoDoErro } from "@/lib/erros";
import { notificarNovoAgendamento } from "@/lib/notificacoes.functions";
import { lerPolitica } from "@/lib/politica";
import { catalogoQuery, temManutencao } from "@/lib/queries";
import { MARCACOES_NO_SITE_NOVO } from "@/lib/site-novo";
import { CRITERIOS_MANUTENCAO, imagemDoLink } from "@/lib/studio";
import { cn } from "@/lib/utils";

interface BuscaAgendar {
  servico?: string;
  tipo?: TipoAtendimento;
  cor?: CorFio;
  data?: string;
  hora?: string;
  passo?: number;
  reagendar?: string;
}

function texto(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 && v.length <= 64 ? v : undefined;
}

export const Route = createFileRoute("/agendar")({
  validateSearch: (search: Record<string, unknown>): BuscaAgendar => {
    const out: BuscaAgendar = {};
    const servico = texto(search["servico"]);
    if (servico) out.servico = servico;
    const tipo = search["tipo"];
    if (tipo === "aplicacao" || tipo === "manutencao") out.tipo = tipo;
    const cor = search["cor"];
    if (cor === "preto" || cor === "marrom") out.cor = cor;
    const data = texto(search["data"]);
    if (data && /^\d{4}-\d{2}-\d{2}$/.test(data)) out.data = data;
    const hora = texto(search["hora"]);
    if (hora && /^\d{2}:\d{2}$/.test(hora)) out.hora = hora;
    const passo = Number(search["passo"]);
    if (Number.isInteger(passo) && passo >= 1 && passo <= 3) out.passo = passo;
    const reagendar = texto(search["reagendar"]);
    if (reagendar) out.reagendar = reagendar;
    return out;
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogoQuery),
  head: ({ loaderData }) => ({
    meta: [
      { title: "Agendar horário | Ruthe Cristina — Lash Design" },
      {
        name: "description",
        content:
          "Escolha o procedimento, o dia e o horário e reserve seu atendimento com a Ruthe Cristina em Anápolis – GO.",
      },
      { property: "og:title", content: "Agendar horário | Ruthe Cristina — Lash Design" },
      {
        property: "og:description",
        content: "Agendamento online de extensão de cílios e Lash Lifting.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(loaderData ? imagemDoLink(loaderData.origem) : []),
    ],
  }),
  component: PaginaAgendar,
});

const ETAPAS = ["Serviço", "Data e horário", "Sua conta", "Anamnese", "Confirmação"] as const;

const TURNOS = [
  { nome: "Manhã", de: "00:00", ate: "12:00" },
  { nome: "Tarde", de: "12:00", ate: "18:00" },
  { nome: "Noite", de: "18:00", ate: "24:00" },
] as const;

function PaginaAgendar() {
  const { servico } = Route.useSearch();
  if (MARCACOES_NO_SITE_NOVO) return <AgendamentoNoSiteNovo servico={servico} />;
  return (
    <SoCliente admin={<ContaDoEstudio />}>
      <Agendar />
    </SoCliente>
  );
}

/** No lugar do agendamento quando quem abre a página é a Ruthe. */
function ContaDoEstudio() {
  return (
    <PageShell fab={false}>
      <div className="mx-auto max-w-lg px-4 py-14 text-center sm:py-20">
        <SeloMonograma className="mx-auto w-20" />
        <h1 className="mt-5 text-4xl font-medium leading-tight text-primary">
          Esta página é das clientes
        </h1>
        <p className="mt-3 leading-relaxed text-foreground/85">
          Você está na conta do estúdio, que não faz agendamentos. Os horários marcados ficam no
          painel.
        </p>
        <Button asChild size="lg" className="mt-7 rounded-full">
          <Link to="/admin" search={{ aba: "agenda" }}>
            Abrir a agenda
          </Link>
        </Button>
      </div>
    </PageShell>
  );
}

function Agendar() {
  const { data: catalogo } = useSuspenseQuery(catalogoQuery);
  const busca = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessaoPendente } = lovable.auth.useSession();
  const userId = session?.user.id;

  const servico = catalogo.servicos.find((s) => s.id === busca.servico) ?? null;
  const manutencaoDisponivel = servico ? temManutencao(servico) : false;
  const tipo: TipoAtendimento =
    busca.tipo === "manutencao" && manutencaoDisponivel ? "manutencao" : "aplicacao";
  const cor: CorFio | null = servico?.tem_cor_marrom ? (busca.cor ?? null) : null;
  const duracao = servico
    ? tipo === "manutencao"
      ? (servico.duracao_manutencao_min ?? servico.duracao_min)
      : servico.duracao_min
    : 0;
  const preco = servico
    ? tipo === "manutencao"
      ? (servico.preco_manutencao ?? servico.preco_aplicacao)
      : servico.preco_aplicacao
    : 0;
  const passo1ok = !!servico && (!servico.tem_cor_marrom || cor !== null);

  const hoje = hojeSP();
  const dataMax = somarDias(hoje, JANELA_AGENDA_DIAS);
  const dataValida =
    !!busca.data && busca.data >= hoje && busca.data <= dataMax && ehDiaDeAtendimento(busca.data);
  const data = dataValida ? busca.data : undefined;

  const meus = useQuery(meusAgendamentosQuery(userId));
  const reagendando = busca.reagendar
    ? (meus.data?.find((a) => a.id === busca.reagendar) ?? null)
    : null;

  const ocupados = useQuery(ocupadosQuery(passo1ok ? data : undefined));
  const horarios =
    data && ocupados.data
      ? gerarHorarios({
          data,
          duracaoMin: duracao,
          ocupados: semProprioHorario(ocupados.data, reagendando),
        })
      : [];
  const horaEscolhida = horarios.find((h) => h.hora === busca.hora && h.disponivel) ?? null;
  // Enquanto a disponibilidade carrega, mantém o horário já escolhido na URL.
  const hora = horaEscolhida?.hora ?? (ocupados.isPending && busca.hora ? busca.hora : undefined);
  const passo2ok = passo1ok && !!data && !!hora;

  const ficha = useQuery(fichaQuery(userId));
  const perfil = useQuery(perfilQuery(userId));

  const pedido = busca.passo ?? 1;
  let etapa: 1 | 2 | 3 | 4 | 5 = 1;
  if (pedido >= 2 && passo1ok) etapa = 2;
  if (pedido >= 3 && passo2ok) {
    if (!session) etapa = 3;
    else if (!ficha.data?.autoriza_procedimento) etapa = 4;
    else etapa = 5;
  }
  const carregandoConta =
    pedido >= 3 && passo2ok && (sessaoPendente || (!!session && ficha.isPending));

  const [modalManutencao, setModalManutencao] = useState(false);
  const [cienteManutencao, setCienteManutencao] = useState(false);
  const [observacao, setObservacao] = useState("");
  const [aceitaPolitica, setAceitaPolitica] = useState(false);
  const resumoRef = useRef<HTMLElement>(null);

  const creditoAtual = creditoDisponivel(meus.data);
  // Ao reagendar um atendimento com sinal pago (e que não veio de crédito), o sinal vira crédito.
  const creditoDoReagendamento =
    reagendando && reagendando.sinal_pago && reagendando.credito_origem_id === null
      ? Number(reagendando.valor_sinal)
      : null;
  const politica = lerPolitica(catalogo.config);
  const valorCredito = creditoAtual ? Number(creditoAtual.valor_sinal) : creditoDoReagendamento;
  const sinal =
    valorCredito !== null
      ? Math.min(valorCredito, preco)
      : calcularSinal(preco, politica.percentual);
  const reagendamentoBloqueado =
    !!reagendando && !podeCancelarOnline(reagendando.inicio, reagendando.sinal_pago);
  // Sem achar o agendamento antigo, confirmar criaria um segundo horário em vez de trocar.
  const reagendamentoInvalido =
    !!busca.reagendar &&
    meus.isSuccess &&
    (!reagendando || (reagendando.status !== "pendente" && reagendando.status !== "confirmado"));
  const limitePendentes = atingiuLimitePendentes(meus.data, reagendando?.id);

  const confirmar = useMutation({
    mutationFn: async () => {
      if (!servico || !data || !hora) throw new Error("Selecione serviço, data e horário.");
      const { data: id, error } = await supabase.rpc("criar_agendamento", {
        p_servico_id: servico.id,
        p_tipo: tipo,
        p_cor_fio: (cor ?? null) as unknown as string,
        p_inicio: paraInstante(data, hora).toISOString(),
        p_observacao: observacao.trim(),
        ...(reagendando ? { p_reagendar_de: reagendando.id } : {}),
      });
      if (error) throw new Error(error.message);
      return id;
    },
    onSuccess: async (id) => {
      // Em segundo plano; se falhar, a rotina programada recupera.
      void notificarNovoAgendamento({ data: { agendamentoId: id } }).catch(() => undefined);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["meus-agendamentos"] }),
        queryClient.invalidateQueries({ queryKey: ["ocupados"] }),
      ]);
      await navigate({ to: "/agendamento/$id", params: { id } });
    },
    onError: async (e) => {
      toast.error(textoDoErro(e));
      await queryClient.invalidateQueries({ queryKey: ["ocupados"] });
    },
  });

  // Depois de reservar, a lista é recarregada antes de trocar de página; não mostra avisos sobre ela.
  const reservando = confirmar.isPending || confirmar.isSuccess;
  const podeConfirmar =
    aceitaPolitica &&
    meus.isSuccess &&
    !reservando &&
    !!horaEscolhida &&
    !reagendamentoBloqueado &&
    !reagendamentoInvalido &&
    !limitePendentes;

  const ir = (parcial: BuscaAgendar) =>
    navigate({
      to: ".",
      search: (prev) => ({ ...prev, ...parcial }),
      resetScroll: parcial.passo !== undefined,
    });

  function escolherServico(id: string) {
    const { reagendar } = busca;
    void navigate({
      to: ".",
      search: { servico: id, ...(reagendar ? { reagendar } : {}) },
      resetScroll: false,
    });
    // No celular o resumo fica abaixo da lista; leva a cliente até ele.
    if (window.matchMedia("(max-width: 1023px)").matches)
      resumoRef.current?.scrollIntoView({ block: "start" });
  }

  function escolherTipo(t: TipoAtendimento) {
    if (t === "manutencao") {
      setCienteManutencao(false);
      setModalManutencao(true);
    } else {
      void navigate({
        to: ".",
        search: ({ hora: _h, ...prev }) => ({ ...prev, tipo: "aplicacao" as const }),
        resetScroll: false,
      });
    }
  }

  const urlRetorno = router.buildLocation({ to: "/agendar", search: { ...busca, passo: 3 } }).href;

  return (
    <PageShell fab={false}>
      <div className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 pb-7 pt-10 sm:px-6">
          <h1 className="text-4xl font-medium text-primary sm:text-5xl">
            {reagendando ? "Reagendar atendimento" : "Agende seu horário"}
          </h1>
          <ol className="mt-7 grid grid-cols-5 gap-2 sm:gap-4" aria-label="Etapas do agendamento">
            {ETAPAS.map((nome, i) => {
              const n = i + 1;
              return (
                <li
                  key={nome}
                  aria-current={n === etapa ? "step" : undefined}
                  className={cn(
                    "border-t-3 pt-2",
                    n <= etapa ? "border-gold-deep" : "border-border",
                  )}
                >
                  <span
                    className={cn(
                      "sr-only text-sm sm:not-sr-only",
                      n === etapa ? "font-semibold text-primary" : "text-muted-foreground",
                    )}
                  >
                    {nome}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-1 text-sm text-primary sm:hidden">
            Etapa {etapa} de {ETAPAS.length}: <strong>{ETAPAS[etapa - 1]}</strong>
          </p>
        </div>
      </div>

      <div
        className={cn(
          "mx-auto px-4 py-10 sm:px-6",
          etapa <= 2 && !carregandoConta ? "max-w-6xl" : "max-w-3xl",
        )}
      >
        {reagendando && !reagendamentoInvalido && (
          <p className="mb-8 rounded-xl bg-gold-soft/40 p-4 text-sm leading-relaxed text-foreground">
            Você está reagendando <strong>{reagendando.servico_nome}</strong> de{" "}
            {formatData(reagendando.inicio)} às {formatHora(reagendando.inicio)}. O horário antigo
            só é liberado quando você confirmar o novo.
          </p>
        )}
        {reagendamentoInvalido && !reservando && (
          <p
            role="alert"
            className="mb-8 rounded-xl border border-destructive/40 bg-card p-4 text-sm text-destructive"
          >
            O agendamento que você quer trocar não foi encontrado ou já foi encerrado.{" "}
            <Link to="/minha-conta" className="underline underline-offset-4">
              Ver meus agendamentos
            </Link>
          </p>
        )}

        {/* ETAPAS 1 e 2: escolha à esquerda, resumo fixo à direita */}
        {etapa <= 2 && !carregandoConta && (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-12">
            {etapa === 1 && (
              <section className="etapa-surge">
                <h2 className="text-3xl font-medium text-primary">Escolha o procedimento</h2>
                <div
                  role="radiogroup"
                  aria-label="Procedimento"
                  className="mt-6 grid gap-3 sm:grid-cols-2"
                >
                  {catalogo.servicos.map((s) => {
                    const ativo = s.id === servico?.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="radio"
                        aria-checked={ativo}
                        onClick={() => escolherServico(s.id)}
                        className={cn(
                          "grid cursor-pointer grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4 rounded-xl border bg-card p-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                          ativo
                            ? "border-primary bg-gold-soft/40"
                            : "border-border hover:border-gold-deep",
                        )}
                      >
                        <span className="aspect-square overflow-hidden rounded-lg">
                          <FotoServico servico={{ foto_url: s.foto_url, nome: "" }} />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-display text-2xl font-semibold leading-tight text-primary">
                            {s.nome}
                          </span>
                          <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                            <span className="font-semibold tabular-nums text-primary">
                              {formatBRL(s.preco_aplicacao)}
                            </span>
                            <span>{s.duracao_exibicao || formatDuracao(s.duracao_min)}</span>
                          </span>
                          {s.mimo_incluso && (
                            <span className="mt-0.5 block text-sm text-gold-deep">
                              Inclui {s.mimo_incluso}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {etapa === 2 && servico && (
              <section className="etapa-surge">
                <h2 className="text-3xl font-medium text-primary">Escolha a data e o horário</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Atendimento de terça a sábado, das 08h às 21h (horário de Brasília).
                </p>
                <div className="mt-6 grid gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
                  <div className="mx-auto self-start rounded-xl border border-border bg-card p-2 md:mx-0">
                    <Calendar
                      mode="single"
                      locale={ptBR}
                      selected={data ? new Date(`${data}T12:00:00`) : undefined}
                      defaultMonth={
                        data ? new Date(`${data}T12:00:00`) : new Date(`${hoje}T12:00:00`)
                      }
                      startMonth={new Date(`${hoje}T12:00:00`)}
                      endMonth={new Date(`${dataMax}T12:00:00`)}
                      disabled={(d) => {
                        const s = format(d, "yyyy-MM-dd");
                        return s < hoje || s > dataMax || !ehDiaDeAtendimento(s);
                      }}
                      onSelect={(d) => {
                        if (!d) return;
                        void navigate({
                          to: ".",
                          search: ({ hora: _h, ...prev }) => ({
                            ...prev,
                            data: format(d, "yyyy-MM-dd"),
                          }),
                          resetScroll: false,
                        });
                      }}
                      className="pointer-events-auto rounded-xl bg-card [--cell-size:2.6rem]"
                    />
                  </div>
                  <div>
                    {!data && (
                      <p className="rounded-xl bg-secondary p-6 text-sm text-muted-foreground">
                        Escolha um dia no calendário para ver os horários livres.
                      </p>
                    )}
                    {data && (
                      <>
                        <p className="font-display text-2xl font-semibold text-primary first-letter:uppercase">
                          {formatDataDia(data)}
                        </p>
                        {ocupados.isPending && (
                          <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />{" "}
                            Carregando horários…
                          </p>
                        )}
                        {ocupados.isError && (
                          <p role="alert" className="mt-4 text-sm text-destructive">
                            Não foi possível carregar os horários.{" "}
                            <button
                              type="button"
                              className="underline"
                              onClick={() => void ocupados.refetch()}
                            >
                              Tentar novamente
                            </button>
                          </p>
                        )}
                        {ocupados.isSuccess && horarios.every((h) => !h.disponivel) && (
                          <p className="mt-4 rounded-xl bg-secondary p-6 text-sm text-muted-foreground">
                            Não há horários livres neste dia para este procedimento. Escolha outra
                            data.
                          </p>
                        )}
                        {ocupados.isSuccess && horarios.some((h) => h.disponivel) && (
                          <div role="radiogroup" aria-label="Horário" className="mt-4 space-y-5">
                            {TURNOS.map((t) => (
                              <Turno
                                key={t.nome}
                                nome={t.nome}
                                horarios={horarios.filter((h) => h.hora >= t.de && h.hora < t.ate)}
                                escolhido={hora}
                                onEscolher={(h) =>
                                  void navigate({
                                    to: ".",
                                    search: (prev) => ({ ...prev, hora: h }),
                                    resetScroll: false,
                                  })
                                }
                              />
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </section>
            )}

            <aside
              ref={resumoRef}
              aria-label="Resumo do agendamento"
              className="scroll-mt-24 self-start rounded-xl border border-border bg-card p-6 lg:sticky lg:top-24"
            >
              {!servico ? (
                <>
                  <h2 className="text-2xl font-medium text-primary">Seu agendamento</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Escolha um procedimento para ver o valor, o sinal e os horários livres.
                  </p>
                </>
              ) : (
                <div className="space-y-5">
                  <h2 className="text-3xl font-medium leading-tight text-primary">
                    {servico.nome}
                  </h2>
                  {etapa === 1 && (
                    <>
                      <div>
                        <p className="text-sm font-medium text-primary">Tipo de atendimento</p>
                        <div
                          role="radiogroup"
                          aria-label="Tipo de atendimento"
                          className="mt-2 flex flex-wrap gap-2"
                        >
                          <Opcao
                            ativo={tipo === "aplicacao"}
                            onClick={() => escolherTipo("aplicacao")}
                          >
                            Aplicação
                          </Opcao>
                          {manutencaoDisponivel && (
                            <Opcao
                              ativo={tipo === "manutencao"}
                              onClick={() => escolherTipo("manutencao")}
                            >
                              Manutenção
                            </Opcao>
                          )}
                        </div>
                        {!manutencaoDisponivel && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            Este serviço não possui manutenção.
                          </p>
                        )}
                      </div>
                      {servico.tem_cor_marrom && (
                        <div>
                          <p className="text-sm font-medium text-primary">Cor dos fios</p>
                          <div
                            role="radiogroup"
                            aria-label="Cor dos fios"
                            className="mt-2 flex gap-2"
                          >
                            {(["preto", "marrom"] as const).map((c) => (
                              <Opcao key={c} ativo={cor === c} onClick={() => void ir({ cor: c })}>
                                {ROTULO_COR[c]}
                              </Opcao>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  {etapa === 2 && (
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {ROTULO_TIPO[tipo]}
                      {cor ? `, ${FIOS_DA_COR[cor]}` : ""}
                      {data && (
                        <span className="mt-2 block font-medium text-primary first-letter:uppercase">
                          {formatDataDia(data)}
                          {hora ? ` às ${hora}` : ""}
                        </span>
                      )}
                    </p>
                  )}
                  {servico.mimo_incluso && tipo === "aplicacao" && (
                    <Mimo nome={servico.mimo_incluso} />
                  )}
                  <Valores
                    preco={preco}
                    sinal={sinal}
                    rotuloSinal={
                      valorCredito !== null
                        ? "Sinal coberto por crédito"
                        : `Sinal de ${politica.sinal} via Pix`
                    }
                    duracao={formatDuracao(duracao)}
                  />
                  {etapa === 1 ? (
                    <div>
                      <Button
                        size="lg"
                        className="w-full rounded-full"
                        disabled={!passo1ok}
                        onClick={() => void ir({ passo: 2 })}
                      >
                        Escolher data e horário
                      </Button>
                      {!passo1ok && (
                        <p className="mt-2 text-center text-sm text-muted-foreground">
                          Escolha a cor dos fios para continuar.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Button
                        size="lg"
                        className="w-full rounded-full"
                        disabled={!passo2ok || !horaEscolhida}
                        onClick={() => void ir({ passo: 3 })}
                      >
                        Continuar
                      </Button>
                      <Button
                        variant="ghost"
                        className="h-11 w-full rounded-full"
                        onClick={() => void ir({ passo: 1 })}
                      >
                        Trocar procedimento
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>
        )}

        {carregandoConta && (
          <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </p>
        )}

        {/* ETAPA 3 */}
        {etapa === 3 && !carregandoConta && servico && data && hora && (
          <section className="etapa-surge space-y-6">
            <Resumo
              servico={servico.nome}
              tipo={tipo}
              cor={cor}
              data={data}
              hora={hora}
              duracao={duracao}
            />
            <CartaoAcesso titulo="Falta só a sua conta" callbackURL={urlRetorno} principal="criar">
              <p>
                O serviço e o horário que você escolheu ficam salvos. Ao voltar do login, você
                continua daqui.
              </p>
            </CartaoAcesso>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => void ir({ passo: 2 })}
            >
              Voltar
            </Button>
          </section>
        )}

        {/* ETAPA 4 */}
        {etapa === 4 && !carregandoConta && userId && (
          <section className="etapa-surge space-y-6">
            <h2 className="text-3xl font-medium text-primary">Ficha de anamnese</h2>
            <p className="text-sm text-muted-foreground">
              Obrigatória no primeiro agendamento. Ela garante que o procedimento seja seguro para
              você e fica salva para as próximas visitas.
            </p>
            {ficha.isError ? (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar sua ficha.{" "}
                <button type="button" className="underline" onClick={() => void ficha.refetch()}>
                  Tentar novamente
                </button>
              </p>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <AnamneseForm
                  userId={userId}
                  sugestao={{
                    nome: perfil.data?.nome || session?.user.name || "",
                    email: perfil.data?.email || session?.user.email || "",
                    telefone: perfil.data?.telefone || "",
                  }}
                  textoBotao="Salvar ficha e continuar"
                  // A confirmação entra no lugar da ficha, que é bem maior: sem isto a cliente
                  // ficaria olhando para o rodapé.
                  onSalvo={() => window.scrollTo({ top: 0, behavior: "instant" })}
                />
              </div>
            )}
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => void ir({ passo: 2 })}
            >
              Voltar
            </Button>
          </section>
        )}

        {/* ETAPA 5 */}
        {etapa === 5 && !carregandoConta && servico && data && hora && (
          <section className="etapa-surge space-y-6">
            <h2 className="text-3xl font-medium text-primary">Revise e confirme</h2>
            <Resumo
              servico={servico.nome}
              tipo={tipo}
              cor={cor}
              data={data}
              hora={hora}
              duracao={duracao}
            />
            {servico.mimo_incluso && tipo === "aplicacao" && <Mimo nome={servico.mimo_incluso} />}

            <div className="rounded-xl border border-border bg-card px-5 py-1">
              <Valores
                preco={preco}
                sinal={sinal}
                rotuloSinal={
                  valorCredito !== null
                    ? "Sinal coberto pelo seu crédito"
                    : `Sinal de ${politica.sinal} via Pix (agora)`
                }
              />
            </div>

            {valorCredito !== null ? (
              <p className="rounded-xl border border-gold/50 bg-gold-soft/30 p-4 text-sm text-foreground/85">
                Você tem um crédito de {formatBRL(valorCredito)} do sinal anterior. Ele será usado
                nesta remarcação e o horário já fica confirmado, sem novo Pix. O crédito vale para
                uma única remarcação.
              </p>
            ) : (
              <p className="rounded-xl border border-border bg-secondary/60 p-4 text-sm text-foreground/85">
                Após confirmar, você terá <strong>{politica.prazo}</strong> para pagar o sinal por
                Pix e enviar o comprovante pelo WhatsApp. Sem a confirmação nesse prazo, o horário
                volta a ficar disponível.
              </p>
            )}

            {reagendamentoBloqueado && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-card p-4 text-sm text-destructive"
              >
                Faltam menos de 24 horas para o atendimento que você quer reagendar. Fale com a
                Ruthe pelo WhatsApp.
              </p>
            )}

            {limitePendentes && !reservando && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-card p-4 text-sm text-destructive"
              >
                Você já tem {MAX_PENDENTES} agendamentos aguardando o sinal. Conclua o pagamento
                antes de marcar outro.{" "}
                <Link to="/minha-conta" className="underline underline-offset-4">
                  Ver meus agendamentos
                </Link>
              </p>
            )}
            {meus.isError && (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível conferir seus agendamentos.{" "}
                <button
                  type="button"
                  className="underline underline-offset-4"
                  onClick={() => void meus.refetch()}
                >
                  Tentar novamente
                </button>
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="obs">Observação para a Ruthe (opcional)</Label>
              <Textarea
                id="obs"
                maxLength={500}
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
            </div>

            <div className="flex items-start gap-3">
              <Checkbox
                id="politica"
                checked={aceitaPolitica}
                onCheckedChange={(v) => setAceitaPolitica(v === true)}
                className="mt-0.5"
              />
              <Label htmlFor="politica" className="text-sm font-normal leading-relaxed">
                Estou ciente de que o sinal não é reembolsado. Cancelando ou reagendando com 24h ou
                mais de antecedência, ele vira crédito para remarcar uma única vez em até 30 dias;
                com menos de 24h ou em caso de falta, o sinal é perdido.
              </Label>
            </div>

            <div className="flex justify-between gap-3">
              <Button
                variant="outline"
                className="rounded-full"
                onClick={() => void ir({ passo: 2 })}
              >
                Voltar
              </Button>
              <Button
                size="lg"
                className="rounded-full"
                disabled={!podeConfirmar}
                onClick={() => confirmar.mutate()}
              >
                {confirmar.isPending ? "Reservando…" : "Confirmar agendamento"}
              </Button>
            </div>
            {ocupados.isSuccess && !horaEscolhida && (
              <p role="alert" className="text-sm text-destructive">
                Este horário não está mais disponível.{" "}
                <Link to="/agendar" search={{ ...busca, passo: 2 }} className="underline">
                  Escolha outro horário
                </Link>
                .
              </p>
            )}
          </section>
        )}
      </div>

      <AlertDialog open={modalManutencao} onOpenChange={setModalManutencao}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl">
              Antes de agendar a manutenção
            </AlertDialogTitle>
            <AlertDialogDescription>
              Confirme que o seu caso atende aos três critérios abaixo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/85">
            {CRITERIOS_MANUTENCAO.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
          <div className="flex items-start gap-3 rounded-xl bg-secondary p-3">
            <Checkbox
              id="ciente-manut"
              checked={cienteManutencao}
              onCheckedChange={(v) => setCienteManutencao(v === true)}
              className="mt-0.5"
            />
            <Label htmlFor="ciente-manut" className="text-sm font-normal leading-relaxed">
              Li e confirmo que atendo aos critérios de manutenção.
            </Label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Prefiro aplicação</AlertDialogCancel>
            <AlertDialogAction
              disabled={!cienteManutencao}
              onClick={() =>
                void navigate({
                  to: ".",
                  search: ({ hora: _h, ...prev }) => ({ ...prev, tipo: "manutencao" as const }),
                  resetScroll: false,
                })
              }
            >
              Confirmar manutenção
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  );
}

function Opcao({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={ativo}
      onClick={onClick}
      className={cn(
        "min-h-11 cursor-pointer rounded-full border px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        ativo
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background text-primary hover:border-gold-deep",
      )}
    >
      {children}
    </button>
  );
}

function Turno({
  nome,
  horarios,
  escolhido,
  onEscolher,
}: {
  nome: string;
  horarios: readonly Horario[];
  escolhido: string | undefined;
  onEscolher: (hora: string) => void;
}) {
  if (horarios.length === 0) return null;
  return (
    <div>
      <p className="text-sm text-muted-foreground">{nome}</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {horarios.map((h) => (
          <button
            key={h.hora}
            type="button"
            role="radio"
            aria-checked={escolhido === h.hora}
            disabled={!h.disponivel}
            onClick={() => onEscolher(h.hora)}
            className={cn(
              "min-h-11 rounded-lg border text-sm font-medium tabular-nums transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
              escolhido === h.hora
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-primary",
              h.disponivel
                ? "cursor-pointer hover:border-gold-deep"
                : "cursor-not-allowed border-transparent bg-muted font-normal text-muted-foreground line-through",
            )}
          >
            {h.hora}
          </button>
        ))}
      </div>
    </div>
  );
}

function Valores({
  preco,
  sinal,
  rotuloSinal,
  duracao,
}: {
  preco: number;
  sinal: number;
  rotuloSinal: string;
  duracao?: string;
}) {
  const linhas = [
    ...(duracao ? [{ rotulo: "Tempo reservado", valor: duracao }] : []),
    { rotulo: "Valor do atendimento", valor: formatBRL(preco) },
    { rotulo: rotuloSinal, valor: formatBRL(sinal) },
    { rotulo: "Restante no estúdio, no dia", valor: formatBRL(restanteNoEstudio(preco, sinal)) },
  ];
  return (
    <dl className="divide-y divide-border text-sm">
      {linhas.map((l) => (
        <div key={l.rotulo} className="flex items-baseline justify-between gap-4 py-3">
          <dt className="text-muted-foreground">{l.rotulo}</dt>
          <dd className="whitespace-nowrap font-semibold tabular-nums text-primary">{l.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Mimo({ nome }: { nome: string }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-gold-soft/40 px-4 py-3 text-sm leading-relaxed text-primary">
      <Gift aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" />
      <span>
        <strong>{nome}</strong> incluso de mimo, sem custo e sem tempo extra.
      </span>
    </p>
  );
}

function Resumo(p: {
  servico: string;
  tipo: TipoAtendimento;
  cor: CorFio | null;
  data: string;
  hora: string;
  duracao: number;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="font-display text-3xl font-semibold text-primary">{p.servico}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {ROTULO_TIPO[p.tipo]}
        {p.cor ? `, ${FIOS_DA_COR[p.cor]}` : ""}. Tempo reservado: {formatDuracao(p.duracao)}
      </p>
      <p className="mt-3 font-medium text-primary first-letter:uppercase">
        {formatDataDia(p.data)} às {p.hora}
      </p>
    </div>
  );
}
