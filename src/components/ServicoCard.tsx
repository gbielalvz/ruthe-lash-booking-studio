import { Link } from "@tanstack/react-router";
import { CalendarDays, Clock, Gift, RefreshCw } from "lucide-react";

import markAsset from "@/assets/ruthe_cristina_mark.png.asset.json";
import { Button } from "@/components/ui/button";
import { formatBRL, formatDuracao } from "@/lib/agenda";
import type { Servico } from "@/lib/catalogo.functions";
import { temManutencao } from "@/lib/queries";

export function FotoServico({ servico, className }: { servico: Pick<Servico, "foto_url" | "nome">; className?: string }) {
  if (servico.foto_url) {
    return (
      <img
        src={servico.foto_url}
        alt={servico.nome ? `Resultado de ${servico.nome}` : ""}
        loading="lazy"
        className={`h-full w-full object-cover ${className ?? ""}`}
      />
    );
  }
  return (
    <div className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-silk ${className ?? ""}`}>
      <img src={markAsset.url} alt="" className="h-16 w-16 object-contain opacity-80" loading="lazy" />
      <span className="px-4 text-center font-display text-xl text-primary/80">{servico.nome}</span>
    </div>
  );
}

export function ServicoCard({ servico }: { servico: Servico }) {
  const manutencao = temManutencao(servico);
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="relative aspect-[4/3] overflow-hidden">
        <FotoServico servico={servico} className="transition-transform duration-700 group-hover:scale-105" />
        {servico.tem_cor_marrom && (
          <span className="absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-[11px] font-medium tracking-wide text-primary">
            Preto ou Marrom
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-3xl font-medium leading-tight text-primary">{servico.nome}</h3>
        <div className="mt-2 h-px w-14 bg-gold" />
        <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{servico.descricao}</p>

        {servico.mimo_incluso && (
          <p className="mt-4 flex items-center gap-2 rounded-xl border border-gold/50 bg-gold-soft/40 px-3 py-2 text-sm text-primary">
            <Gift className="h-4 w-4 shrink-0 text-gold-deep" />
            <span>
              Mimo especial incluso: <em className="font-medium">{servico.mimo_incluso}</em>
            </span>
          </p>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-2 text-center text-xs">
          <div className="rounded-xl bg-secondary px-2 py-3">
            <dt className="uppercase tracking-widest text-muted-foreground">Aplicação</dt>
            <dd className="mt-1 text-lg font-semibold text-primary">{formatBRL(servico.preco_aplicacao)}</dd>
            <dd className="mt-0.5 flex items-center justify-center gap-1 text-muted-foreground">
              <Clock className="h-3 w-3" /> {servico.duracao_exibicao || formatDuracao(servico.duracao_min)}
            </dd>
          </div>
          <div className="rounded-xl bg-secondary px-2 py-3">
            <dt className="uppercase tracking-widest text-muted-foreground">Manutenção</dt>
            {manutencao ? (
              <>
                <dd className="mt-1 text-lg font-semibold text-primary">{formatBRL(servico.preco_manutencao ?? 0)}</dd>
                <dd className="mt-0.5 flex items-center justify-center gap-1 text-muted-foreground">
                  <RefreshCw className="h-3 w-3" /> {formatDuracao(servico.duracao_manutencao_min ?? 0)}
                </dd>
              </>
            ) : (
              <dd className="mt-2 text-sm text-muted-foreground">Sem manutenção</dd>
            )}
          </div>
          {servico.retencao_texto && (
            <div className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-border px-2 py-2 text-sm text-primary">
              <CalendarDays className="h-4 w-4 text-gold-deep" /> {servico.retencao_texto}
            </div>
          )}
        </dl>

        <Button asChild className="mt-5 w-full rounded-full">
          <Link to="/agendar" search={{ servico: servico.id }}>
            Agendar {servico.nome}
          </Link>
        </Button>
      </div>
    </article>
  );
}
