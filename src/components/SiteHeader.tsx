import { Link, useLocation } from "@tanstack/react-router";
import { CalendarHeart, LayoutDashboard } from "lucide-react";

import { EntrarButton } from "@/components/AuthButtons";
import { Marca } from "@/components/Marca";
import { MenuConta } from "@/components/MenuConta";
import { NotificacoesBell } from "@/components/NotificacoesBell";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/use-admin";
import { cn } from "@/lib/utils";

const SECOES = [
  { hash: "servicos", rotulo: "Serviços" },
  { hash: "galeria", rotulo: "Galeria" },
  { hash: "sobre", rotulo: "Sobre" },
  { hash: "localizacao", rotulo: "Localização" },
] as const;

export function SiteHeader() {
  const { session, isAdmin, carregando } = useIsAdmin();
  const { pathname } = useLocation();
  const user = session?.user;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 sm:h-18 sm:gap-3 sm:px-6">
        <Marca to="/" legenda="Lash Design" rotulo="Ruthe Cristina — Lash Design, início" />

        <nav aria-label="Principal" className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="mr-4 hidden items-center gap-7 text-sm text-primary lg:flex">
            {SECOES.map((s) => (
              <Link key={s.hash} to="/" hash={s.hash} className="link-traco">
                {s.rotulo}
              </Link>
            ))}
          </div>
          {(isAdmin || pathname !== "/agendar") && (
            <Button
              asChild
              // Até saber de quem é a conta, o botão guarda o lugar sem aparecer.
              className={cn("h-10 rounded-full px-4 sm:px-5", user && carregando && "invisible")}
            >
              {isAdmin ? (
                <Link to="/admin">
                  <LayoutDashboard className="hidden sm:block" /> Painel
                </Link>
              ) : (
                <Link to="/agendar">
                  <CalendarHeart className="hidden sm:block" /> Agendar
                </Link>
              )}
            </Button>
          )}
          {user && <NotificacoesBell userId={user.id} />}
          {user ? (
            <MenuConta />
          ) : (
            <EntrarButton
              callbackURL="/minha-conta"
              variant="outline"
              className="h-10 rounded-full px-4"
            />
          )}
        </nav>
      </div>
    </header>
  );
}
