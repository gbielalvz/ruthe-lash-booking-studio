import { Link } from "@tanstack/react-router";

import markAsset from "@/assets/ruthe_cristina_mark.png.asset.json";

/** Monograma e nome no cabeçalho do site e do painel. */
export function Marca({
  to,
  legenda,
  rotulo,
}: {
  to: "/" | "/admin";
  legenda: string;
  rotulo: string;
}) {
  return (
    <Link to={to} className="flex min-w-0 items-center gap-2 sm:gap-3" aria-label={rotulo}>
      <img
        src={markAsset.url}
        alt=""
        width={40}
        height={40}
        className="h-9 w-9 shrink-0 object-contain max-[350px]:hidden sm:h-10 sm:w-10"
      />
      <span className="min-w-0 leading-none">
        <span className="block truncate font-display text-xl font-semibold leading-none text-primary max-[400px]:text-lg max-[330px]:text-base sm:text-2xl">
          Ruthe Cristina
        </span>
        <span className="mt-0.5 block truncate text-xs leading-none text-gold-deep sm:text-sm">
          {legenda}
        </span>
      </span>
    </Link>
  );
}
