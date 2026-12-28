import { Droplets, Sparkles } from "lucide-react";

import { CUIDADOS_POS, ORIENTACOES_PRE } from "@/lib/studio";

export function OrientacoesPre() {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h3 className="flex items-center gap-2 text-2xl font-medium text-primary">
        <Sparkles className="h-5 w-5 text-gold" /> Antes do seu atendimento
      </h3>
      <ol className="mt-4 space-y-2.5 text-sm text-foreground/85">
        {ORIENTACOES_PRE.map((item, i) => (
          <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold-soft text-xs font-semibold text-primary">
              {i + 1}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function CuidadosPos() {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h3 className="flex items-center gap-2 text-2xl font-medium text-primary">
        <Droplets className="h-5 w-5 text-gold" /> 10 cuidados pós-procedimento
      </h3>
      <ol className="mt-4 grid gap-2.5 text-sm text-foreground/85 sm:grid-cols-2">
        {CUIDADOS_POS.map((item, i) => (
          <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold-soft text-xs font-semibold text-primary">
              {i + 1}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
