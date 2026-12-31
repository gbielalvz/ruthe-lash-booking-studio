import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { catalogoQuery } from "./lib/queries";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // O catálogo vai junto com a página. Sem isto o navegador pede tudo de novo e, em internet
    // lenta, a tela aparece pronta mas não responde ao toque até a resposta chegar.
    dehydrate: () => ({ catalogo: queryClient.getQueryData(catalogoQuery.queryKey) ?? null }),
    hydrate: ({ catalogo }) => {
      if (!catalogo) return;
      // Se o servidor não conseguiu ler o catálogo, ele já entra vencido e o navegador tenta de novo.
      const opcoes = catalogo.erro ? { updatedAt: 0 } : undefined;
      queryClient.setQueryData(catalogoQuery.queryKey, catalogo, opcoes);
    },
  });

  return router;
};
