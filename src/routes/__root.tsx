import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthSessionProvider } from "@lovable.dev/lovable-auth-js";
import { SeloMonograma } from "@/components/Monograma";
import { FaixaSiteNovo } from "@/components/SiteNovo";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { loadSession } from "@/integrations/auth/session";
import { lovable } from "@/integrations/lovable-client";
import { MARCACOES_NO_SITE_NOVO } from "@/lib/site-novo";

function TelaDeAviso({
  titulo,
  texto,
  children,
}: {
  titulo: string;
  texto: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-16 text-center">
      <SeloMonograma className="w-24" />
      <h1 className="mt-6 text-balance text-4xl font-medium leading-tight text-primary sm:text-5xl">
        {titulo}
      </h1>
      <p className="mt-3 max-w-md text-balance leading-relaxed text-muted-foreground">{texto}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}

function NotFoundComponent() {
  return (
    <TelaDeAviso
      titulo="Página não encontrada"
      texto="O endereço pode ter mudado ou ter sido digitado errado."
    >
      <Button asChild size="lg" className="rounded-full">
        <Link to="/">Ir para o início</Link>
      </Button>
    </TelaDeAviso>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <TelaDeAviso
      titulo="Esta página não carregou"
      texto="Algo deu errado do nosso lado. Tente novamente ou volte ao início."
    >
      <Button
        size="lg"
        className="rounded-full"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Tentar novamente
      </Button>
      <Button asChild size="lg" variant="outline" className="rounded-full border-gold">
        <a href="/">Ir para o início</a>
      </Button>
    </TelaDeAviso>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Ruthe Cristina — Lash Design | Anápolis – GO" },
      { name: "description", content: "Extensão de cílios e Lash Lifting em Anápolis – GO. Veja os serviços e agende seu horário online com a Ruthe Cristina." },
      { name: "author", content: "Ruthe Cristina — Lash Design" },
      { name: "theme-color", content: "#FAF6F0" },
      { name: "apple-mobile-web-app-title", content: "Ruthe Cristina" },
      { property: "og:title", content: "Ruthe Cristina — Lash Design" },
      { property: "og:description", content: "Extensão de cílios e Lash Lifting em Anápolis – GO. Agende seu horário online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  headers: () => ({ "Cache-Control": "private, no-store" }),
  beforeLoad: async () => ({ session: await loadSession() }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient, session } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <AuthSessionProvider client={lovable.auth} session={session}>
        {MARCACOES_NO_SITE_NOVO && <FaixaSiteNovo />}
        <Outlet />
        <Toaster position="top-center" richColors />
      </AuthSessionProvider>
    </QueryClientProvider>
  );
}
