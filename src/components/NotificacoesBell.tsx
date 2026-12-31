import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CHAVE_AGENDA } from "@/lib/admin";
import { textoDoErro } from "@/lib/erros";
import { formatQuando, linkInterno } from "@/lib/notificacoes";
import type { Notificacao } from "@/lib/notificacoes-db";
import { escutarNotificacoes, marcarComoLida, notificacoesQuery } from "@/lib/notificacoes-queries";
import { cn } from "@/lib/utils";

export function NotificacoesBell({ userId }: { userId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const caixa = useQuery(notificacoesQuery(userId));
  const disponivel = !!caixa.data;

  const ler = useMutation({
    mutationFn: (id?: string) => marcarComoLida(userId, id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["notificacoes", userId] }),
  });
  const { mutate: marcar } = ler;

  useEffect(() => {
    if (!disponivel) return;
    return escutarNotificacoes(userId, (n) => {
      void queryClient.invalidateQueries({ queryKey: ["notificacoes", userId] });
      // O aviso conta que um horário mudou: a tela aberta acompanha sem esperar.
      for (const chave of [CHAVE_AGENDA, "meus-agendamentos", "agendamento"])
        void queryClient.invalidateQueries({ queryKey: [chave] });
      const link = linkInterno(n.link);
      toast(n.titulo, {
        id: n.id,
        description: n.mensagem,
        actionButtonStyle: {
          background: "var(--primary)",
          color: "var(--primary-foreground)",
          borderRadius: "999px",
        },
        // Sem "Ver" quando a pessoa já está na página do aviso.
        ...(link && link !== router.state.location.pathname
          ? {
              action: {
                label: "Ver",
                onClick: () => {
                  marcar(n.id);
                  router.history.push(link);
                },
              },
            }
          : {}),
      });
    });
  }, [disponivel, userId, queryClient, router, marcar]);

  if (!caixa.data) return null;
  const { itens, naoLidas } = caixa.data;

  function abrir(n: Notificacao) {
    if (!n.lida) marcar(n.id);
    const link = linkInterno(n.link);
    if (link) {
      setAberto(false);
      router.history.push(link);
    }
  }

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="relative h-10 w-10 rounded-full p-0"
          aria-label={
            naoLidas === 0
              ? "Notificações"
              : `Notificações, ${naoLidas} ${naoLidas === 1 ? "não lida" : "não lidas"}`
          }
        >
          <Bell />
          {naoLidas > 0 && (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-deep px-1 text-xs font-semibold tabular-nums text-primary-foreground"
            >
              {naoLidas > 9 ? "9+" : naoLidas}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={16}
        className="w-[min(23rem,calc(100vw-2rem))] rounded-xl p-0"
      >
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border px-4 py-2">
          <h2 className="font-display text-2xl font-semibold text-primary">Notificações</h2>
          {naoLidas > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full"
              disabled={ler.isPending}
              onClick={() =>
                ler.mutate(undefined, { onError: (e) => void toast.error(textoDoErro(e)) })
              }
            >
              Marcar todas como lidas
            </Button>
          )}
        </div>
        {itens.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            Nenhum aviso por enquanto. As novidades dos seus horários aparecem aqui.
          </p>
        ) : (
          <ul className="max-h-[min(26rem,65vh)] divide-y divide-border overflow-y-auto overscroll-contain">
            {itens.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => abrir(n)}
                  className={cn(
                    "block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    !n.lida && "bg-gold-soft/35",
                  )}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span
                      className={cn(
                        "min-w-0 text-sm text-primary",
                        n.lida ? "font-medium" : "font-semibold",
                      )}
                    >
                      {n.titulo}
                    </span>
                    {!n.lida && (
                      <span className="shrink-0 text-xs font-semibold text-gold-deep">Nova</span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-foreground/85">
                    {n.mensagem}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {formatQuando(n.created_at)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
