import { Link } from "@tanstack/react-router";
import { Gift } from "lucide-react";

import markAsset from "@/assets/ruthe_cristina_mark.png.asset.json";
import { SoCliente } from "@/components/SoCliente";
import { Button } from "@/components/ui/button";
import { formatBRL, formatDuracao } from "@/lib/agenda";
import type { Servico } from "@/lib/catalogo.functions";
import { temManutencao } from "@/lib/queries";

export function FotoServico({
  servico,
  className,
}: {
  servico: Pick<Servico, "foto_url" | "nome">;
  className?: string;
}) {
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
  // Serviço ainda sem foto: monograma sobre o dourado suave da marca.
  return (
    <div
      className={`flex h-full w-full items-center justify-center bg-gold-soft/45 ${className ?? ""}`}
    >
      <img src={markAsset.url} alt="" className="h-[58%] w-[58%] object-contain" loading="lazy" />
    </div>
  );
}

/** "Até 28 dias" sozinho não diz do que se trata; vira "Retenção até 28 dias". */
function textoRetencao(texto: string): string | null {
  return texto ? texto.replace(/^até /i, "Retenção até ") : null;
}

/** Uma linha do menu de serviços: o que é, quanto custa, quanto dura e o botão para agendar. */
export function ServicoLinha({ servico }: { servico: Servico }) {
  const detalhes = [
    servico.tem_cor_marrom ? "Fios pretos ou marrons" : null,
    textoRetencao(servico.retencao_texto),
  ].filter((d): d is string => d !== null);
  return (
    <li
      data-revelar=""
      className="group grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 gap-y-5 border-t border-border py-7 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-x-7 lg:grid-cols-[7.5rem_minmax(0,1fr)_8rem_8rem_auto] lg:items-center"
    >
      <div className="aspect-square overflow-hidden rounded-xl">
        <FotoServico servico={servico} className="foto-aproxima" />
      </div>
      <div className="min-w-0">
        <h3 className="text-3xl font-medium leading-tight text-primary">{servico.nome}</h3>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">
          {servico.descricao}
        </p>
        {detalhes.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-primary">
            {detalhes.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
        {servico.mimo_incluso && (
          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-gold-deep">
            <Gift aria-hidden="true" className="h-4 w-4 shrink-0" /> {servico.mimo_incluso} incluso
            de mimo
          </p>
        )}
      </div>
      <dl className="col-span-2 grid grid-cols-2 gap-4 lg:contents">
        <Preco
          rotulo="Aplicação"
          valor={servico.preco_aplicacao}
          duracao={servico.duracao_exibicao || formatDuracao(servico.duracao_min)}
        />
        {temManutencao(servico) ? (
          <Preco
            rotulo="Manutenção"
            valor={servico.preco_manutencao ?? 0}
            duracao={formatDuracao(servico.duracao_manutencao_min ?? 0)}
          />
        ) : (
          <div>
            <dt className="text-sm text-muted-foreground">Manutenção</dt>
            <dd className="mt-1 text-sm text-muted-foreground">Não se aplica</dd>
          </div>
        )}
      </dl>
      <SoCliente>
        <Button
          asChild
          variant="outline"
          className="col-span-2 h-11 rounded-full border-gold px-6 lg:col-span-1"
        >
          <Link
            to="/agendar"
            search={{ servico: servico.id }}
            aria-label={`Agendar ${servico.nome}`}
          >
            Agendar
          </Link>
        </Button>
      </SoCliente>
    </li>
  );
}

function Preco({ rotulo, valor, duracao }: { rotulo: string; valor: number; duracao: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="mt-1 whitespace-nowrap text-lg font-semibold tabular-nums text-primary">
        {formatBRL(valor)}
      </dd>
      <dd className="text-sm text-muted-foreground">{duracao}</dd>
    </div>
  );
}
