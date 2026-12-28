import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import {
  comNotificacoes,
  type Notificacao,
  type PreferenciasNotificacao,
  tabelaAusente,
} from "./notificacoes-db";

const banco = () => comNotificacoes(supabase);
const ULTIMAS = 20;

export interface CaixaNotificacoes {
  itens: Notificacao[];
  naoLidas: number;
}

/** `null` enquanto a tabela não existe no banco: o sino fica escondido. */
export const notificacoesQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["notificacoes", userId],
    enabled: !!userId,
    // Cobre o caso de o tempo real cair.
    refetchInterval: (q) => (q.state.data === null ? false : 120_000),
    queryFn: async (): Promise<CaixaNotificacoes | null> => {
      const [lista, naoLidas] = await Promise.all([
        banco()
          .from("notificacoes")
          .select("*")
          .eq("user_id", userId!)
          .order("created_at", { ascending: false })
          .limit(ULTIMAS),
        banco()
          .from("notificacoes")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId!)
          .eq("lida", false),
      ]);
      if (tabelaAusente(lista.error)) return null;
      if (lista.error) throw lista.error;
      return {
        itens: lista.data,
        naoLidas: naoLidas.count ?? lista.data.filter((n) => !n.lida).length,
      };
    },
  });

/** Sem `id`, marca todas as da pessoa. */
export async function marcarComoLida(userId: string, id?: string): Promise<void> {
  let q = banco()
    .from("notificacoes")
    .update({ lida: true, lida_em: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("lida", false);
  if (id) q = q.eq("id", id);
  const { error } = await q;
  if (error) throw new Error("Não foi possível marcar como lida.");
}

export type PreferenciasCliente = Pick<
  PreferenciasNotificacao,
  "lembretes_ativos" | "lembrete_manutencao"
>;

/** `null` enquanto a tabela não existe no banco: o bloco fica escondido. */
export const preferenciasQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["preferencias-notificacao", userId],
    enabled: !!userId,
    queryFn: async (): Promise<PreferenciasCliente | null> => {
      const { data, error } = await banco()
        .from("preferencias_notificacao")
        .select("lembretes_ativos, lembrete_manutencao")
        .eq("user_id", userId!)
        .maybeSingle();
      if (tabelaAusente(error)) return null;
      if (error) throw error;
      return data ?? { lembretes_ativos: true, lembrete_manutencao: true };
    },
  });

export async function salvarPreferencias(userId: string, p: PreferenciasCliente): Promise<void> {
  const { error } = await banco()
    .from("preferencias_notificacao")
    .upsert(
      { user_id: userId, ...p, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) throw new Error("Não foi possível salvar sua escolha. Tente novamente.");
}

/** Escuta novas notificações da pessoa logada. Devolve a função que encerra a escuta. */
export function escutarNotificacoes(
  userId: string,
  aoChegar: (n: Notificacao) => void,
): () => void {
  const canal = supabase
    .channel(`notificacoes-${userId}-${crypto.randomUUID()}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notificacoes",
        filter: `user_id=eq.${userId}`,
      },
      (evento) => aoChegar(evento.new as Notificacao),
    )
    .subscribe();
  return () => void supabase.removeChannel(canal);
}
