import { QueryClient } from "@tanstack/react-query";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";

import { CarregandoRota } from "./components/ds/carregando";
import { routeTree } from "./routeTree.gen";

/**
 * Um QueryClient por chamada de getRouter — no SSR cada requisição cria o
 * seu, então o cache de um visitante nunca vaza para o próximo.
 */
export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  });

  return createTanStackRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    scrollRestoration: true,
    // Tela nova ainda chegando (o código de cada tela é baixado sob demanda):
    // spinner se passar de 150ms, e ele fica pelo menos 300ms para não piscar.
    defaultPendingComponent: CarregandoRota,
    defaultPendingMs: 150,
    defaultPendingMinMs: 300,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
