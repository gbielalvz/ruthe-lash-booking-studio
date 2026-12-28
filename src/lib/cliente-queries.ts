import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import type { Ocupado } from "./agenda";

export type Agendamento = Tables<"agendamentos">;

export const fichaQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["ficha", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("fichas_anamnese").select("*").eq("cliente_id", userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const perfilQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["perfil", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("user_id", userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const meusAgendamentosQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["meus-agendamentos", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Agendamento[]> => {
      await supabase.rpc("expirar_pendentes");
      const { data, error } = await supabase
        .from("agendamentos")
        .select("*")
        .eq("cliente_id", userId!)
        .order("inicio", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

export const agendamentoQuery = (id: string, userId: string | undefined) =>
  queryOptions({
    queryKey: ["agendamento", id, userId],
    enabled: !!userId,
    queryFn: async (): Promise<Agendamento | null> => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      await supabase.rpc("expirar_pendentes");
      const { data, error } = await supabase.from("agendamentos").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const ocupadosQuery = (data: string | undefined) =>
  queryOptions({
    queryKey: ["ocupados", data],
    enabled: !!data,
    staleTime: 15_000,
    queryFn: async (): Promise<Ocupado[]> => {
      const { data: rows, error } = await supabase.rpc("horarios_ocupados", { p_de: data!, p_ate: data! });
      if (error) throw error;
      return rows;
    },
  });

/** Crédito de sinal disponível para remarcar (uma única vez, em até 30 dias). */
export function creditoDisponivel(lista: readonly Agendamento[] | undefined, agora: Date = new Date()): Agendamento | null {
  return (
    lista?.find(
      (a) =>
        a.credito_disponivel &&
        a.credito_usado_em === null &&
        a.credito_expira_em !== null &&
        new Date(a.credito_expira_em).getTime() > agora.getTime(),
    ) ?? null
  );
}
