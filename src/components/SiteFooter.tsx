import { Link } from "@tanstack/react-router";
import { Instagram, MapPin, MessageCircle } from "lucide-react";

import { linkWhatsApp, STUDIO } from "@/lib/studio";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl tracking-[0.14em]">RUTHE CRISTINA</p>
          <p className="mt-1 text-[11px] tracking-[0.42em] text-gold">LASH DESIGN</p>
          <p className="mt-4 max-w-xs text-sm text-primary-foreground/75">{STUDIO.slogan}</p>
        </div>
        <div className="space-y-3 text-sm text-primary-foreground/85">
          <p className="flex gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <span>
              {STUDIO.endereco}
              <br />
              {STUDIO.bairro}
            </span>
          </p>
          <p className="pl-6">{STUDIO.horario}</p>
        </div>
        <div className="space-y-3 text-sm">
          <a
            href={STUDIO.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 hover:text-gold"
          >
            <Instagram className="h-4 w-4 text-gold" /> @{STUDIO.instagram}
          </a>
          <a href={linkWhatsApp()} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-gold">
            <MessageCircle className="h-4 w-4 text-gold" /> {STUDIO.whatsappExibicao}
          </a>
          <Link to="/privacidade" className="block text-primary-foreground/75 underline-offset-4 hover:underline">
            Privacidade e proteção de dados (LGPD)
          </Link>
        </div>
      </div>
      <div className="border-t border-primary-foreground/15 py-4 text-center text-xs text-primary-foreground/60">
        © {new Date().getFullYear()} Ruthe Cristina — Lash Design. Anápolis – GO.
      </div>
    </footer>
  );
}
