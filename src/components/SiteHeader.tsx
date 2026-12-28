import { Link, useLocation } from "@tanstack/react-router";
import { CalendarHeart, LayoutDashboard, UserRound } from "lucide-react";

import markAsset from "@/assets/ruthe_cristina_mark.png.asset.json";
import { EntrarButton, GerenciarContaButton, SairButton } from "@/components/AuthButtons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsAdmin } from "@/hooks/use-admin";

export function SiteHeader() {
  const { session, isAdmin } = useIsAdmin();
  const { pathname } = useLocation();
  const user = session?.user;
  const nome = user?.name || user?.email || "Minha conta";

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-3" aria-label="Ruthe Cristina — Lash Design, início">
          <img src={markAsset.url} alt="" width={40} height={40} className="h-9 w-9 shrink-0 object-contain sm:h-10 sm:w-10" />
          <span className="min-w-0 leading-none">
            <span className="block truncate font-display text-sm font-semibold tracking-[0.08em] text-primary sm:text-xl sm:tracking-[0.14em]">
              RUTHE CRISTINA
            </span>
            <span className="block truncate text-[9px] tracking-[0.3em] text-gold-deep sm:text-[10px] sm:tracking-[0.42em]">LASH DESIGN</span>
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {pathname !== "/agendar" && (
            <Button asChild size="sm" className="rounded-full px-3 sm:px-4">
              <Link to="/agendar">
                <CalendarHeart className="hidden sm:block" /> Agendar
              </Link>
            </Button>
          )}
          {user ? (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="max-w-40 rounded-full" aria-label="Abrir menu da conta">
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
            <EntrarButton callbackURL="/minha-conta" variant="outline" size="sm" className="rounded-full px-3 sm:px-4" />
          )}
        </nav>
      </div>
    </header>
  );
}
