import { Loader2 } from "lucide-react";

import { CriarContaButton, EntrarButton } from "@/components/AuthButtons";

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return (
    <p className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> {texto}
    </p>
  );
}

export function PedirLogin({ callbackURL, titulo, texto }: { callbackURL: string; titulo: string; texto: string }) {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-4xl font-medium text-primary">{titulo}</h1>
      <div className="gold-rule mx-auto mt-4 w-32" />
      <p className="mt-4 text-sm text-muted-foreground">{texto}</p>
      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <EntrarButton callbackURL={callbackURL} size="lg" className="rounded-full" />
        <CriarContaButton callbackURL={callbackURL} size="lg" variant="outline" className="rounded-full" />
      </div>
    </div>
  );
}
