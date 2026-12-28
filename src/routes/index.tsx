import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Gem, HeartHandshake, Instagram, MapPin, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";

import logoAsset from "@/assets/ruthe_cristina_logo.png.asset.json";
import { PageShell, SectionTitle } from "@/components/PageShell";
import { ServicoCard } from "@/components/ServicoCard";
import { Button } from "@/components/ui/button";
import { catalogoQuery } from "@/lib/queries";
import { linkWhatsApp, STUDIO } from "@/lib/studio";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogoQuery),
  head: () => ({
    meta: [
      { title: "Ruthe Cristina — Lash Design | Extensão de cílios em Anápolis – GO" },
      {
        name: "description",
        content:
          "Extensão de cílios, Lash Lifting e Spa dos Lábios em Anápolis – GO. Veja preços, durações e agende online com a Ruthe Cristina.",
      },
      { property: "og:title", content: "Ruthe Cristina — Lash Design" },
      { property: "og:description", content: "Transforme cílios em confiança e beleza. Agende seu horário online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const PILARES = [
  { icon: Sparkles, titulo: "Naturalidade no olhar", texto: "Designs pensados para o seu formato de olhos e o seu estilo." },
  { icon: ShieldCheck, titulo: "Biossegurança rigorosa", texto: "Materiais higienizados e bancada preparada a cada atendimento." },
  { icon: Gem, titulo: "Alta retenção", texto: "Fios tecnológicos e técnica que preservam a saúde dos fios naturais." },
] as const;

const PASSOS = [
  { n: "1", titulo: "Escolha o procedimento", texto: "Selecione o serviço, aplicação ou manutenção e a cor dos fios." },
  { n: "2", titulo: "Escolha dia e horário", texto: "A agenda mostra só os horários realmente livres, de terça a sábado." },
  { n: "3", titulo: "Pague o sinal de 25%", texto: "Via Pix, em até 2 horas, e envie o comprovante pelo WhatsApp." },
  { n: "4", titulo: "Horário confirmado", texto: "O sinal é descontado do valor no dia do atendimento." },
] as const;

function Home() {
  const { data } = useSuspenseQuery(catalogoQuery);
  const destaque = data.galeria[0] ?? null;

  return (
    <PageShell>
      {/* Hero */}
      <section className="relative overflow-hidden bg-silk">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.35em] text-gold-deep">Anápolis – GO · desde 2022</p>
            <h1 className="mt-4 text-5xl font-medium leading-[1.05] text-primary sm:text-6xl lg:text-7xl">
              Transforme cílios em <em className="text-gold-deep">confiança</em> e beleza.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">{STUDIO.subtitulo}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full">
                <Link to="/agendar">Agendar meu horário</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full border-gold bg-transparent">
                <a href="#servicos">Ver serviços e preços</a>
              </Button>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4 text-gold-deep" /> {STUDIO.horario}
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-sm md:max-w-md">
            {destaque ? (
              <div className="overflow-hidden rounded-t-full border border-gold/60 bg-card p-2 shadow-soft">
                <img
                  src={destaque.imagem_url}
                  alt={`Resultado de ${destaque.titulo} feito pela Ruthe Cristina`}
                  fetchPriority="high"
                  className="aspect-[4/5] w-full rounded-t-full object-cover"
                />
              </div>
            ) : (
              <div className="aspect-[4/5] rounded-t-full border border-gold/60 bg-card" />
            )}
            <div className="absolute -bottom-8 -left-2 flex h-36 w-36 items-center justify-center rounded-full border border-gold/60 bg-background p-4 shadow-soft sm:-left-8 sm:h-44 sm:w-44">
              <img src={logoAsset.url} alt="Ruthe Cristina Studio — Lash Designer" className="h-full w-full object-contain" />
            </div>
          </div>
        </div>
        <div className="gold-rule" />
      </section>

      {/* Pilares */}
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 sm:px-6 md:grid-cols-3">
        {PILARES.map(({ icon: Icon, titulo, texto }) => (
          <div key={titulo} className="rounded-2xl border border-border bg-card p-6 text-center">
            <Icon className="mx-auto h-7 w-7 text-gold" />
            <h3 className="mt-3 text-2xl font-medium text-primary">{titulo}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{texto}</p>
          </div>
        ))}
      </section>

      {/* Serviços */}
      <section id="servicos" className="scroll-mt-20 bg-secondary/50 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionTitle eyebrow="Catálogo oficial" title="Serviços e valores">
            Valores, durações e retenção de cada técnica. Para confirmar o horário, é pago um sinal de 25% via Pix,
            descontado do total no dia do atendimento.
          </SectionTitle>
          {data.erro && (
            <p role="alert" className="mx-auto mt-8 max-w-md rounded-xl border border-destructive/40 bg-card p-4 text-center text-sm text-destructive">
              {data.erro} Atualize a página em instantes.
            </p>
          )}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.servicos.map((s) => (
              <ServicoCard key={s.id} servico={s} />
            ))}
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionTitle eyebrow="Simples e transparente" title="Como funciona o agendamento" />
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PASSOS.map((p) => (
            <li key={p.n} className="rounded-2xl border border-border bg-card p-6">
              <span className="font-display text-5xl text-gold">{p.n}</span>
              <h3 className="mt-2 text-2xl font-medium text-primary">{p.titulo}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.texto}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 rounded-2xl border border-gold/50 bg-gold-soft/30 p-6 text-sm leading-relaxed text-foreground/85">
          <h3 className="flex items-center gap-2 text-2xl font-medium text-primary">
            <HeartHandshake className="h-5 w-5 text-gold-deep" /> Política do sinal
          </h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>O sinal de 25% reserva o seu horário e cobre faltas e desistências.</li>
            <li>Você tem 2 horas para pagar; depois disso o horário volta a ficar disponível.</li>
            <li>No dia, você paga apenas os 75% restantes no estúdio.</li>
            <li>
              Cancelando ou reagendando com mais de 24h de antecedência, o sinal não é devolvido, mas vira crédito para
              remarcar uma única vez, em até 30 dias.
            </li>
            <li>Com menos de 24h de antecedência ou em caso de falta, o sinal não é reembolsado.</li>
          </ul>
        </div>
      </section>

      {/* Galeria */}
      {data.galeria.length > 0 && (
        <section id="galeria" className="scroll-mt-20 bg-secondary/50 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Resultados reais" title="Galeria" />
            <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
              {data.galeria.map((f, i) => (
                <figure
                  key={f.id}
                  className={`group relative overflow-hidden rounded-2xl border border-border bg-card ${i === 0 ? "col-span-2 row-span-2" : ""}`}
                >
                  <img
                    src={f.imagem_url}
                    alt={f.titulo || "Resultado de procedimento"}
                    loading="lazy"
                    className="aspect-square h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  {f.titulo && (
                    <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-primary/80 to-transparent px-3 pb-2 pt-8 text-sm text-primary-foreground">
                      {f.titulo}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Sobre */}
      <section id="sobre" className="mx-auto grid max-w-6xl scroll-mt-20 items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="mx-auto flex h-56 w-56 items-center justify-center rounded-full border border-gold/60 bg-card p-8 shadow-soft">
          <img src={logoAsset.url} alt="" loading="lazy" className="h-full w-full object-contain" />
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.35em] text-gold-deep">Sobre</p>
          <h2 className="mt-2 text-4xl font-medium text-primary sm:text-5xl">Ruthe Cristina</h2>
          <div className="mt-4 h-px w-24 bg-gold" />
          <p className="mt-5 leading-relaxed text-foreground/85">
            Atuando desde 2022 em Anápolis, Ruthe Cristina é especialista em fios tecnológicos e em realçar o olhar com
            naturalidade. Cada atendimento é guiado por três pilares: naturalidade no olhar, biossegurança rigorosa e
            alta retenção — sempre preservando a saúde dos seus fios naturais.
          </p>
          <p className="mt-3 leading-relaxed text-foreground/85">
            Antes do primeiro atendimento você preenche uma ficha de anamnese digital, para que o procedimento seja
            seguro e pensado para você.
          </p>
        </div>
      </section>

      {/* Localização */}
      <section id="localizacao" className="scroll-mt-20 bg-secondary/50 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionTitle eyebrow="Onde estamos" title="Localização e horários" />
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h3 className="flex items-center gap-2 text-2xl font-medium text-primary">
                <MapPin className="h-5 w-5 text-gold" /> Studio Pétalas — Galeria Colorado
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-foreground/85">
                {STUDIO.endereco}
                <br />
                {STUDIO.bairro}
              </p>
              <Button asChild variant="outline" className="mt-5 rounded-full">
                <a href={STUDIO.mapsUrl} target="_blank" rel="noreferrer">
                  Abrir no mapa
                </a>
              </Button>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6">
              <h3 className="flex items-center gap-2 text-2xl font-medium text-primary">
                <Clock className="h-5 w-5 text-gold" /> Atendimento
              </h3>
              <p className="mt-3 text-sm text-foreground/85">{STUDIO.horario}</p>
              <p className="text-sm text-muted-foreground">{STUDIO.fechado}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button asChild className="rounded-full">
                  <a href={linkWhatsApp("Olá, Ruthe! Vim pelo site.")} target="_blank" rel="noreferrer">
                    <MessageCircle /> {STUDIO.whatsappExibicao}
                  </a>
                </Button>
                <Button asChild variant="outline" className="rounded-full">
                  <a href={STUDIO.instagramUrl} target="_blank" rel="noreferrer">
                    <Instagram /> @{STUDIO.instagram}
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
