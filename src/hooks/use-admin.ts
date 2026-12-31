import { useQuery } from "@tanstack/react-query";

import { useSessao } from "@/hooks/use-sessao";
import { supabase } from "@/integrations/supabase/client";

/** Só molda a tela; quem protege os dados são as regras do banco. */
export function useIsAdmin() {
  const { data: session, isPending } = useSessao();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: ["is-admin", userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId!, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
  });
  return {
    session,
    isAdmin: query.data === true,
    carregando: isPending || (!!userId && query.isPending),
    erro: query.error,
  };
}
