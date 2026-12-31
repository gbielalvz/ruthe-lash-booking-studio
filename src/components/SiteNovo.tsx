import { SeloMonograma } from "@/components/Monograma";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { SITE_NOVO } from "@/lib/site-novo";

/** Faixa no topo de todas as páginas, inclusive do painel. */
export function FaixaSiteNovo() {
  return (
    <aside
      aria-label="Mudança de endereço"
      className="bg-primary px-4 py-2.5 text-center text-sm leading-relaxed text-primary-foreground"
    >
      O site mudou de endereço. Marcações, contas e painel agora ficam no{" "}
      <a href={SITE_NOVO} className="font-semibold underline underline-offset-4">
        site novo
      </a>
      .
    </aside>
  );
}

/** No lugar do agendamento. O procedimento escolhido segue junto, porque os dois sites usam os mesmos ids. */
export function AgendamentoNoSiteNovo({ servico }: { servico?: string | undefined }) {
  const destino = new URL("/agendar", SITE_NOVO);
  if (servico) destino.searchParams.set("servico", servico);
  return (
    <PageShell>
      <div className="mx-auto max-w-lg px-4 py-14 text-center sm:py-20">
        <SeloMonograma className="mx-auto w-20" />
        <h1 className="mt-5 text-4xl font-medium leading-tight text-primary">
          Agende no site novo
        </h1>
        <p className="mt-3 leading-relaxed text-foreground/85">
          As marcações agora são feitas no novo endereço da Ruthe Cristina. Se você já tinha conta
          aqui, crie uma nova lá com o mesmo <span className="whitespace-nowrap">e-mail</span>.
        </p>
        <Button asChild size="lg" className="mt-7 rounded-full">
          <a href={destino.href}>Agendar no site novo</a>
        </Button>
      </div>
    </PageShell>
  );
}
