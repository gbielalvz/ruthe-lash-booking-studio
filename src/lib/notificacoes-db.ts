// Tipos das tabelas de notificações enquanto `types.ts` (gerado pela Lovable) não as conhece.
// Depois que a migração rodar e os tipos forem regenerados, isto continua compatível.
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export type Notificacao = {
  id: string;
  user_id: string;
  papel_destino: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  link: string | null;
  agendamento_id: string | null;
  lida: boolean;
  lida_em: string | null;
  chave_dedup: string | null;
  created_at: string;
};

export type PreferenciasNotificacao = {
  user_id: string;
  lembretes_ativos: boolean;
  lembrete_manutencao: boolean;
  resumo_diario_admin: boolean;
  telegram_ativo: boolean;
  updated_at: string;
};

type Tabela<Row, Obrigatorios extends keyof Row> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Obrigatorios>;
  Update: Partial<Row>;
  Relationships: [];
};

type ComNotificacoes = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & {
      notificacoes: Tabela<
        Notificacao,
        "user_id" | "papel_destino" | "tipo" | "titulo" | "mensagem"
      >;
      preferencias_notificacao: Tabela<PreferenciasNotificacao, "user_id">;
    };
  };
};

export function comNotificacoes(cliente: SupabaseClient<Database>) {
  return cliente as unknown as SupabaseClient<ComNotificacoes>;
}

/** A migração ainda não foi aplicada: as telas se escondem em vez de mostrar erro. */
export function tabelaAusente(erro: { code?: string } | null): boolean {
  return erro?.code === "PGRST205" || erro?.code === "42P01";
}
