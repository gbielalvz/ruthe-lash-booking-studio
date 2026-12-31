import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, Gift, Hourglass, MessageCircle, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Carregando, PedirLogin } from "@/components/AcessoRestrito";
import { OrientacoesPre } from "@/components/GuiaCliente";
import { PageShell } from "@/components/PageShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import {
  type CorFio,
  FIOS_DA_COR,
  formatBRL,
  formatData,
  formatHora,
  mensagemComprovante,
  restanteNoEstudio,
  ROTULO_TIPO,
  type TipoAtendimento,
} from "@/lib/agenda";
import { agendamentoQuery, perfilQuery } from "@/lib/cliente-queries";
import { getDadosPixAgendamento } from "@/lib/pix.functions";
import { politicaDoAgendamento } from "@/lib/politica";
import { catalogoQuery } from "@/lib/queries";
import { linkWhatsApp, STUDIO } from "@/lib/studio";

export const Route = createFileRoute("/agendamento/$id")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogoQuery),
  head: () => ({
    meta: [
      { title: "Seu agendamento | Ruthe Cristina — Lash Design" },
      {
        name: "description",
        content:
          "Resumo do agendamento, pagamento do sinal via Pix e orientações para o atendimento.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Seu agendamento | Ruthe Cristina — Lash Design" },
      { property: "og:description", content: "Resumo do agendamento e pagamento do sinal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PaginaAgendamento,
});

function useAgora(ativo: boolean) {
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    setAgora(Date.now());
    if (!ativo) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ativo]);
  return agora;
}

function PaginaAgendamento() {
  const { id } = Route.useParams();
  const { data: catalogo } = useSuspenseQuery(catalogoQuery);
  const { data: session, isPending } = lovable.auth.useSession();
  const userId = session?.user.id;
  const consulta = useQuery({
    ...agendamentoQuery(id, userId),
    refetchInterval: (q) => (q.state.data?.status === "pendente" ? 30_000 : false),
  });
  const perfil = useQuery(perfilQuery(userId));
  const a = consulta.data;
  const agora = useAgora(a?.status === "pendente");
  // A chave só sai do servidor para a dona de um agendamento pendente dentro do prazo.
  const pix = useQuery({
    queryKey: ["pix-agendamento", id, userId],
    enabled: !!userId && a?.status === "pendente",
    queryFn: () => getDadosPixAgendamento({ data: { agendamentoId: id } }),
  });

  if (isPending)
    return (
      <PageShell>
        <Carregando />
      </PageShell>
    );
  if (!session) {
    return (
      <PageShell>
        <PedirLogin
          callbackURL={`/agendamento/${id}`}
          titulo="Seu agendamento"
          texto="Entre na sua conta para ver os detalhes do agendamento."
        />
      </PageShell>
    );
  }
  if (consulta.isPending)
    return (
      <PageShell>
        <Carregando />
      </PageShell>
    );
  if (consulta.isError || !a) {
    return (
      <PageShell>
        <div className="mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="text-4xl font-medium text-primary">Agendamento não encontrado</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {consulta.isError
              ? "Não foi possível carregar este agendamento agora."
              : "Ele não existe ou pertence a outra conta."}
          </p>
          <Button asChild className="mt-6 rounded-full">
            <Link to="/minha-conta">Ver meus agendamentos</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const preco = Number(a.preco_total);
  const sinal = Number(a.valor_sinal);
  const restanteMs = a.expira_em && agora !== null ? new Date(a.expira_em).getTime() - agora : null;
  const expirou = a.status === "pendente" && restanteMs !== null && restanteMs <= 0;
  const pendente = a.status === "pendente" && !expirou;
  const nome = perfil.data?.nome || session.user.name || "";
  const politica = politicaDoAgendamento(a, catalogo.config);
  const dadosPix = pix.data ?? null;
  const mensagem = mensagemComprovante({
    nome,
    servico: a.servico_nome,
    tipo: a.tipo as TipoAtendimento,
    cor: a.cor_fio as CorFio | null,
    inicioISO: a.inicio,
    sinal,
    percentual: politica.sinal,
  });

  async function copiarChave() {
    if (!dadosPix) return;
    try {
      await navigator.clipboard.writeText(dadosPix.chave_pix);
      toast.success("Chave Pix copiada.");
    } catch {
      toast.error("Não foi possível copiar. Selecione a chave e copie manualmente.");
    }
  }

  return (
    // Com o sinal pendente a página já tem o botão do comprovante, e o flutuante cobria os valores.
    <PageShell fab={!pendente}>
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-10 sm:px-6">
        <header className="text-center">
          {a.status === "confirmado" || a.status === "concluido" ? (
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
          ) : pendente ? (
            <Hourglass className="mx-auto h-12 w-12 text-gold" />
          ) : (
            <XCircle className="mx-auto h-12 w-12 text-muted-foreground" />
          )}
          <h1 className="mt-3 text-4xl font-medium text-primary sm:text-5xl">
            {a.status === "confirmado" && "Horário confirmado!"}
            {a.status === "concluido" && "Atendimento concluído"}
            {pendente && "Falta só o sinal"}
            {expirou && "O prazo do sinal terminou"}
            {a.status === "cancelado" &&
              (a.motivo_cancelamento === "expirado"
                ? "O prazo do sinal terminou"
                : "Agendamento cancelado")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {pendente &&
              `Seu horário está reservado por ${politica.prazo}. Pague o sinal via Pix e envie o comprovante para a Ruthe confirmar.`}
            {a.status === "confirmado" && "A Ruthe confirmou o seu sinal. Te esperamos no estúdio!"}
            {(expirou || (a.status === "cancelado" && a.motivo_cancelamento === "expirado")) &&
              `O sinal não foi confirmado em ${politica.prazo} e o horário voltou a ficar disponível. Se você já pagou, envie o comprovante pelo WhatsApp.`}
          </p>
        </header>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <h2 className="wrap-break-word text-3xl font-medium leading-tight text-primary">
                {a.servico_nome}
              </h2>
              <p className="text-sm text-muted-foreground">
                {ROTULO_TIPO[a.tipo as TipoAtendimento]}
                {a.cor_fio ? `, ${FIOS_DA_COR[a.cor_fio as CorFio]}` : ""}
              </p>
            </div>
            <StatusBadge
              agendamento={expirou ? { status: "cancelado", motivo_cancelamento: "expirado" } : a}
            />
          </div>
          <p className="mt-4 text-sm first-letter:uppercase text-primary">
            {formatData(a.inicio)}, das {formatHora(a.inicio)} às {formatHora(a.fim)}
          </p>
          <p className="text-sm text-muted-foreground">
            {STUDIO.endereco}, {STUDIO.bairro}
          </p>
          {a.mimo_incluso && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-gold/50 bg-gold-soft/40 px-4 py-3 text-sm text-primary">
              <Gift className="h-4 w-4 shrink-0 text-gold-deep" /> Mimo especial incluso:{" "}
              <strong>{a.mimo_incluso}</strong>
            </p>
          )}
          <dl className="mt-4 divide-y divide-border border-t border-border text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">Valor do atendimento</dt>
              <dd className="font-semibold text-primary">{formatBRL(preco)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">
                Sinal{" "}
                {a.credito_origem_id
                  ? "(coberto por crédito)"
                  : a.sinal_pago
                    ? "(pago)"
                    : `(${politica.sinal})`}
              </dt>
              <dd className="font-semibold text-gold-deep">{formatBRL(sinal)}</dd>
            </div>
            <div className="flex justify-between gap-4 pt-3">
              <dt className="text-muted-foreground">Restante no estúdio, no dia</dt>
              <dd className="font-semibold text-primary">
                {formatBRL(restanteNoEstudio(preco, sinal))}
              </dd>
            </div>
          </dl>
        </section>

        {pendente && (
          <section
            className="rounded-2xl border-2 border-gold bg-card p-5 sm:p-6"
            aria-labelledby="pix-titulo"
          >
            <h2 id="pix-titulo" className="text-3xl font-medium text-primary">
              Pague o sinal por Pix
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Valor exato do sinal ({politica.sinal} do atendimento):
            </p>
            <p
              className="mt-1 font-display text-5xl font-semibold text-primary"
              data-testid="valor-sinal"
            >
              {formatBRL(sinal)}
            </p>
            {pix.isPending && <Carregando texto="Carregando a chave Pix…" />}
            {(pix.isError || (pix.isSuccess && !dadosPix)) && (
              <p role="alert" className="mt-4 rounded-xl bg-secondary p-4 text-sm text-destructive">
                Não foi possível carregar a chave Pix.{" "}
                <button
                  type="button"
                  className="underline underline-offset-4"
                  onClick={() => void pix.refetch()}
                >
                  Tentar novamente
                </button>
              </p>
            )}
            {dadosPix && (
              <div className="mt-5 rounded-xl bg-secondary p-4 sm:p-5">
                <p className="text-sm text-muted-foreground">
                  Chave Pix ({dadosPix.tipo_chave_pix})
                </p>
                <p
                  className="mt-1 select-all break-all text-xl font-semibold tabular-nums text-primary"
                  data-testid="chave-pix"
                >
                  {dadosPix.chave_pix}
                </p>
                {dadosPix.favorecido && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Favorecido: {dadosPix.favorecido}
                  </p>
                )}
                <Button
                  variant="outline"
                  className="mt-4 h-11 w-full rounded-full sm:w-auto"
                  onClick={() => void copiarChave()}
                >
                  <Copy /> Copiar chave
                </Button>
              </div>
            )}
            {restanteMs !== null && (
              <p className="mt-4 text-sm text-primary" aria-live="off">
                Tempo restante para pagar:{" "}
                <strong className="tabular-nums">{formatarContagem(restanteMs)}</strong>
              </p>
            )}
            <Button asChild size="lg" className="mt-4 w-full rounded-full px-4">
              <a href={linkWhatsApp(mensagem)} target="_blank" rel="noreferrer">
                <MessageCircle /> Enviar comprovante no WhatsApp
              </a>
            </Button>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              O agendamento fica pendente até a Ruthe confirmar o recebimento. O sinal é descontado
              do total no dia do atendimento e não é reembolsado; com 24h ou mais de antecedência,
              ele vira crédito para remarcar uma única vez em até 30 dias.
            </p>
          </section>
        )}

        {(expirou || a.status === "cancelado") && (
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild className="rounded-full">
              <Link to="/agendar">Agendar novo horário</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <a
                href={linkWhatsApp(
                  "Olá, Ruthe! Preciso de ajuda com meu agendamento feito pelo site.",
                )}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle /> Falar com a Ruthe
              </a>
            </Button>
          </div>
        )}

        {(pendente || a.status === "confirmado") && <OrientacoesPre />}

        <p className="text-center">
          <Link to="/minha-conta" className="text-sm text-primary underline underline-offset-4">
            Ver todos os meus agendamentos
          </Link>
        </p>
      </div>
    </PageShell>
  );
}

function formatarContagem(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, "0")}min ${String(s).padStart(2, "0")}s`;
}
