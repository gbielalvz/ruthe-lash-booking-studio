import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

import { PedirLogin } from "@/components/AcessoRestrito";
import { AgendaTab, type BuscaAgenda } from "@/components/admin/AgendaTab";
import { AlertasTelegram } from "@/components/admin/AlertasTelegram";
import { BloqueiosTab } from "@/components/admin/BloqueiosTab";
import { CatalogoTab } from "@/components/admin/CatalogoTab";
import { ClientesTab } from "@/components/admin/ClientesTab";
import { ConfirmarTab } from "@/components/admin/ConfirmarTab";
import { type Aba, ABAS, PainelShell, TituloDaAba } from "@/components/admin/PainelShell";
import { PixTab } from "@/components/admin/PixTab";
import { SeloMonograma } from "@/components/Monograma";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/use-admin";

interface BuscaAdmin extends BuscaAgenda {
  aba?: Aba;
  cliente?: string;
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
    const visao = search["visao"];
    if (visao === "semana" || visao === "mes") out.visao = visao;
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
  const { aba = "confirmar", cliente, data, visao } = Route.useSearch();
  const navigate = Route.useNavigate();

  if (carregando) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background">
        <SeloMonograma className="w-24" />
        <p role="status" className="text-muted-foreground">
          Abrindo o painel…
        </p>
      </main>
    );
  }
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
    <PainelShell aba={aba} userId={session.user.id}>
      {aba === "confirmar" && <ConfirmarTab />}
      {aba === "agenda" && (
        <AgendaTab
          data={data}
          visao={visao}
          onMudar={(busca) =>
            void navigate({
              to: ".",
              search: { aba: "agenda", ...busca },
              replace: true,
              resetScroll: false,
            })
          }
        />
      )}
      {aba === "clientes" && (
        <>
          {!cliente && <TituloDaAba titulo="Clientes" />}
          <ClientesTab
            clienteId={cliente}
            onSelecionar={(id) =>
              void navigate({
                to: ".",
                search: { aba: "clientes", ...(id ? { cliente: id } : {}) },
              })
            }
          />
        </>
      )}
      {aba === "bloqueios" && (
        <>
          <TituloDaAba titulo="Bloqueios" />
          <BloqueiosTab />
        </>
      )}
      {aba === "catalogo" && (
        <>
          <TituloDaAba titulo="Catálogo e galeria" />
          <CatalogoTab />
        </>
      )}
      {aba === "pix" && (
        <>
          <TituloDaAba titulo="Pix e alertas" />
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <PixTab />
            <AlertasTelegram />
          </div>
        </>
      )}
    </PainelShell>
  );
}
