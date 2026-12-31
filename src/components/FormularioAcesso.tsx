import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { type FormEvent, type ReactNode, useState } from "react";
import { toast } from "sonner";

import { CampoSenha } from "@/components/CampoSenha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { googleLigadoQuery, SENHA_MINIMA } from "@/lib/acesso";
import { textoDoErroDeAcesso } from "@/lib/erros";

type Tela = "entrar" | "criar" | "recuperar" | "codigo";

const TITULOS: Record<Tela, string> = {
  entrar: "Entre na sua conta",
  criar: "Crie sua conta",
  recuperar: "Recupere sua senha",
  codigo: "Confira seu e-mail",
};

const BOTAO = "h-12 w-full rounded-full text-base";

/** Entrar, criar conta, confirmar o e-mail e recuperar a senha, sem sair do site. */
export function FormularioAcesso({
  inicial,
  voltar,
  aoRecuperar,
  aviso,
}: {
  inicial: "entrar" | "criar";
  /** Página de destino depois de entrar. Quem leva até lá é a rota, ao ver a sessão. */
  voltar: string;
  /** Avisa que a sessão que vai abrir é para trocar a senha. */
  aoRecuperar: () => void;
  aviso?: ReactNode;
}) {
  const router = useRouter();
  const google = useQuery(googleLigadoQuery);
  const [tela, setTela] = useState<Tela>(inicial);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [motivo, setMotivo] = useState<"cadastro" | "senha">("cadastro");

  const retorno = () =>
    `${window.location.origin}/entrar?${new URLSearchParams({ voltar }).toString()}`;
  const retornoSenha = () => `${window.location.origin}/trocar-senha`;

  const pedirCodigo = (para: "cadastro" | "senha") => {
    setMotivo(para);
    setCodigo("");
    setTela("codigo");
  };

  const enviar = useMutation({
    mutationFn: async (): Promise<void> => {
      if (tela === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error?.code === "email_not_confirmed") {
          const envio = await supabase.auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo: retorno() },
          });
          if (envio.error) throw envio.error;
          return pedirCodigo("cadastro");
        }
        if (error) throw error;
      } else if (tela === "criar") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { full_name: nome.trim() }, emailRedirectTo: retorno() },
        });
        if (error) throw error;
        // Para um e-mail que já tem conta, o Supabase responde sem nenhuma identidade.
        if (!data.session && data.user?.identities?.length === 0) {
          throw Object.assign(new Error("já existe"), { code: "user_already_exists" });
        }
        if (!data.session) pedirCodigo("cadastro");
      } else if (tela === "recuperar") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: retornoSenha(),
        });
        if (error) throw error;
        pedirCodigo("senha");
      } else {
        if (motivo === "senha") aoRecuperar();
        const { error } = await supabase.auth.verifyOtp({
          email,
          token: codigo,
          type: motivo === "senha" ? "recovery" : "email",
        });
        if (error) throw error;
        if (motivo === "senha") await router.navigate({ to: "/trocar-senha" });
      }
    },
  });

  const reenviar = useMutation({
    mutationFn: async () => {
      const { error } =
        motivo === "senha"
          ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: retornoSenha() })
          : await supabase.auth.resend({
              type: "signup",
              email,
              options: { emailRedirectTo: retorno() },
            });
      if (error) throw error;
    },
    onSuccess: () => toast.success("E-mail enviado de novo."),
    onError: (e) => toast.error(textoDoErroDeAcesso(e)),
  });

  const entrarComGoogle = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: retorno() },
      });
      if (error) throw error;
    },
  });

  const irPara = (proxima: Tela) => {
    enviar.reset();
    entrarComGoogle.reset();
    setSenha("");
    setTela(proxima);
  };
  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (!enviar.isPending) enviar.mutate();
  };

  const erro = enviar.error ?? entrarComGoogle.error;
  const rotulo: Record<Tela, string> = {
    entrar: "Entrar",
    criar: "Criar conta",
    recuperar: "Enviar código",
    codigo: "Confirmar",
  };
  const link = "font-medium text-primary underline underline-offset-4 hover:text-gold-deep";

  return (
    <>
      <h1 className="text-4xl font-medium leading-tight text-primary sm:text-5xl">
        {TITULOS[tela]}
      </h1>
      <p className="mt-3 leading-relaxed text-foreground/85" aria-live="polite">
        {tela === "entrar" && "Use o e-mail e a senha da sua conta."}
        {tela === "criar" && "Leva um minuto. Enviamos um e-mail para confirmar que ele é seu."}
        {tela === "recuperar" && "Enviamos um e-mail para você escolher uma senha nova."}
        {tela === "codigo" && (
          <>
            Enviamos um e-mail para <strong className="break-all">{email}</strong>. Digite o código
            que está nele ou toque no link. Se não achar, olhe no spam.
          </>
        )}
      </p>
      {aviso}

      <form className="mt-6 grid gap-5" onSubmit={aoEnviar}>
        {tela === "criar" && (
          <div className="grid gap-2">
            <Label htmlFor="acesso-nome">Seu nome</Label>
            <Input
              id="acesso-nome"
              name="name"
              autoComplete="name"
              required
              maxLength={120}
              pattern=".*\S.*"
              title="Escreva o seu nome"
              className="h-12 text-base md:text-base"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
        )}
        {tela !== "codigo" && (
          <div className="grid gap-2">
            <Label htmlFor="acesso-email">E-mail</Label>
            <Input
              id="acesso-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              className="h-12 text-base md:text-base"
              value={email}
              onChange={(e) => setEmail(e.target.value.trim())}
            />
          </div>
        )}
        {(tela === "entrar" || tela === "criar") && (
          <CampoSenha
            key={tela}
            id="acesso-senha"
            name="password"
            rotulo="Senha"
            autoComplete={tela === "criar" ? "new-password" : "current-password"}
            {...(tela === "criar"
              ? { minLength: SENHA_MINIMA, ajuda: `Pelo menos ${SENHA_MINIMA} caracteres.` }
              : {})}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        )}
        {tela === "codigo" && (
          <div className="grid gap-2">
            <Label htmlFor="acesso-codigo">Código do e-mail</Label>
            <Input
              id="acesso-codigo"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              pattern="\d{6,10}"
              title="O código tem só números"
              maxLength={10}
              className="h-12 text-center text-xl tracking-[0.3em] md:text-xl"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
            />
          </div>
        )}

        {erro && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {textoDoErroDeAcesso(erro)}
          </p>
        )}

        <Button type="submit" className={BOTAO} disabled={enviar.isPending}>
          {enviar.isPending ? "Aguarde…" : rotulo[tela]}
        </Button>

        {google.data && (tela === "entrar" || tela === "criar") && (
          <Button
            type="button"
            variant="outline"
            className={BOTAO}
            disabled={entrarComGoogle.isPending}
            onClick={() => entrarComGoogle.mutate()}
          >
            {entrarComGoogle.isPending ? "Abrindo…" : "Continuar com o Google"}
          </Button>
        )}
      </form>

      <div className="mt-6 grid gap-1 text-sm text-foreground/85">
        {tela === "entrar" && (
          <>
            <p>
              Primeira vez aqui?{" "}
              <button type="button" className={`${link} py-2`} onClick={() => irPara("criar")}>
                Criar conta
              </button>
            </p>
            <p>
              <button type="button" className={`${link} py-2`} onClick={() => irPara("recuperar")}>
                Esqueci a senha
              </button>
            </p>
          </>
        )}
        {(tela === "criar" || tela === "recuperar") && (
          <p>
            Já tem conta?{" "}
            <button type="button" className={`${link} py-2`} onClick={() => irPara("entrar")}>
              Entrar
            </button>
          </p>
        )}
        {tela === "codigo" && (
          <>
            <p>
              Não chegou?{" "}
              <button
                type="button"
                className={`${link} py-2`}
                disabled={reenviar.isPending}
                onClick={() => reenviar.mutate()}
              >
                {reenviar.isPending ? "Enviando…" : "Enviar de novo"}
              </button>
            </p>
            <p>
              <button
                type="button"
                className={`${link} py-2`}
                onClick={() => irPara(motivo === "senha" ? "recuperar" : "criar")}
              >
                Usar outro e-mail
              </button>
            </p>
          </>
        )}
        <p className="text-muted-foreground">
          Veja{" "}
          <Link to="/privacidade" className={link}>
            como cuidamos dos seus dados
          </Link>
          .
        </p>
      </div>
    </>
  );
}
