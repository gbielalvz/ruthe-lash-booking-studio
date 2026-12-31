import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";

import { type EstadoSessao, lerSessao, SessaoContext } from "@/hooks/use-sessao";
import { supabase } from "@/integrations/supabase/client";
import { catalogoQuery } from "@/lib/queries";

export function SessaoProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [estado, setEstado] = useState<EstadoSessao>({ data: null, isPending: true });

  useEffect(() => {
    // Avisa a sessão atual assim que é ligado e, depois, cada entrada, saída ou renovação.
    const { data } = supabase.auth.onAuthStateChange((evento, sessao) => {
      setEstado({ data: sessao ? lerSessao(sessao.user) : null, isPending: false });
      // Ao sair, os dados da pessoa não ficam na memória de um aparelho compartilhado.
      if (evento === "SIGNED_OUT") {
        queryClient.removeQueries({
          predicate: (q) => q.queryKey[0] !== catalogoQuery.queryKey[0],
        });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return <SessaoContext.Provider value={estado}>{children}</SessaoContext.Provider>;
}
