import { Link, useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { textoDoErro } from "@/lib/erros";

interface AuthButtonProps extends Pick<ButtonProps, "variant" | "size" | "className"> {
  /** Para onde a pessoa volta depois de entrar. */
  callbackURL: string;
  children?: ReactNode;
}

export function EntrarButton({ callbackURL, children, ...rest }: AuthButtonProps) {
  return (
    <Button asChild {...rest}>
      <Link to="/entrar" search={{ voltar: callbackURL }}>
        {children ?? "Entrar"}
      </Link>
    </Button>
  );
}

export function CriarContaButton({ callbackURL, children, ...rest }: AuthButtonProps) {
  return (
    <Button asChild {...rest}>
      <Link to="/entrar" search={{ modo: "criar", voltar: callbackURL }}>
        {children ?? "Criar conta"}
      </Link>
    </Button>
  );
}

export function SairButton({ className }: { className?: string }) {
  const router = useRouter();
  const sair = async () => {
    // "local": sai só deste aparelho e continua conectada nos outros.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) toast.error(textoDoErro(error));
    else await router.navigate({ to: "/" });
  };
  return (
    <Button variant="ghost" size="sm" className={className} onClick={() => void sair()}>
      Sair
    </Button>
  );
}

export function TrocarSenhaButton({ className }: { className?: string }) {
  return (
    <Button asChild variant="ghost" size="sm" className={className}>
      <Link to="/trocar-senha">Trocar senha</Link>
    </Button>
  );
}
