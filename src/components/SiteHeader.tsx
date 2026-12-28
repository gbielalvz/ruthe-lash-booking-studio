import { Link, useLocation } from "@tanstack/react-router";
import { CalendarHeart, LayoutDashboard, UserRound } from "lucide-react";

import markAsset from "@/assets/ruthe_cristina_mark.png.asset.json";
import { EntrarButton, GerenciarContaButton, SairButton } from "@/components/AuthButtons";
import { NotificacoesBell } from "@/components/NotificacoesBell";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsAdmin } from "@/hooks/use-admin";

const SECOES = [
  { hash: "servicos", rotulo: "Serviços" },
  { hash: "galeria", rotulo: "Galeria" },
  { hash: "sobre", rotulo: "Sobre" },
  { hash: "localizacao", rotulo: "Localização" },
] as const;

export function SiteHeader() {
  const { session, isAdmin } = useIsAdmin();
  const { pathname } = useLocation();
  const user = session?.user;
  const nome = user?.name || user?.email || "Minha conta";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 sm:h-18 sm:gap-3 sm:px-6">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2 sm:gap-3"
          aria-label="Ruthe Cristina — Lash Design, início"
        >
          <img
            src={markAsset.url}
            alt=""
            width={40}
            height={40}
            className="h-9 w-9 shrink-0 object-contain sm:h-10 sm:w-10"
          />
          <span className="min-w-0 leading-none">
            <span className="block truncate font-display text-xl font-semibold leading-none text-primary max-[400px]:text-lg sm:text-2xl">
              Ruthe Cristina
            </span>
            <span className="mt-0.5 block truncate text-xs leading-none text-gold-deep sm:text-sm">
              Lash Design
            </span>
          </span>
        </Link>

        <nav aria-label="Principal" className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="mr-4 hidden items-center gap-7 text-sm text-primary lg:flex">
            {SECOES.map((s) => (
              <Link
                key={s.hash}
                to="/"
                hash={s.hash}
                className="underline-offset-8 hover:underline"
              >
                {s.rotulo}
              </Link>
            ))}
          </div>
          {pathname !== "/agendar" && (
            <Button asChild className="h-10 rounded-full px-4 sm:px-5">
              <Link to="/agendar">
                <CalendarHeart className="hidden sm:block" /> Agendar
              </Link>
            </Button>
          )}
          {user && <NotificacoesBell userId={user.id} />}
          {user ? (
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
                  <Button asChild variant="ghost" size="sm" className="justify-start">
                    <Link to="/minha-conta">
                      <UserRound /> Minha conta
                    </Link>
                  </Button>
                  {isAdmin && (
                    <Button asChild variant="ghost" size="sm" className="justify-start">
                      <Link to="/admin">
                        <LayoutDashboard /> Painel da Ruthe
                      </Link>
                    </Button>
                  )}
                  <GerenciarContaButton className="justify-start" />
                  <SairButton className="justify-start" />
                </div>
              </PopoverContent>
            </Popover>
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
