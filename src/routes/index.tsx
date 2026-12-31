import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Instagram, MapPin, MessageCircle } from "lucide-react";

import fotoRuthe from "@/assets/ruthe-cristina.jpg";
import fotoVolume from "@/assets/volume_brasileiro.jpg.asset.json";
import { GaleriaLeque } from "@/components/GaleriaLeque";
import { SeloMonograma } from "@/components/Monograma";
import { PageShell, SectionTitle } from "@/components/PageShell";
import { ServicoLinha } from "@/components/ServicoCard";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/use-admin";
import { useRevelar } from "@/hooks/use-revelar";
import { lerPolitica, type PoliticaExibicao } from "@/lib/politica";
import { catalogoQuery } from "@/lib/queries";
import { imagemDoLink, linkWhatsApp, STUDIO } from "@/lib/studio";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogoQuery),
  head: ({ loaderData }) => ({
    meta: [
      { title: "Ruthe Cristina — Lash Design | Extensão de cílios em Anápolis – GO" },
      {
        name: "description",
        content:
          "Extensão de cílios, Lash Lifting e Spa dos Lábios em Anápolis – GO. Veja preços, durações e agende online com a Ruthe Cristina.",
      },
      { property: "og:title", content: "Ruthe Cristina — Lash Design" },
      {
        property: "og:description",
        content: "Transforme cílios em confiança e beleza. Agende seu horário online.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(loaderData ? imagemDoLink(loaderData.origem) : []),
    ],
  }),
  component: Home,
});

const PILARES = [
  {
    titulo: "Naturalidade no olhar",
    texto: "Designs pensados para o seu formato de olhos e o seu estilo.",
  },
  {
    titulo: "Biossegurança rigorosa",
    texto: "Materiais higienizados e bancada preparada a cada atendimento.",
  },
  {
    titulo: "Alta retenção",
    texto: "Fios tecnológicos e técnica que preservam a saúde dos fios naturais.",
  },
] as const;

function passos(p: PoliticaExibicao) {
  return [
    {
      titulo: "Escolha o procedimento",
      texto: "Selecione o serviço, aplicação ou manutenção e a cor dos fios.",
    },
    {
      titulo: "Escolha dia e horário",
      texto: "A agenda mostra só os horários realmente livres, de terça a sábado.",
    },
    {
      titulo: `Pague o sinal de ${p.sinal}`,
      texto: `Via Pix, em até ${p.prazo}, e envie o comprovante pelo WhatsApp.`,
    },
    { titulo: "Horário confirmado", texto: "O sinal é descontado do valor no dia do atendimento." },
  ];
}

function regrasDoSinal(p: PoliticaExibicao) {
  return [
    `O sinal de ${p.sinal} reserva o seu horário e cobre faltas e desistências.`,
    `Você tem ${p.prazo} para pagar; depois disso o horário volta a ficar disponível.`,
    `No dia, você paga apenas os ${p.restante} restantes no estúdio.`,
    "Cancelando ou reagendando com 24h ou mais de antecedência, o sinal não é devolvido, mas vira crédito para remarcar uma única vez, em até 30 dias.",
    "Com menos de 24h de antecedência ou em caso de falta, o sinal não é reembolsado.",
  ];
}

/** Chamada principal do site. Na conta da Ruthe, leva ao painel. */
function BotaoAgendar() {
  const { isAdmin } = useIsAdmin();
  return (
    <Button asChild size="lg" className="rounded-full">
      {isAdmin ? (
        <Link to="/admin">Abrir o painel</Link>
      ) : (
        <Link to="/agendar">Agendar meu horário</Link>
      )}
    </Button>
  );
}

function Home() {
  const { data } = useSuspenseQuery(catalogoQuery);
  const politica = lerPolitica(data.config);
  useRevelar();

  return (
    <PageShell>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-16 md:pb-24 md:pt-14">
        <div>
          <h1 className="entrada text-5xl font-medium leading-[1.04] text-primary sm:text-6xl lg:text-[5.25rem]">
            {STUDIO.slogan}
          </h1>
          <p className="entrada mt-6 max-w-lg text-balance text-lg leading-relaxed text-muted-foreground">
            {STUDIO.subtitulo}
          </p>
          <div className="entrada mt-8 flex flex-wrap gap-3">
            <BotaoAgendar />
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-full border-gold bg-transparent"
            >
              <a href="#servicos">Ver serviços e preços</a>
            </Button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-72 md:max-w-88">
          <div className="entrada-arco rounded-t-full border border-gold/60 bg-card p-2">
            <img
              src={fotoVolume.url}
              alt="Olho castanho com extensão de cílios Volume Brasileiro"
              width={440}
              height={482}
              fetchPriority="high"
              className="aspect-[4/5] w-full rounded-t-full object-cover"
            />
          </div>
          <SeloMonograma className="entrada-monograma absolute -bottom-7 -left-5 w-28 md:-bottom-9 md:-left-12 md:w-36" />
        </div>
      </section>

      <section aria-label="Pilares do atendimento" className="border-y border-border">
        <ul className="mx-auto grid max-w-6xl px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-border">
          {PILARES.map(({ titulo, texto }) => (
            <li
              key={titulo}
              data-revelar=""
              className="border-b border-border py-7 last:border-b-0 md:border-b-0 md:px-8 md:py-10 md:first:pl-0 md:last:pr-0"
            >
              <h2 className="text-2xl font-medium text-primary sm:text-3xl">{titulo}</h2>
              <p className="mt-2 leading-relaxed text-muted-foreground">{texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="servicos" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6 md:py-28">
        <SectionTitle title="Serviços e valores">
          Para confirmar o horário, é pago um sinal de {politica.sinal} via Pix, descontado do total
          no dia do atendimento.
        </SectionTitle>
        {data.erro && (
          <p
            role="alert"
            className="mt-8 rounded-xl border border-destructive/40 bg-card p-4 text-sm text-destructive"
          >
            {data.erro} Atualize a página em instantes.
          </p>
        )}
        <ul className="mt-12 border-b border-border">
          {data.servicos.map((s) => (
            <ServicoLinha key={s.id} servico={s} />
          ))}
        </ul>
      </section>

      <section className="bg-secondary">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
          <SectionTitle title="Como funciona o agendamento" />
          <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {passos(politica).map((p, i) => (
              <li key={p.titulo} data-revelar="" className="traco-dourado pt-5">
                <span className="font-display text-5xl leading-none text-gold-deep">{i + 1}</span>
                <h3 className="mt-4 text-2xl font-semibold leading-snug text-primary">
                  {p.titulo}
                </h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-16 md:py-24">
          <h2 data-revelar="" className="text-4xl font-medium leading-tight sm:text-5xl">
            Política do sinal
          </h2>
          <ul className="divide-y divide-primary-foreground/20 border-y border-primary-foreground/20">
            {regrasDoSinal(politica).map((r) => (
              <li key={r} data-revelar="" className="py-5 leading-relaxed">
                {r}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {data.galeria.length > 0 && (
        <section
          id="galeria"
          className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6 md:py-28"
        >
          <SectionTitle title="Galeria" />
          <div className="mt-6 sm:mt-4">
            <GaleriaLeque fotos={data.galeria} />
          </div>
        </section>
      )}

      <section id="sobre" className="scroll-mt-16 border-t border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 md:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] md:gap-20 md:py-28">
          <div data-revelar="">
            <h2 className="text-4xl font-medium leading-tight text-primary sm:text-5xl">
              Sobre a Ruthe Cristina
            </h2>
            <p className="mt-6 max-w-prose text-lg leading-relaxed text-foreground/85">
              Atuando desde 2022 em Anápolis, Ruthe Cristina é especialista em fios tecnológicos e
              em realçar o olhar com naturalidade. Cada atendimento é guiado por três pilares:
              naturalidade no olhar, biossegurança rigorosa e alta retenção, sempre preservando a
              saúde dos seus fios naturais.
            </p>
            <p className="mt-4 max-w-prose text-lg leading-relaxed text-foreground/85">
              Antes do primeiro atendimento você preenche uma ficha de anamnese digital, para que o
              procedimento seja seguro e pensado para você.
            </p>
          </div>
          <div
            data-revelar=""
            className="mx-auto w-full max-w-72 rounded-t-full border border-gold/60 bg-card p-2 md:max-w-80"
          >
            <img
              src={fotoRuthe}
              alt="Ruthe Cristina sorrindo, de perfil"
              width={512}
              height={506}
              loading="lazy"
              className="aspect-[4/5] w-full rounded-t-full object-cover object-[55%_50%]"
            />
          </div>
        </div>
      </section>

      <section id="localizacao" className="scroll-mt-16 bg-secondary">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 md:grid-cols-2 md:gap-16 md:py-24">
          <div data-revelar="">
            <h2 className="text-4xl font-medium leading-tight text-primary sm:text-5xl">
              Localização e horários
            </h2>
            <address className="mt-6 text-lg not-italic leading-relaxed text-foreground/85">
              {STUDIO.endereco}
              <br />
              {STUDIO.bairro}
            </address>
            <Button asChild size="lg" variant="outline" className="mt-7 rounded-full border-gold">
              <a href={STUDIO.mapsUrl} target="_blank" rel="noreferrer">
                <MapPin aria-hidden="true" /> Abrir no mapa
              </a>
            </Button>
          </div>
          <div data-revelar="" className="md:border-l md:border-border md:pl-16">
            <p className="font-display text-3xl leading-snug text-primary sm:text-4xl">
              {STUDIO.horario}
            </p>
            <p className="mt-2 text-muted-foreground">{STUDIO.fechado}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <BotaoAgendar />
              <Button asChild size="lg" variant="outline" className="rounded-full border-gold">
                <a
                  href={linkWhatsApp("Olá, Ruthe! Vim pelo site.")}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle aria-hidden="true" /> {STUDIO.whatsappExibicao}
                </a>
              </Button>
            </div>
            <a
              href={STUDIO.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-2 text-primary underline-offset-4 hover:underline"
            >
              <Instagram aria-hidden="true" className="h-4 w-4" /> @{STUDIO.instagram}
            </a>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
