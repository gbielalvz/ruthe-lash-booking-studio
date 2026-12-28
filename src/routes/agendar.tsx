import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowLeft, ArrowRight, Check, Clock, Gift, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AnamneseForm } from "@/components/AnamneseForm";
import { CriarContaButton, EntrarButton } from "@/components/AuthButtons";
import { PageShell } from "@/components/PageShell";
import { FotoServico } from "@/components/ServicoCard";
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
  formatBRL,
  formatData,
  formatDataDia,
  formatDuracao,
  formatHora,
  gerarHorarios,
  hojeSP,
  JANELA_AGENDA_DIAS,
  paraInstante,
  podeCancelarOnline,
  restanteNoEstudio,
  ROTULO_COR,
  ROTULO_TIPO,
  somarDias,
  type TipoAtendimento,
} from "@/lib/agenda";
import { creditoDisponivel, fichaQuery, meusAgendamentosQuery, ocupadosQuery, perfilQuery } from "@/lib/cliente-queries";
import { catalogoQuery, temManutencao } from "@/lib/queries";
import { CRITERIOS_MANUTENCAO } from "@/lib/studio";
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
  head: () => ({
    meta: [
      { title: "Agendar horário | Ruthe Cristina — Lash Design" },
      { name: "description", content: "Escolha o procedimento, o dia e o horário e reserve seu atendimento com a Ruthe Cristina em Anápolis – GO." },
      { property: "og:title", content: "Agendar horário | Ruthe Cristina — Lash Design" },
      { property: "og:description", content: "Agendamento online de extensão de cílios e Lash Lifting." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Agendar,
});

const ETAPAS = ["Serviço", "Data e horário", "Sua conta", "Anamnese", "Confirmação"] as const;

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
  const tipo: TipoAtendimento = busca.tipo === "manutencao" && manutencaoDisponivel ? "manutencao" : "aplicacao";
  const cor: CorFio | null = servico?.tem_cor_marrom ? (busca.cor ?? null) : null;
  const duracao = servico ? (tipo === "manutencao" ? (servico.duracao_manutencao_min ?? servico.duracao_min) : servico.duracao_min) : 0;
  const preco = servico ? (tipo === "manutencao" ? (servico.preco_manutencao ?? servico.preco_aplicacao) : servico.preco_aplicacao) : 0;
  const passo1ok = !!servico && (!servico.tem_cor_marrom || cor !== null);

  const hoje = hojeSP();
  const dataMax = somarDias(hoje, JANELA_AGENDA_DIAS);
  const dataValida = !!busca.data && busca.data >= hoje && busca.data <= dataMax && ehDiaDeAtendimento(busca.data);
  const data = dataValida ? busca.data : undefined;

  const ocupados = useQuery(ocupadosQuery(passo1ok ? data : undefined));
  const horarios = data && ocupados.data ? gerarHorarios({ data, duracaoMin: duracao, ocupados: ocupados.data }) : [];
  const horaEscolhida = horarios.find((h) => h.hora === busca.hora && h.disponivel) ?? null;
  // Enquanto a disponibilidade carrega, mantém o horário já escolhido na URL.
  const hora = horaEscolhida?.hora ?? (ocupados.isPending && busca.hora ? busca.hora : undefined);
  const passo2ok = passo1ok && !!data && !!hora;

  const ficha = useQuery(fichaQuery(userId));
  const perfil = useQuery(perfilQuery(userId));
  const meus = useQuery(meusAgendamentosQuery(userId));

  const pedido = busca.passo ?? 1;
  let etapa: 1 | 2 | 3 | 4 | 5 = 1;
  if (pedido >= 2 && passo1ok) etapa = 2;
  if (pedido >= 3 && passo2ok) {
    if (!session) etapa = 3;
    else if (!ficha.data) etapa = 4;
    else etapa = 5;
  }
  const carregandoConta = pedido >= 3 && passo2ok && (sessaoPendente || (!!session && ficha.isPending));

  const [modalManutencao, setModalManutencao] = useState(false);
  const [cienteManutencao, setCienteManutencao] = useState(false);
  const [observacao, setObservacao] = useState("");
  const [aceitaPolitica, setAceitaPolitica] = useState(false);

  const reagendando = busca.reagendar ? (meus.data?.find((a) => a.id === busca.reagendar) ?? null) : null;
  const creditoAtual = creditoDisponivel(meus.data);
  // Ao reagendar um atendimento com sinal pago (e que não veio de crédito), o sinal vira crédito.
  const creditoDoReagendamento =
    reagendando && reagendando.sinal_pago && reagendando.credito_origem_id === null ? Number(reagendando.valor_sinal) : null;
  const valorCredito = creditoAtual ? Number(creditoAtual.valor_sinal) : creditoDoReagendamento;
  const sinal = valorCredito !== null ? Math.min(valorCredito, preco) : calcularSinal(preco, catalogo.config?.percentual_sinal ?? 25);
  const reagendamentoBloqueado =
    !!reagendando && !podeCancelarOnline(reagendando.inicio, reagendando.sinal_pago);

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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["meus-agendamentos"] }),
        queryClient.invalidateQueries({ queryKey: ["ocupados"] }),
      ]);
      await navigate({ to: "/agendamento/$id", params: { id } });
    },
    onError: async (e) => {
      toast.error(e.message);
      await queryClient.invalidateQueries({ queryKey: ["ocupados"] });
    },
  });

  const ir = (parcial: BuscaAgendar) => navigate({ to: ".", search: (prev) => ({ ...prev, ...parcial }), resetScroll: parcial.passo !== undefined });

  function escolherServico(id: string) {
    const { reagendar } = busca;
    void navigate({ to: ".", search: { servico: id, ...(reagendar ? { reagendar } : {}) }, resetScroll: false });
  }

  function escolherTipo(t: TipoAtendimento) {
    if (t === "manutencao") {
      setCienteManutencao(false);
      setModalManutencao(true);
    } else {
      void navigate({ to: ".", search: ({ hora: _h, ...prev }) => ({ ...prev, tipo: "aplicacao" as const }), resetScroll: false });
    }
  }

  const urlRetorno = router.buildLocation({ to: "/agendar", search: { ...busca, passo: 3 } }).href;

  return (
    <PageShell>
      <div className="bg-silk">
        <div className="mx-auto max-w-3xl px-4 pb-6 pt-10 text-center sm:px-6">
          <p className="text-xs font-medium uppercase tracking-[0.35em] text-gold-deep">Agendamento online</p>
          <h1 className="mt-2 text-4xl font-medium text-primary sm:text-5xl">
            {reagendando ? "Reagendar atendimento" : "Agende seu horário"}
          </h1>
          <ol className="mt-6 flex items-center justify-center gap-1.5 sm:gap-3" aria-label="Etapas do agendamento">
            {ETAPAS.map((nome, i) => {
              const n = i + 1;
              return (
                <li key={nome} className="flex items-center gap-1.5 sm:gap-3" aria-current={n === etapa ? "step" : undefined}>
                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold",
                      n < etapa && "border-gold bg-gold text-primary",
                      n === etapa && "border-primary bg-primary text-primary-foreground",
                      n > etapa && "border-border bg-card text-muted-foreground",
                    )}
                  >
                    {n < etapa ? <Check className="h-4 w-4" /> : n}
                  </span>
                  <span className={cn("hidden text-xs sm:inline", n === etapa ? "font-semibold text-primary" : "text-muted-foreground")}>
                    {nome}
                  </span>
                  {n < ETAPAS.length && <span className="h-px w-3 bg-border sm:w-6" />}
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm text-muted-foreground sm:hidden">
            Etapa {etapa} de 5: {ETAPAS[etapa - 1]}
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {reagendando && (
          <p className="mb-6 rounded-xl border border-gold/50 bg-gold-soft/30 p-4 text-sm text-foreground/85">
            Você está reagendando <strong>{reagendando.servico_nome}</strong> de {formatData(reagendando.inicio)} às{" "}
            {formatHora(reagendando.inicio)}. O horário antigo só é liberado quando você confirmar o novo.
          </p>
        )}

        {/* ETAPA 1 */}
        {etapa === 1 && (
          <section className="space-y-6">
            <h2 className="text-3xl font-medium text-primary">1. Escolha o procedimento</h2>
            <div role="radiogroup" aria-label="Procedimento" className="grid gap-3 sm:grid-cols-2">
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
                      "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border bg-card p-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                      ativo ? "border-gold ring-2 ring-gold" : "border-border hover:border-gold/60",
                    )}
                  >
                    <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                      <FotoServico servico={{ foto_url: s.foto_url, nome: "" }} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-display text-xl font-semibold text-primary">{s.nome}</span>
                      <span className="block text-sm text-muted-foreground">
                        {formatBRL(s.preco_aplicacao)} · {s.duracao_exibicao || formatDuracao(s.duracao_min)}
                      </span>
                      {s.mimo_incluso && <span className="block text-xs text-gold-deep">+ mimo: {s.mimo_incluso}</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            {servico && (
              <div className="space-y-5 rounded-2xl border border-border bg-card p-5">
                <div>
                  <p className="text-sm font-medium text-primary">Tipo de atendimento</p>
                  <div role="radiogroup" aria-label="Tipo de atendimento" className="mt-2 flex flex-wrap gap-2">
                    <Opcao ativo={tipo === "aplicacao"} onClick={() => escolherTipo("aplicacao")}>
                      Aplicação · {formatBRL(servico.preco_aplicacao)}
                    </Opcao>
                    {manutencaoDisponivel && (
                      <Opcao ativo={tipo === "manutencao"} onClick={() => escolherTipo("manutencao")}>
                        Manutenção · {formatBRL(servico.preco_manutencao ?? 0)}
                      </Opcao>
                    )}
                  </div>
                  {!manutencaoDisponivel && servico.retencao_texto && (
                    <p className="mt-2 text-xs text-muted-foreground">Esta técnica não possui manutenção. {servico.retencao_texto}.</p>
                  )}
                </div>
                {servico.tem_cor_marrom && (
                  <div>
                    <p className="text-sm font-medium text-primary">Cor dos fios</p>
                    <div role="radiogroup" aria-label="Cor dos fios" className="mt-2 flex gap-2">
                      {(["preto", "marrom"] as const).map((c) => (
                        <Opcao key={c} ativo={cor === c} onClick={() => void ir({ cor: c })}>
                          {ROTULO_COR[c]}
                        </Opcao>
                      ))}
                    </div>
                  </div>
                )}
                {servico.mimo_incluso && tipo === "aplicacao" && <Mimo nome={servico.mimo_incluso} />}
              </div>
            )}

            <div className="flex justify-end">
              <Button size="lg" className="rounded-full" disabled={!passo1ok} onClick={() => void ir({ passo: 2 })}>
                Escolher data e horário <ArrowRight />
              </Button>
            </div>
          </section>
        )}

        {/* ETAPA 2 */}
        {etapa === 2 && servico && (
          <section className="space-y-6">
            <h2 className="text-3xl font-medium text-primary">2. Escolha a data e o horário</h2>
            <p className="text-sm text-muted-foreground">
              {servico.nome} · {ROTULO_TIPO[tipo]}
              {cor ? ` · ${ROTULO_COR[cor]}` : ""} · reserva de {formatDuracao(duracao)} na agenda. Atendimento de terça a
              sábado, das 08h às 21h (horário de Brasília).
            </p>
            <div className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)]">
              <div className="mx-auto rounded-2xl border border-border bg-card p-2">
                <Calendar
                  mode="single"
                  locale={ptBR}
                  selected={data ? new Date(`${data}T12:00:00`) : undefined}
                  defaultMonth={data ? new Date(`${data}T12:00:00`) : new Date(`${hoje}T12:00:00`)}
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
                      search: ({ hora: _h, ...prev }) => ({ ...prev, data: format(d, "yyyy-MM-dd") }),
                      resetScroll: false,
                    });
                  }}
                  className="pointer-events-auto rounded-xl bg-card [--cell-size:2.5rem]"
                />
              </div>
              <div>
                {!data && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Escolha um dia no calendário para ver os horários livres.</p>}
                {data && (
                  <>
                    <p className="text-sm font-medium first-letter:uppercase text-primary">{formatDataDia(data)}</p>
                    {ocupados.isPending && (
                      <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Carregando horários…
                      </p>
                    )}
                    {ocupados.isError && (
                      <p role="alert" className="mt-4 text-sm text-destructive">
                        Não foi possível carregar os horários.{" "}
                        <button type="button" className="underline" onClick={() => void ocupados.refetch()}>
                          Tentar novamente
                        </button>
                      </p>
                    )}
                    {ocupados.isSuccess && horarios.every((h) => !h.disponivel) && (
                      <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                        Não há horários livres neste dia para este procedimento. Escolha outra data.
                      </p>
                    )}
                    {ocupados.isSuccess && horarios.some((h) => h.disponivel) && (
                      <div role="radiogroup" aria-label="Horário" className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {horarios.map((h) => (
                          <button
                            key={h.hora}
                            type="button"
                            role="radio"
                            aria-checked={hora === h.hora}
                            disabled={!h.disponivel}
                            onClick={() => void navigate({ to: ".", search: (prev) => ({ ...prev, hora: h.hora }), resetScroll: false })}
                            className={cn(
                              "rounded-xl border px-2 py-2.5 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                              hora === h.hora
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-primary hover:border-gold",
                              !h.disponivel && "cursor-not-allowed border-dashed bg-muted text-muted-foreground/60 line-through hover:border-border",
                            )}
                          >
                            {h.hora}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className="flex justify-between gap-3">
              <Button variant="outline" className="rounded-full" onClick={() => void ir({ passo: 1 })}>
                <ArrowLeft /> Voltar
              </Button>
              <Button size="lg" className="rounded-full" disabled={!passo2ok || !horaEscolhida} onClick={() => void ir({ passo: 3 })}>
                Continuar <ArrowRight />
              </Button>
            </div>
          </section>
        )}

        {carregandoConta && (
          <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </p>
        )}

        {/* ETAPA 3 */}
        {etapa === 3 && !carregandoConta && servico && data && hora && (
          <section className="space-y-6">
            <h2 className="text-3xl font-medium text-primary">3. Entre ou crie sua conta</h2>
            <Resumo servico={servico.nome} tipo={tipo} cor={cor} data={data} hora={hora} duracao={duracao} />
            <div className="rounded-2xl border border-border bg-card p-6 text-center">
              <p className="text-sm text-muted-foreground">
                Para reservar o horário e acompanhar seus agendamentos, entre com e-mail e senha ou com sua conta Google.
                Sua escolha de serviço e horário fica guardada.
              </p>
              <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <CriarContaButton callbackURL={urlRetorno} size="lg" className="rounded-full" />
                <EntrarButton callbackURL={urlRetorno} size="lg" variant="outline" className="rounded-full">
                  Já tenho conta
                </EntrarButton>
              </div>
            </div>
            <Button variant="outline" className="rounded-full" onClick={() => void ir({ passo: 2 })}>
              <ArrowLeft /> Voltar
            </Button>
          </section>
        )}

        {/* ETAPA 4 */}
        {etapa === 4 && !carregandoConta && userId && (
          <section className="space-y-6">
            <h2 className="text-3xl font-medium text-primary">4. Ficha de anamnese</h2>
            <p className="text-sm text-muted-foreground">
              Obrigatória no primeiro agendamento. Ela garante que o procedimento seja seguro para você e fica salva para
              as próximas visitas.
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
                />
              </div>
            )}
            <Button variant="outline" className="rounded-full" onClick={() => void ir({ passo: 2 })}>
              <ArrowLeft /> Voltar
            </Button>
          </section>
        )}

        {/* ETAPA 5 */}
        {etapa === 5 && !carregandoConta && servico && data && hora && (
          <section className="space-y-6">
            <h2 className="text-3xl font-medium text-primary">5. Revise e confirme</h2>
            <Resumo servico={servico.nome} tipo={tipo} cor={cor} data={data} hora={hora} duracao={duracao} />
            {servico.mimo_incluso && tipo === "aplicacao" && <Mimo nome={servico.mimo_incluso} />}

            <dl className="divide-y divide-border rounded-2xl border border-border bg-card text-sm">
              <div className="flex justify-between gap-4 p-4">
                <dt className="text-muted-foreground">Valor do atendimento</dt>
                <dd className="font-semibold text-primary">{formatBRL(preco)}</dd>
              </div>
              <div className="flex justify-between gap-4 p-4">
                <dt className="text-muted-foreground">
                  {valorCredito !== null ? "Sinal coberto pelo seu crédito" : `Sinal de ${catalogo.config?.percentual_sinal ?? 25}% via Pix (agora)`}
                </dt>
                <dd className="font-semibold text-gold-deep">{formatBRL(sinal)}</dd>
              </div>
              <div className="flex justify-between gap-4 p-4">
                <dt className="text-muted-foreground">Restante no estúdio, no dia</dt>
                <dd className="font-semibold text-primary">{formatBRL(restanteNoEstudio(preco, sinal))}</dd>
              </div>
            </dl>

            {valorCredito !== null ? (
              <p className="rounded-xl border border-gold/50 bg-gold-soft/30 p-4 text-sm text-foreground/85">
                Você tem um crédito de {formatBRL(valorCredito)} do sinal anterior. Ele será usado nesta remarcação e o
                horário já fica confirmado, sem novo Pix. O crédito vale para uma única remarcação.
              </p>
            ) : (
              <p className="rounded-xl border border-border bg-secondary/60 p-4 text-sm text-foreground/85">
                Após confirmar, você terá <strong>2 horas</strong> para pagar o sinal por Pix e enviar o comprovante pelo
                WhatsApp. Sem a confirmação nesse prazo, o horário volta a ficar disponível.
              </p>
            )}

            {reagendamentoBloqueado && (
              <p role="alert" className="rounded-xl border border-destructive/40 bg-card p-4 text-sm text-destructive">
                Faltam menos de 24 horas para o atendimento que você quer reagendar. Fale com a Ruthe pelo WhatsApp.
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="obs">Observação para a Ruthe (opcional)</Label>
              <Textarea id="obs" maxLength={500} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </div>

            <div className="flex items-start gap-3">
              <Checkbox id="politica" checked={aceitaPolitica} onCheckedChange={(v) => setAceitaPolitica(v === true)} className="mt-0.5" />
              <Label htmlFor="politica" className="text-sm font-normal leading-relaxed">
                Estou ciente de que o sinal não é reembolsado. Cancelando ou reagendando com mais de 24h de antecedência,
                ele vira crédito para remarcar uma única vez em até 30 dias; com menos de 24h ou em caso de falta, o
                sinal é perdido.
              </Label>
            </div>

            <div className="flex justify-between gap-3">
              <Button variant="outline" className="rounded-full" onClick={() => void ir({ passo: 2 })}>
                <ArrowLeft /> Voltar
              </Button>
              <Button
                size="lg"
                className="rounded-full"
                disabled={!aceitaPolitica || confirmar.isPending || !horaEscolhida || reagendamentoBloqueado}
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
            <AlertDialogTitle className="font-display text-2xl">Antes de agendar a manutenção</AlertDialogTitle>
            <AlertDialogDescription>Confirme que o seu caso atende aos três critérios abaixo.</AlertDialogDescription>
          </AlertDialogHeader>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/85">
            {CRITERIOS_MANUTENCAO.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
          <div className="flex items-start gap-3 rounded-xl bg-secondary p-3">
            <Checkbox id="ciente-manut" checked={cienteManutencao} onCheckedChange={(v) => setCienteManutencao(v === true)} className="mt-0.5" />
            <Label htmlFor="ciente-manut" className="text-sm font-normal leading-relaxed">
              Li e confirmo que atendo aos critérios de manutenção.
            </Label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Prefiro aplicação</AlertDialogCancel>
            <AlertDialogAction
              disabled={!cienteManutencao}
              onClick={() =>
                void navigate({ to: ".", search: ({ hora: _h, ...prev }) => ({ ...prev, tipo: "manutencao" as const }), resetScroll: false })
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

function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={ativo}
      onClick={onClick}
      className={cn(
        "rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        ativo ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-primary hover:border-gold",
      )}
    >
      {children}
    </button>
  );
}

function Mimo({ nome }: { nome: string }) {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-gold/50 bg-gold-soft/40 px-4 py-3 text-sm text-primary">
      <Gift className="h-4 w-4 shrink-0 text-gold-deep" />
      <span>
        Mimo especial incluso: <strong>{nome}</strong> — sem custo e sem tempo extra.
      </span>
    </p>
  );
}

function Resumo(p: { servico: string; tipo: TipoAtendimento; cor: CorFio | null; data: string; hora: string; duracao: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="font-display text-2xl font-semibold text-primary">{p.servico}</p>
      <p className="text-sm text-muted-foreground">
        {ROTULO_TIPO[p.tipo]}
        {p.cor ? ` · Fios ${ROTULO_COR[p.cor].toLowerCase()}` : ""}
      </p>
      <p className="mt-3 flex items-center gap-2 text-sm first-letter:uppercase text-primary">
        <Clock className="h-4 w-4 text-gold-deep" /> {formatDataDia(p.data)} às {p.hora} · {formatDuracao(p.duracao)}
      </p>
    </div>
  );
}
