import { Link, useLocation } from "@tanstack/react-router";
import { Globe, LayoutDashboard, UserRound } from "lucide-react";

import { GerenciarContaButton, SairButton } from "@/components/AuthButtons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsAdmin } from "@/hooks/use-admin";

/** Botão com o nome da pessoa e o menu da conta. A Ruthe tem o painel no lugar de "Minha conta". */
export function MenuConta() {
  const { session, isAdmin } = useIsAdmin();
  const { pathname } = useLocation();
  const user = session?.user;
  if (!user) return null;
  const nome = user.name || user.email || "Minha conta";
  const atalho = !isAdmin
    ? ({ to: "/minha-conta", rotulo: "Minha conta", Icone: UserRound } as const)
    : pathname === "/admin"
      ? ({ to: "/", rotulo: "Ver o site", Icone: Globe } as const)
      : ({ to: "/admin", rotulo: "Painel da Ruthe", Icone: LayoutDashboard } as const);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-10 w-10 rounded-full p-0 sm:w-auto sm:max-w-40 sm:px-4"
          aria-label="Abrir menu da conta"
        >
          {user.image ? (
            <img src={user.image} alt="" className="h-5 w-5 rounded-full object-cover" />
          ) : (
            <UserRound />
          )}
          <span className="hidden truncate sm:inline">{nome}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-2">
        <p className="truncate px-2 pb-2 pt-1 text-xs text-muted-foreground">{nome}</p>
        <div className="flex flex-col">
          <Button asChild variant="ghost" size="sm" className="h-10 justify-start text-sm">
            <Link to={atalho.to}>
              <atalho.Icone /> {atalho.rotulo}
            </Link>
          </Button>
          <GerenciarContaButton className="h-10 justify-start text-sm" />
          <SairButton className="h-10 justify-start text-sm" />
        </div>
      </PopoverContent>
    </Popover>
  );
}
