import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { CriarContaButton, EntrarButton } from "@/components/AuthButtons";
import { SeloMonograma } from "@/components/Monograma";
import { cn } from "@/lib/utils";

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return (
    <p className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> {texto}
    </p>
  );
}

/**
 * Botões de acesso com o aviso da próxima tela. `principal` define qual ação vem primeiro:
 * entrar para quem já tem conta, criar conta no meio de um primeiro agendamento.
 */
export function BotoesAcesso({
  callbackURL,
  principal = "entrar",
  rotuloEntrar,
  children,
  className,
}: {
  callbackURL: string;
  principal?: "entrar" | "criar";
  rotuloEntrar?: string;
  /** Observação logo abaixo dos botões. */
  children?: ReactNode;
  className?: string;
}) {
  const estilo = "h-12 w-full rounded-full text-base";
  const entrar = (
    <EntrarButton
      key="entrar"
      callbackURL={callbackURL}
      variant={principal === "entrar" ? "default" : "outline"}
      className={estilo}
    >
      {rotuloEntrar ?? (principal === "entrar" ? "Entrar" : "Já tenho conta")}
    </EntrarButton>
  );
  const criar = (
    <CriarContaButton
      key="criar"
      callbackURL={callbackURL}
      variant={principal === "criar" ? "default" : "outline"}
      className={estilo}
    />
  );
  return (
    <div className={className}>
      <p className="text-sm leading-relaxed text-muted-foreground">
        O próximo passo abre o ambiente seguro de autenticação. Use seu e-mail ou sua conta Google.
      </p>
      <div className="mt-5 grid gap-3">
        {principal === "entrar" ? [entrar, criar] : [criar, entrar]}
      </div>
      {children && <p className="mt-5 text-sm text-muted-foreground">{children}</p>}
      <p className={cn("text-sm text-muted-foreground", children ? "mt-2" : "mt-5")}>
        Veja{" "}
        <Link
          to="/privacidade"
          className="text-primary underline underline-offset-4 hover:text-gold-deep"
        >
          como cuidamos dos seus dados
        </Link>
        .
      </p>
    </div>
  );
}

/** Cartão de acesso com o monograma, usado nas áreas da cliente e na etapa de conta do agendamento. */
export function CartaoAcesso({
  titulo,
  nivel: Titulo = "h2",
  children,
  className,
  ...acesso
}: {
  titulo: string;
  nivel?: "h1" | "h2";
  children: ReactNode;
  callbackURL: string;
  principal?: "entrar" | "criar";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card px-5 py-8 text-center shadow-soft sm:px-10 sm:py-10",
        className,
      )}
    >
      <SeloMonograma className="mx-auto w-20" />
      <Titulo className="mt-5 text-4xl font-medium leading-tight text-primary">{titulo}</Titulo>
      <div className="mt-3 text-base leading-relaxed text-foreground/85">{children}</div>
      <div className="gold-rule mx-auto my-6 w-32" />
      <BotoesAcesso {...acesso} className="mx-auto max-w-sm" />
    </div>
  );
}

export function PedirLogin({
  callbackURL,
  titulo,
  texto,
}: {
  callbackURL: string;
  titulo: string;
  texto: string;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:py-20">
      <CartaoAcesso nivel="h1" titulo={titulo} callbackURL={callbackURL}>
        <p>{texto}</p>
      </CartaoAcesso>
    </div>
  );
}
