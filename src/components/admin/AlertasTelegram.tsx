import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { toast } from "sonner";

import { Carregando } from "@/components/AcessoRestrito";
import { LinhaPreferencia } from "@/components/PreferenciasNotificacao";
import { Button } from "@/components/ui/button";
import {
  getAlertasEstudio,
  salvarAlertasEstudio,
  testarTelegramAdmin,
} from "@/lib/notificacoes.functions";

const CHAVE = ["admin-alertas"];

export function AlertasTelegram() {
  const queryClient = useQueryClient();
  const alertas = useQuery({ queryKey: CHAVE, queryFn: () => getAlertasEstudio() });
  const salvar = useMutation({
    mutationFn: (p: { telegramAtivo: boolean; resumoAtivo: boolean }) =>
      salvarAlertasEstudio({ data: p }),
    onSuccess: () => toast.success("Preferência salva."),
    onError: () => toast.error("Não foi possível salvar. Tente novamente."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
  const testar = useMutation({
    mutationFn: () => testarTelegramAdmin(),
    onSuccess: (r) => {
      if (r === "enviado") toast.success("Alerta enviado. Confira o Telegram.");
      else if (r === "sem_configuracao")
        toast.error("Falta preencher os dados do bot do Telegram na Cloudflare.");
      else
        toast.error(
          "O Telegram recusou a mensagem. Confira o token e o Chat ID, e se o bot foi iniciado no celular.",
        );
    },
    onError: () => toast.error("Não foi possível enviar o teste. Tente novamente."),
  });

  return (
    <section className="max-w-lg rounded-2xl border border-border bg-card p-5">
      <h2 className="text-3xl font-medium text-primary">Alertas no iPhone</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Novos horários, cancelamentos e sinais perto de vencer chegam pelo Telegram, na tela
        bloqueada. Valem para todas as administradoras.
      </p>
      {alertas.isPending && <Carregando />}
      {alertas.isError && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Não foi possível carregar os alertas.{" "}
          <button type="button" className="underline" onClick={() => void alertas.refetch()}>
            Tentar novamente
          </button>
        </p>
      )}
      {alertas.data && (
        <Conteudo
          dados={alertas.data}
          atual={salvar.isPending ? salvar.variables : alertas.data}
          salvando={salvar.isPending}
          onSalvar={(p) => salvar.mutate(p)}
          testando={testar.isPending}
          onTestar={() => testar.mutate()}
        />
      )}
    </section>
  );
}

interface Escolhas {
  telegramAtivo: boolean;
  resumoAtivo: boolean;
}

function Conteudo({
  dados,
  atual,
  salvando,
  onSalvar,
  testando,
  onTestar,
}: {
  dados: { configurado: boolean; disponivel: boolean };
  atual: Escolhas;
  salvando: boolean;
  onSalvar: (p: Escolhas) => void;
  testando: boolean;
  onTestar: () => void;
}) {
  const { telegramAtivo, resumoAtivo } = atual;
  return (
    <>
      {(!dados.configurado || !dados.disponivel) && (
        <div className="mt-4 rounded-xl bg-secondary p-4 text-sm leading-relaxed text-foreground">
          <p className="font-semibold text-primary">Falta terminar a configuração do Telegram</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {!dados.disponivel && <li>Criar as tabelas de notificações no banco de dados.</li>}
            {!dados.configurado && <li>Preencher o token do bot e o Chat ID do Telegram.</li>}
          </ul>
        </div>
      )}
      <div className="mt-2 divide-y divide-border">
        <LinhaPreferencia
          id="alerta-telegram"
          titulo="Receber alertas no Telegram"
          texto="Desligado, os avisos continuam no sino do site."
          ligada={telegramAtivo}
          desativada={salvando || !dados.disponivel}
          onMudar={(v) => onSalvar({ telegramAtivo: v, resumoAtivo })}
        />
        <LinhaPreferencia
          id="alerta-resumo"
          titulo="Resumo do dia às 07h30"
          texto="De terça a sábado, quando houver atendimento."
          ligada={resumoAtivo}
          desativada={salvando || !dados.disponivel}
          onMudar={(v) => onSalvar({ telegramAtivo, resumoAtivo: v })}
        />
      </div>
      <Button
        variant="outline"
        className="mt-3 h-11 rounded-full"
        disabled={testando || !dados.configurado}
        onClick={onTestar}
      >
        <Send /> {testando ? "Enviando…" : "Enviar alerta de teste no Telegram"}
      </Button>
    </>
  );
}
