import { Link } from "@tanstack/react-router";

import { SoCliente } from "@/components/SoCliente";
import { linkWhatsApp, STUDIO } from "@/lib/studio";

export function SiteFooter() {
  return (
    <footer className="bg-primary text-primary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="font-display text-5xl leading-none sm:text-6xl">Ruthe Cristina</p>
        <p className="mt-2 text-gold">Lash Design</p>
        <div className="mt-10 grid gap-8 border-t border-primary-foreground/20 pt-8 text-sm leading-relaxed text-primary-foreground/85 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <address className="not-italic">
            {STUDIO.endereco}
            <br />
            {STUDIO.bairro}
          </address>
          <ul className="space-y-2">
            <li>
              <a
                href={linkWhatsApp()}
                target="_blank"
                rel="noreferrer"
                className="underline-offset-4 hover:underline"
              >
                WhatsApp {STUDIO.whatsappExibicao}
              </a>
            </li>
            <li>
              <a
                href={STUDIO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="underline-offset-4 hover:underline"
              >
                Instagram @{STUDIO.instagram}
              </a>
            </li>
          </ul>
          <ul className="space-y-2">
            <SoCliente>
              <li>
                <Link to="/agendar" className="underline-offset-4 hover:underline">
                  Agendar horário
                </Link>
              </li>
            </SoCliente>
            <li>
              <Link to="/privacidade" className="underline-offset-4 hover:underline">
                Privacidade e LGPD
              </Link>
            </li>
          </ul>
        </div>
        <p className="mt-10 text-xs text-primary-foreground/70">
          © {new Date().getFullYear()} {STUDIO.marca}
        </p>
      </div>
    </footer>
  );
}
