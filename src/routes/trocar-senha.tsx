import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { Carregando, PedirLogin } from "@/components/AcessoRestrito";
import { CampoSenha } from "@/components/CampoSenha";
import { SeloMonograma } from "@/components/Monograma";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useSessao } from "@/hooks/use-sessao";
import { supabase } from "@/integrations/supabase/client";
import { SENHA_MINIMA } from "@/lib/acesso";
import { textoDoErroDeAcesso } from "@/lib/erros";

export const Route = createFileRoute("/trocar-senha")({
  head: () => ({
    meta: [
      { title: "Trocar senha | Ruthe Cristina — Lash Design" },
      { name: "description", content: "Escolha uma senha nova para a sua conta." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TrocarSenha,
});

/** Serve a quem já está conectada e a quem chega pelo e-mail de recuperação, que já traz a sessão. */
function TrocarSenha() {
  const { data: sessao, isPending } = useSessao();
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const salvar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Senha trocada.");
      await navigate({ to: "/minha-conta", replace: true });
    },
  });

  if (isPending) {
    return (
      <PageShell>
        <Carregando />
      </PageShell>
    );
  }
  if (!sessao) {
    return (
      <PageShell>
        <PedirLogin
          callbackURL="/trocar-senha"
          titulo="O link venceu"
          texto="Entre na sua conta para trocar a senha. Se esqueceu a atual, peça um novo e-mail na tela de entrada."
        />
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
        <div className="rounded-2xl border border-border bg-card px-5 py-8 shadow-soft sm:px-10 sm:py-10">
          <SeloMonograma className="w-20" />
          <h1 className="mt-5 text-4xl font-medium leading-tight text-primary">
            Escolha uma senha nova
          </h1>
          <p className="mt-3 break-words leading-relaxed text-foreground/85">
            Conta de {sessao.user.email}.
          </p>
          <form
            className="mt-6 grid gap-5"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (!salvar.isPending) salvar.mutate();
            }}
          >
            <input
              type="email"
              name="email"
              autoComplete="username"
              value={sessao.user.email}
              readOnly
              hidden
            />
            <CampoSenha
              id="senha-nova"
              name="new-password"
              rotulo="Senha nova"
              ajuda={`Pelo menos ${SENHA_MINIMA} caracteres.`}
              autoComplete="new-password"
              minLength={SENHA_MINIMA}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
            {salvar.error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {textoDoErroDeAcesso(salvar.error)}
              </p>
            )}
            <Button
              type="submit"
              className="h-12 w-full rounded-full text-base"
              disabled={salvar.isPending}
            >
              {salvar.isPending ? "Salvando…" : "Salvar senha"}
            </Button>
          </form>
        </div>
      </div>
    </PageShell>
  );
}
