import {
  ManageAccountButton,
  SignInButton,
  SignOutButton,
  SignUpButton,
} from "@lovable.dev/lovable-auth-js";
import { useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { textoDoErro } from "@/lib/erros";
import { LOCALE_AUTH } from "@/lib/studio";
import { cn } from "@/lib/utils";

interface AuthButtonProps extends Pick<ButtonProps, "variant" | "size" | "className"> {
  callbackURL: string;
  children?: ReactNode;
}

function Erro({ mensagem }: { mensagem: string }) {
  return (
    <p role="alert" className="mt-1 text-xs text-destructive">
      {mensagem}
    </p>
  );
}

export function EntrarButton({ callbackURL, children, className, ...rest }: AuthButtonProps) {
  const router = useRouter();
  return (
    <SignInButton
      client={lovable.auth}
      callbackURL={callbackURL}
      errorCallbackURL="/entrar"
      locale={LOCALE_AUTH}
      onSignedIn={() => {
        void router.invalidate();
      }}
      render={(props, { pending, error }) => (
        <span className={cn("inline-flex flex-col", className?.includes("w-full") && "w-full")}>
          <Button {...rest} className={className} {...props}>
            {pending ? "Abrindo…" : (children ?? "Entrar")}
          </Button>
          {error && <Erro mensagem={textoDoErro(error)} />}
        </span>
      )}
    />
  );
}

export function CriarContaButton({ callbackURL, children, className, ...rest }: AuthButtonProps) {
  const router = useRouter();
  return (
    <SignUpButton
      client={lovable.auth}
      callbackURL={callbackURL}
      errorCallbackURL="/entrar"
      locale={LOCALE_AUTH}
      onSignedIn={() => {
        void router.invalidate();
      }}
      render={(props, { pending, error }) => (
        <span className={cn("inline-flex flex-col", className?.includes("w-full") && "w-full")}>
          <Button {...rest} className={className} {...props}>
            {pending ? "Abrindo…" : (children ?? "Criar conta")}
          </Button>
          {error && <Erro mensagem={textoDoErro(error)} />}
        </span>
      )}
    />
  );
}

export function SairButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <SignOutButton
      client={lovable.auth}
      callbackURL="/"
      onSignedOut={() => {
        void router.invalidate();
      }}
      render={(props, { error }) => (
        <>
          <Button variant="ghost" size="sm" className={className} {...props}>
            Sair
          </Button>
          {error && <Erro mensagem={textoDoErro(error)} />}
        </>
      )}
    />
  );
}

export function GerenciarContaButton({ className }: { className?: string }) {
  return (
    <ManageAccountButton
      client={lovable.auth}
      locale={LOCALE_AUTH}
      render={(props, { error }) => (
        <>
          <Button variant="ghost" size="sm" className={className} {...props}>
            Gerenciar conta
          </Button>
          {error && <Erro mensagem={textoDoErro(error)} />}
        </>
      )}
    />
  );
}
