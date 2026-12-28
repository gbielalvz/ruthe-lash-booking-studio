import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

import { Carregando, PedirLogin } from "@/components/AcessoRestrito";
import { AgendaTab } from "@/components/admin/AgendaTab";
import { AlertasTelegram } from "@/components/admin/AlertasTelegram";
import { BloqueiosTab } from "@/components/admin/BloqueiosTab";
import { CatalogoTab } from "@/components/admin/CatalogoTab";
import { ClientesTab } from "@/components/admin/ClientesTab";
import { PixTab } from "@/components/admin/PixTab";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/use-admin";
import { STUDIO } from "@/lib/studio";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "agenda", rotulo: "Agenda" },
  { id: "bloqueios", rotulo: "Bloqueios" },
  { id: "clientes", rotulo: "Clientes" },
  { id: "catalogo", rotulo: "Catálogo & Galeria" },
  { id: "pix", rotulo: "Pix e alertas" },
] as const;
type Aba = (typeof ABAS)[number]["id"];

interface BuscaAdmin {
  aba?: Aba;
  cliente?: string;
  /** Dia aberto na agenda, usado pelos links das notificações. */
  data?: string;
}

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>): BuscaAdmin => {
    const out: BuscaAdmin = {};
    const aba = ABAS.find((a) => a.id === search["aba"]);
    if (aba) out.aba = aba.id;
    const cliente = search["cliente"];
    if (typeof cliente === "string" && /^[0-9a-f-]{36}$/i.test(cliente)) out.cliente = cliente;
    const data = search["data"];
    if (typeof data === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(data))
      out.data = data;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Painel da Ruthe | Ruthe Cristina — Lash Design" },
      { name: "description", content: "Painel administrativo de Ruthe Cristina — Lash Design." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Painel da Ruthe | Ruthe Cristina — Lash Design" },
      {
        property: "og:description",
        content: "Painel administrativo de Ruthe Cristina — Lash Design.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const { session, isAdmin, carregando, erro } = useIsAdmin();
  const { aba = "agenda", cliente, data } = Route.useSearch();
  const navigate = Route.useNavigate();

  if (carregando)
    return (
      <PageShell fab={false}>
        <Carregando />
      </PageShell>
    );
  if (!session) {
    return (
      <PageShell fab={false}>
        <PedirLogin
          callbackURL="/admin"
          titulo="Painel da Ruthe"
          texto="Área exclusiva da administradora do estúdio. Entre com a sua conta."
        />
      </PageShell>
    );
  }
  if (!isAdmin) {
    return (
      <PageShell fab={false}>
        <div className="mx-auto max-w-md px-4 py-20 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-gold" />
          <h1 className="mt-3 text-4xl font-medium text-primary">Acesso restrito</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {erro
              ? "Não foi possível verificar sua permissão agora. Tente novamente em instantes."
              : "Esta área é exclusiva da Ruthe Cristina."}
          </p>
          <Button asChild className="mt-6 rounded-full">
            <Link to="/minha-conta">Ir para minha conta</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell fab={false}>
      <div className="bg-silk">
        <div className="mx-auto max-w-6xl px-4 pb-0 pt-8 sm:px-6">
          <h1 className="text-4xl font-medium text-primary sm:text-5xl">Painel da Ruthe</h1>
          <p className="mt-1 text-sm text-muted-foreground">{STUDIO.marca}</p>
          <nav
            aria-label="Seções do painel"
            className="-mx-4 mt-6 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0"
          >
            {ABAS.map((a) => (
              <Link
                key={a.id}
                to="/admin"
                search={{ aba: a.id }}
                aria-current={aba === a.id ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-t-xl border border-b-0 px-4 py-2.5 text-sm font-medium",
                  aba === a.id
                    ? "border-border bg-background text-primary"
                    : "border-transparent text-muted-foreground hover:text-primary",
                )}
              >
                {a.rotulo}
              </Link>
            ))}
          </nav>
        </div>
        <div className="h-px bg-border" />
      </div>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {aba === "agenda" && <AgendaTab key={data} dataInicial={data} />}
        {aba === "bloqueios" && <BloqueiosTab />}
        {aba === "clientes" && (
          <ClientesTab
            clienteId={cliente}
            onSelecionar={(id) =>
              void navigate({
                to: ".",
                search: { aba: "clientes", ...(id ? { cliente: id } : {}) },
              })
            }
          />
        )}
        {aba === "catalogo" && <CatalogoTab />}
        {aba === "pix" && (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <PixTab />
            <AlertasTelegram />
          </div>
        )}
      </div>
    </PageShell>
  );
}
