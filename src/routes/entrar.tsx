import { createFileRoute, Link, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { Carregando } from "@/components/AcessoRestrito";
import { FormularioAcesso } from "@/components/FormularioAcesso";
import { SeloMonograma } from "@/components/Monograma";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/use-admin";
import { caminhoSeguro } from "@/lib/acesso";
import { STUDIO } from "@/lib/studio";

interface BuscaEntrar {
  modo?: "criar";
  voltar?: string;
  error?: string;
}

export const Route = createFileRoute("/entrar")({
  validateSearch: (search: Record<string, unknown>): BuscaEntrar => {
    const out: BuscaEntrar = {};
    if (search["modo"] === "criar") out.modo = "criar";
    const voltar = caminhoSeguro(search["voltar"]);
    if (voltar) out.voltar = voltar;
    const e = search["error"];
    if (typeof e === "string" && e) out.error = e.slice(0, 100);
    return out;
  },
  head: () => ({
    meta: [
      { title: "Entrar | Ruthe Cristina — Lash Design" },
      {
        name: "description",
        content: "Entre ou crie sua conta para agendar e acompanhar seus horários.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Entrar | Ruthe Cristina — Lash Design" },
      { property: "og:description", content: "Entre ou crie sua conta para agendar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Entrar,
});

const BENEFICIOS = [
  "Acompanhe seu horário e pague o sinal por Pix",
  "Preencha e atualize sua ficha de anamnese",
  "Consulte os cuidados depois do atendimento",
] as const;

function Entrar() {
  const { error, modo, voltar: pedido } = Route.useSearch();
  // O roteador também entrega aqui o que `validateSearch` descartou, então o destino é conferido de novo.
  const voltar = caminhoSeguro(pedido);
  const { hash } = useLocation();
  const router = useRouter();
  const { session, isAdmin, carregando } = useIsAdmin();
  // O link do e-mail que venceu volta com o erro depois do "#".
  const linkVencido = new URLSearchParams(hash).get("error_code") === "otp_expired";
  const falhou = !!error || linkVencido;

  // Quem acabou de entrar (pela senha, pelo código, pelo link ou pelo Google) segue para onde ia.
  // A exceção é quem digitou o código de recuperação: vai primeiro escolher a senha nova.
  const conectada = !!session;
  const recuperando = useRef(false);
  useEffect(() => {
    if (conectada && voltar && !recuperando.current) router.history.replace(voltar);
  }, [conectada, voltar, router]);

  return (
    <PageShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-14 lg:py-20">
        <div className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-soft md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Marca />
          <section className="flex flex-col justify-center px-5 py-8 sm:px-10 sm:py-12 lg:px-14">
            {carregando || (conectada && voltar) ? (
              <Carregando />
            ) : session ? (
              <>
                <h1 className="text-4xl font-medium leading-tight text-primary sm:text-5xl">
                  Você já está conectada
                </h1>
                <p className="mt-3 leading-relaxed text-foreground/85">
                  {isAdmin
                    ? "Os horários para confirmar e a agenda estão no seu painel."
                    : "Seus horários, sua ficha e os cuidados estão na sua conta."}
                </p>
                <div className="mt-7 grid gap-3">
                  <Button asChild className="h-12 rounded-full text-base">
                    {isAdmin ? (
                      <Link to="/admin">Abrir o painel</Link>
                    ) : (
                      <Link to="/minha-conta">Ir para minha conta</Link>
                    )}
                  </Button>
                  {!isAdmin && (
                    <Button asChild variant="outline" className="h-12 rounded-full text-base">
                      <Link to="/agendar">Agendar um horário</Link>
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <FormularioAcesso
                key={modo ?? "entrar"}
                inicial={modo ?? "entrar"}
                voltar={voltar ?? "/minha-conta"}
                aoRecuperar={() => {
                  recuperando.current = true;
                }}
                aviso={
                  falhou && (
                    <p
                      role="alert"
                      className="mt-5 rounded-xl border border-destructive/40 bg-background p-4 text-sm leading-relaxed text-destructive"
                    >
                      {linkVencido
                        ? "Este link venceu ou já foi usado. Entre com a sua senha ou peça outro e-mail."
                        : "Não foi possível concluir o login. Tente de novo."}
                    </p>
                  )
                }
              />
            )}
          </section>
        </div>
      </div>
    </PageShell>
  );
}

/** Painel da marca: faixa compacta no celular, coluna com moldura dourada no computador. */
function Marca() {
  return (
    <div className="border-b border-border bg-gold-soft/45 p-3 md:border-b-0 md:border-r md:p-5">
      <div className="flex h-full items-center gap-4 rounded-xl border border-gold/60 px-4 py-4 md:flex-col md:items-start md:justify-between md:gap-12 md:px-8 md:py-10">
        <SeloMonograma className="w-16 shrink-0 md:w-32" />
        <div className="min-w-0">
          <p className="font-display text-2xl font-semibold leading-tight text-primary md:text-4xl">
            Ruthe Cristina
            <span className="block text-lg font-medium text-gold-deep md:text-2xl">
              Lash Design
            </span>
          </p>
          <p className="mt-4 hidden text-lg leading-relaxed text-foreground md:block">
            {STUDIO.slogan}
          </p>
          <ul className="mt-6 hidden divide-y divide-gold/50 border-y border-gold/50 text-sm leading-relaxed text-foreground md:block">
            {BENEFICIOS.map((b) => (
              <li key={b} className="py-3">
                {b}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
