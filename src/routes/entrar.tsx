import { createFileRoute, Link } from "@tanstack/react-router";

import { CriarContaButton, EntrarButton } from "@/components/AuthButtons";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

interface BuscaEntrar {
  error?: string;
  error_description?: string;
}

export const Route = createFileRoute("/entrar")({
  validateSearch: (search: Record<string, unknown>): BuscaEntrar => {
    const out: BuscaEntrar = {};
    const e = search["error"];
    if (typeof e === "string" && e) out.error = e.slice(0, 100);
    const d = search["error_description"];
    if (typeof d === "string" && d) out.error_description = d.slice(0, 300);
    return out;
  },
  head: () => ({
    meta: [
      { title: "Entrar | Ruthe Cristina — Lash Design" },
      { name: "description", content: "Entre ou crie sua conta para agendar e acompanhar seus horários." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Entrar | Ruthe Cristina — Lash Design" },
      { property: "og:description", content: "Entre ou crie sua conta para agendar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Entrar,
});

function Entrar() {
  const { error, error_description } = Route.useSearch();
  const { data: session } = lovable.auth.useSession();

  return (
    <PageShell>
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-4xl font-medium text-primary sm:text-5xl">Entrar ou criar conta</h1>
        <div className="gold-rule mx-auto mt-4 w-32" />
        {error && (
          <div role="alert" className="mt-6 rounded-xl border border-destructive/40 bg-card p-4 text-sm text-destructive">
            <p className="font-semibold">
              {error === "access_denied" ? "O acesso a esta conta não foi permitido." : "Não foi possível concluir o login."}
            </p>
            {error_description && <p className="mt-1">{error_description}</p>}
            <p className="mt-1 text-muted-foreground">Tente novamente pelo botão abaixo.</p>
          </div>
        )}
        {session ? (
          <>
            <p className="mt-6 text-sm text-muted-foreground">Você já está conectada.</p>
            <Button asChild className="mt-4 rounded-full">
              <Link to="/minha-conta">Ir para minha conta</Link>
            </Button>
          </>
        ) : (
          <div className="mt-8 grid gap-4 text-left sm:grid-cols-2">
            <section className="flex flex-col rounded-2xl border border-border bg-card p-6">
              <h2 className="text-2xl font-medium text-primary">Já tenho conta</h2>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                Entre com seu e-mail e senha ou com sua conta Google. Esqueceu a senha? A opção de recuperar aparece na
                tela seguinte.
              </p>
              <EntrarButton callbackURL="/minha-conta" size="lg" className="mt-5 w-full rounded-full">
                {error ? "Tentar novamente" : "Entrar"}
              </EntrarButton>
            </section>
            <section className="flex flex-col rounded-2xl border border-border bg-card p-6">
              <h2 className="text-2xl font-medium text-primary">Primeira vez aqui</h2>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                Crie sua conta com e-mail e uma senha escolhida por você, ou use sua conta Google. Enviamos um código
                para confirmar o e-mail.
              </p>
              <CriarContaButton callbackURL="/minha-conta" size="lg" variant="outline" className="mt-5 w-full rounded-full" />
            </section>
          </div>
        )}
      </div>
    </PageShell>
  );
}
