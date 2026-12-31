import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  CircleCheckBig,
  Ellipsis,
  Images,
  Lock,
  type LucideIcon,
  QrCode,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

import { Marca } from "@/components/Marca";
import { MenuConta } from "@/components/MenuConta";
import { NotificacoesBell } from "@/components/NotificacoesBell";
import { PularParaConteudo } from "@/components/PularParaConteudo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { paraConfirmarQuery } from "@/lib/admin";
import { cn } from "@/lib/utils";

export const ABAS = [
  { id: "confirmar", rotulo: "Confirmar", icone: CircleCheckBig },
  { id: "agenda", rotulo: "Agenda", icone: CalendarDays },
  { id: "clientes", rotulo: "Clientes", icone: Users },
  { id: "bloqueios", rotulo: "Bloqueios", icone: Lock },
  { id: "catalogo", rotulo: "Catálogo e galeria", icone: Images },
  { id: "pix", rotulo: "Pix e alertas", icone: QrCode },
] as const satisfies readonly { id: string; rotulo: string; icone: LucideIcon }[];
export type Aba = (typeof ABAS)[number]["id"];

/** No celular, as três primeiras ficam na barra de baixo e as outras em "Mais". */
const NA_BARRA = 3;

/** Moldura do painel: cabeçalho próprio, abas no computador e barra de baixo no celular. */
export function PainelShell({
  aba,
  userId,
  children,
}: {
  aba: Aba;
  userId: string;
  children: ReactNode;
}) {
  const { data } = useQuery(paraConfirmarQuery);
  const esperando = data?.pendentes.length ?? 0;
  const outras = ABAS.slice(NA_BARRA);
  const emOutras = outras.some((a) => a.id === aba);

  return (
    <div data-painel="" className="flex min-h-dvh flex-col bg-background">
      <PularParaConteudo />
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Marca to="/admin" legenda="Painel" rotulo="Ruthe Cristina, painel, início" />
          <div className="flex shrink-0 items-center gap-2">
            <NotificacoesBell userId={userId} />
            <MenuConta />
          </div>
        </div>
        <nav aria-label="Seções do painel" className="hidden md:block">
          <ul className="mx-auto flex max-w-6xl gap-1 px-3">
            {ABAS.map((a) => (
              <li key={a.id}>
                <Link
                  to="/admin"
                  search={{ aba: a.id }}
                  aria-current={aba === a.id ? "page" : undefined}
                  className={cn(
                    "flex h-12 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors",
                    aba === a.id
                      ? "border-gold-deep text-primary"
                      : "border-transparent text-muted-foreground hover:text-primary",
                  )}
                >
                  {a.rotulo}
                  {a.id === "confirmar" && <Contador total={esperando} />}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pb-[calc(7rem+var(--selo-lovable))] pt-7 outline-none sm:px-6 md:pb-16 md:pt-10"
      >
        {children}
      </main>

      <nav
        aria-label="Seções do painel"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[max(env(safe-area-inset-bottom),var(--selo-lovable))] md:hidden"
      >
        <ul className="grid grid-cols-4">
          {ABAS.slice(0, NA_BARRA).map((a) => (
            <li key={a.id}>
              <Link
                to="/admin"
                search={{ aba: a.id }}
                aria-current={aba === a.id ? "page" : undefined}
                className={itemDaBarra(aba === a.id)}
              >
                <span className="relative">
                  <a.icone aria-hidden="true" className="size-5" />
                  {a.id === "confirmar" && (
                    <Contador total={esperando} className="absolute -right-3.5 -top-2" />
                  )}
                </span>
                {a.rotulo}
              </Link>
            </li>
          ))}
          <li>
            <DropdownMenu>
              <DropdownMenuTrigger className={itemDaBarra(emOutras)}>
                <Ellipsis aria-hidden="true" className="size-5" />
                Mais
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="end"
                collisionPadding={12}
                className="min-w-56 rounded-xl p-1.5"
              >
                <DropdownMenuGroup>
                  {outras.map((a) => (
                    <DropdownMenuItem
                      key={a.id}
                      asChild
                      className="min-h-12 cursor-pointer gap-3 px-3 text-base"
                    >
                      <Link
                        to="/admin"
                        search={{ aba: a.id }}
                        aria-current={aba === a.id ? "page" : undefined}
                      >
                        <a.icone /> {a.rotulo}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        </ul>
      </nav>
    </div>
  );
}

function itemDaBarra(ativo: boolean): string {
  return cn(
    "flex h-16 w-full cursor-pointer flex-col items-center justify-center gap-1 border-t-2 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring",
    ativo ? "border-gold-deep text-primary" : "border-transparent text-muted-foreground",
  );
}

function Contador({ total, className }: { total: number; className?: string }) {
  if (total === 0) return null;
  return (
    <span
      className={cn(
        "flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-deep px-1 text-xs font-semibold tabular-nums text-primary-foreground",
        className,
      )}
    >
      {total > 99 ? "99+" : total}
      <span className="sr-only"> esperando</span>
    </span>
  );
}

/** Título de cada aba, com um texto de apoio embaixo e controles ao lado. */
export function TituloDaAba({
  titulo,
  apoio,
  children,
}: {
  titulo: string;
  apoio?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h1 className="text-4xl font-medium leading-none text-primary sm:text-5xl">{titulo}</h1>
        {children}
      </div>
      {apoio && <p className="mt-3 max-w-prose leading-relaxed text-muted-foreground">{apoio}</p>}
    </div>
  );
}
