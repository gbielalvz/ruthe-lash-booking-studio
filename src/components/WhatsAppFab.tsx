import { MessageCircle } from "lucide-react";

import { linkWhatsApp } from "@/lib/studio";

export function WhatsAppFab() {
  return (
    <a
      href={linkWhatsApp("Olá, Ruthe! Vim pelo site e gostaria de tirar uma dúvida.")}
      target="_blank"
      rel="noreferrer"
      aria-label="Falar com a Ruthe no WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-success text-primary-foreground shadow-soft transition-transform hover:scale-105 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
    >
      <MessageCircle className="h-7 w-7" />
    </a>
  );
}
