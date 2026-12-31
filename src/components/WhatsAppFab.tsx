import { MessageCircle } from "lucide-react";

import { linkWhatsApp } from "@/lib/studio";

export function WhatsAppFab() {
  return (
    <a
      href={linkWhatsApp("Olá, Ruthe! Vim pelo site e gostaria de tirar uma dúvida.")}
      target="_blank"
      rel="noreferrer"
      aria-label="Falar com a Ruthe no WhatsApp"
      className="fixed bottom-[calc(1.25rem+max(env(safe-area-inset-bottom),var(--selo-lovable)))] right-[calc(1.25rem+env(safe-area-inset-right))] z-50 flex h-14 w-14 items-center justify-center rounded-full bg-success text-primary-foreground shadow-soft transition-[background-color,scale] duration-200 hover:scale-105 hover:bg-success/90 active:scale-95 motion-reduce:transition-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <MessageCircle className="h-7 w-7" />
    </a>
  );
}
