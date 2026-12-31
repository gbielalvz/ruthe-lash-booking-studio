import { queryOptions } from "@tanstack/react-query";

import { getCatalogo } from "./catalogo.functions";

export const catalogoQuery = queryOptions({
  queryKey: ["catalogo"],
  queryFn: () => getCatalogo(),
  staleTime: 60_000,
});

export function temManutencao(s: {
  preco_manutencao: number | null;
  duracao_manutencao_min: number | null;
}): boolean {
  return s.preco_manutencao !== null && s.duracao_manutencao_min !== null;
}
