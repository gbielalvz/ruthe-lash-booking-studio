import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { AlertTriangle, CalendarPlus, MessageCircle, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Carregando, PedirLogin } from "@/components/AcessoRestrito";
import { AnamneseForm, lerDados, lerRespostas, PERGUNTAS } from "@/components/AnamneseForm";
import { GerenciarContaButton, SairButton } from "@/components/AuthButtons";
import { CuidadosPos, OrientacoesPre } from "@/components/GuiaCliente";
import { PageShell } from "@/components/PageShell";
import { PreferenciasNotificacao } from "@/components/PreferenciasNotificacao";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useIsAdmin } from "@/hooks/use-admin";
import { supabase } from "@/integrations/supabase/client";
import {
  type CorFio,
  FIOS_DA_COR,
  formatBRL,
  formatData,
  formatHora,
  podeCancelarOnline,
  restanteNoEstudio,
  ROTULO_TIPO,
  type TipoAtendimento,
} from "@/lib/agenda";
import {
  type Agendamento,
  creditoDisponivel,
  fichaQuery,
  meusAgendamentosQuery,
} from "@/lib/cliente-queries";
import { textoDoErro } from "@/lib/erros";
import { notificarCancelamento } from "@/lib/notificacoes.functions";
import { linkWhatsApp } from "@/lib/studio";

export const Route = createFileRoute("/minha-conta")({
  head: () => ({
    meta: [
      { title: "Minha conta | Ruthe Cristina — Lash Design" },
      {
        name: "description",
        content: "Seus agendamentos, ficha de anamnese e cuidados pós-procedimento.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Minha conta | Ruthe Cristina — Lash Design" },
      { property: "og:description", content: "Seus agendamentos e cuidados pós-procedimento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MinhaConta,
});

function MinhaConta() {
  const { session, isAdmin, carregando } = useIsAdmin();
  const navigate = Route.useNavigate();
  // A Ruthe não agenda: a conta dela é o painel.
  useEffect(() => {
    if (isAdmin) void navigate({ to: "/admin", replace: true });
  }, [isAdmin, navigate]);
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const agendamentos = useQuery(meusAgendamentosQuery(userId));
  const ficha = useQuery(fichaQuery(userId));
  // O aviso de cuidados aponta para o guia; espera a página carregar para descer até ele.
  const { hash } = useLocation();
  const pronto = agendamentos.isFetched && ficha.isFetched;
  useEffect(() => {
    if (pronto && hash === "cuidados-pos") document.getElementById(hash)?.scrollIntoView();
  }, [pronto, hash]);
  const [cancelando, setCancelando] = useState<Agendamento | null>(null);
  const [editandoFicha, setEditandoFicha] = useState(false);

  const cancelar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancelar_agendamento", { p_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async (_d, id) => {
      toast.success("Agendamento cancelado.");
      // Em segundo plano; se falhar, a rotina programada recupera.
      void notificarCancelamento({ data: { agendamentoId: id } }).catch(() => undefined);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["meus-agendamentos"] }),
        queryClient.invalidateQueries({ queryKey: ["agendamento"] }),
        queryClient.invalidateQueries({ queryKey: ["ocupados"] }),
      ]);
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  if (carregando || isAdmin)
    return (
      <PageShell>
        <Carregando />
      </PageShell>
    );
  if (!session || !userId) {
    return (
      <PageShell>
        <PedirLogin
          callbackURL="/minha-conta"
          titulo="Minha conta"
          texto="Entre para ver seus agendamentos, sua ficha de anamnese e o guia de cuidados."
        />
      </PageShell>
    );
  }

  const agora = new Date();
  const lista = agendamentos.data ?? [];
  const futuros = lista
    .filter(
      (a) =>
        (a.status === "pendente" || a.status === "confirmado") &&
        new Date(a.fim).getTime() >= agora.getTime(),
    )
    .sort((x, y) => x.inicio.localeCompare(y.inicio));
  const historico = lista.filter((a) => !futuros.includes(a));
  const credito = creditoDisponivel(lista, agora);
  const dados = lerDados(ficha.data?.dados_pessoais);
  const respostas = lerRespostas(ficha.data?.respostas_saude);
  const nome = dados.nome || session.user.name || session.user.email || "";

  return (
    <PageShell>
      <div className="bg-silk">
        <div className="mx-auto grid max-w-4xl grid-cols-1 items-end gap-4 px-4 py-10 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-4xl font-medium text-primary sm:text-5xl">
              {nome ? `Olá, ${nome.split(" ")[0]}` : "Minha conta"}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild className="rounded-full">
              <Link to="/agendar">
                <CalendarPlus /> Novo agendamento
              </Link>
            </Button>
            <GerenciarContaButton />
            <SairButton />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 sm:px-6">
        {credito && credito.credito_expira_em && (
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border border-gold bg-gold-soft/30 p-5">
            <Ticket className="h-6 w-6 text-gold-deep" />
            <div className="text-sm text-foreground/85">
              <p className="font-semibold text-primary">
                Você tem um crédito de {formatBRL(Number(credito.valor_sinal))}
              </p>
              <p>
                É o sinal do atendimento cancelado. Use para remarcar uma única vez até{" "}
                {formatData(credito.credito_expira_em, "curta")}. Ele entra automaticamente no
                próximo agendamento.
              </p>
            </div>
          </div>
        )}

        <section>
          <h2 className="text-3xl font-medium text-primary">Próximos agendamentos</h2>
          {agendamentos.isPending && <Carregando />}
          {agendamentos.isError && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              Não foi possível carregar seus agendamentos.{" "}
              <button
                type="button"
                className="underline"
                onClick={() => void agendamentos.refetch()}
              >
                Tentar novamente
              </button>
            </p>
          )}
          {agendamentos.isSuccess && futuros.length === 0 && (
            <div className="mt-4 rounded-2xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">Você ainda não tem horários marcados.</p>
              <Button asChild className="mt-4 rounded-full">
                <Link to="/agendar">Agendar meu horário</Link>
              </Button>
            </div>
          )}
          <ul className="mt-4 space-y-4">
            {futuros.map((a) => {
              const online = podeCancelarOnline(a.inicio, a.sinal_pago, agora);
              return (
                <li key={a.id} className="rounded-2xl border border-border bg-card p-5">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <div className="min-w-0">
                      <h3 className="wrap-break-word text-2xl font-medium leading-tight text-primary">
                        {a.servico_nome}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {ROTULO_TIPO[a.tipo as TipoAtendimento]}
                        {a.cor_fio ? `, ${FIOS_DA_COR[a.cor_fio as CorFio]}` : ""}
                        {a.mimo_incluso ? `, com ${a.mimo_incluso} de mimo` : ""}
                      </p>
                    </div>
                    <StatusBadge agendamento={a} />
                  </div>
                  <p className="mt-3 text-sm first-letter:uppercase text-primary">
                    {formatData(a.inicio)}, das {formatHora(a.inicio)} às {formatHora(a.fim)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Total de {formatBRL(Number(a.preco_total))}: sinal de{" "}
                    {formatBRL(Number(a.valor_sinal))} e{" "}
                    {formatBRL(restanteNoEstudio(Number(a.preco_total), Number(a.valor_sinal)))} no
                    dia
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {a.status === "pendente" && (
                      <Button asChild size="sm" className="rounded-full">
                        <Link to="/agendamento/$id" params={{ id: a.id }}>
                          Pagar sinal via Pix
                        </Link>
                      </Button>
                    )}
                    {a.status === "confirmado" && (
                      <Button asChild size="sm" variant="outline" className="rounded-full">
                        <Link to="/agendamento/$id" params={{ id: a.id }}>
                          Ver detalhes
                        </Link>
                      </Button>
                    )}
                    {online ? (
                      <>
                        <Button asChild size="sm" variant="outline" className="rounded-full">
                          <Link to="/agendar" search={{ reagendar: a.id, servico: a.servico_id }}>
                            Reagendar
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="rounded-full text-destructive hover:text-destructive"
                          onClick={() => setCancelando(a)}
                        >
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <Button asChild size="sm" variant="outline" className="rounded-full">
                        <a
                          href={linkWhatsApp(
                            `Olá, Ruthe! Preciso falar sobre meu horário de ${a.servico_nome} em ${formatData(a.inicio)} às ${formatHora(a.inicio)}.`,
                          )}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle /> Falar com a Ruthe no WhatsApp
                        </a>
                      </Button>
                    )}
                  </div>
                  {!online && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Faltam menos de 24 horas: cancelamentos e remarcações são feitos direto com a
                      Ruthe, e o sinal não é reembolsado.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="text-3xl font-medium text-primary">Ficha de anamnese</h2>
            {ficha.data && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setEditandoFicha(true)}
              >
                Atualizar ficha
              </Button>
            )}
          </div>
          {ficha.isPending && <Carregando />}
          {ficha.isError && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              Não foi possível carregar sua ficha.
            </p>
          )}
          {ficha.isSuccess && !ficha.data && (
            <div className="mt-4 rounded-2xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">
                Você ainda não preencheu a ficha. Ela é obrigatória antes do primeiro agendamento.
              </p>
              <Button className="mt-4 rounded-full" onClick={() => setEditandoFicha(true)}>
                Preencher ficha
              </Button>
            </div>
          )}
          {ficha.data && (
            <div className="mt-4 rounded-2xl border border-border bg-card p-5 text-sm">
              <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                <Item rotulo="Nome" valor={dados.nome} />
                <Item
                  rotulo="Nascimento"
                  valor={
                    dados.nascimento
                      ? formatData(`${dados.nascimento}T12:00:00-03:00`, "curta")
                      : ""
                  }
                />
                <Item rotulo="Telefone" valor={dados.telefone} />
                <Item rotulo="E-mail" valor={dados.email} />
                <Item rotulo="CPF" valor={dados.cpf} />
                <Item rotulo="Profissão" valor={dados.profissao} />
                <Item rotulo="Endereço" valor={dados.endereco} className="sm:col-span-2" />
              </dl>
              <ul className="mt-4 space-y-1.5 border-t border-border pt-4">
                {PERGUNTAS.map((p) => {
                  const r = respostas[p.chave];
                  return (
                    <li key={p.chave} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                      <span className="text-muted-foreground">{p.texto}</span>
                      <span className="font-medium text-primary">
                        {r?.resposta ? "Sim" : "Não"}
                        {r?.resposta && r.detalhe ? `: ${r.detalhe}` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {respostas.outras_informacoes && (
                <p className="mt-3 text-muted-foreground">
                  Outras informações: {respostas.outras_informacoes}
                </p>
              )}
              <p className="mt-4 border-t border-border pt-4 text-xs text-muted-foreground">
                Uso de imagem: {ficha.data.autoriza_imagem ? "autorizado" : "não autorizado"}.
                Assinada em {formatData(ficha.data.assinado_em, "curta")}
              </p>
              {ficha.data.possui_alerta && (
                <p className="mt-3 flex items-center gap-2 text-xs text-destructive">
                  <AlertTriangle className="h-4 w-4" /> Há respostas que pedem atenção. A Ruthe vai
                  avaliar com você antes do procedimento.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-3xl font-medium text-primary">Guia da cliente</h2>
          <OrientacoesPre />
          <div id="cuidados-pos" className="scroll-mt-24">
            <CuidadosPos />
          </div>
        </section>

        <PreferenciasNotificacao userId={userId} />

        {historico.length > 0 && (
          <section>
            <h2 className="text-3xl font-medium text-primary">Histórico</h2>
            <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
              {historico.map((a) => (
                <li
                  key={a.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-primary">
                      {a.servico_nome} ({ROTULO_TIPO[a.tipo as TipoAtendimento].toLowerCase()})
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatData(a.inicio, "curta")} às {formatHora(a.inicio)},{" "}
                      {formatBRL(Number(a.preco_total))}
                    </p>
                  </div>
                  <StatusBadge agendamento={a} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <AlertDialog open={cancelando !== null} onOpenChange={(o) => !o && setCancelando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl">
              Cancelar este agendamento?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {cancelando &&
                (cancelando.sinal_pago
                  ? cancelando.credito_origem_id
                    ? "Este horário foi marcado com um crédito de sinal, que só vale para uma remarcação. Ao cancelar, o sinal é perdido."
                    : `O sinal de ${formatBRL(Number(cancelando.valor_sinal))} não é devolvido, mas vira crédito para você remarcar uma única vez em até 30 dias.`
                  : "O sinal ainda não foi confirmado, então o horário será apenas liberado.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter horário</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (cancelando) cancelar.mutate(cancelando.id);
                setCancelando(null);
              }}
            >
              Cancelar agendamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={editandoFicha} onOpenChange={setEditandoFicha}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl">Ficha de anamnese</DialogTitle>
            <DialogDescription>
              Mantenha suas informações atualizadas antes de cada atendimento.
            </DialogDescription>
          </DialogHeader>
          <AnamneseForm
            userId={userId}
            inicial={ficha.data ?? null}
            sugestao={{ nome: session.user.name ?? "", email: session.user.email ?? "" }}
            onSalvo={() => setEditandoFicha(false)}
          />
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}

function Item({ rotulo, valor, className }: { rotulo: string; valor: string; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="text-primary">{valor || "—"}</dd>
    </div>
  );
}
