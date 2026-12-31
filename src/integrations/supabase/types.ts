export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      agendamentos: {
        Row: {
          cancelado_em: string | null;
          cliente_id: string;
          cor_fio: string | null;
          created_at: string;
          credito_disponivel: boolean;
          credito_expira_em: string | null;
          credito_origem_id: string | null;
          credito_usado_em: string | null;
          data: string;
          expira_em: string | null;
          fim: string;
          fim_com_intervalo: string;
          hora_fim: string;
          hora_inicio: string;
          id: string;
          inicio: string;
          mimo_incluso: string | null;
          motivo_cancelamento: string | null;
          observacao_cliente: string;
          preco_total: number;
          servico_id: string;
          servico_nome: string;
          sinal_confirmado_em: string | null;
          sinal_pago: boolean;
          status: string;
          tipo: string;
          valor_sinal: number;
        };
        ComputedFields: never;
        Insert: {
          cancelado_em?: string | null;
          cliente_id: string;
          cor_fio?: string | null;
          created_at?: string;
          credito_disponivel?: boolean;
          credito_expira_em?: string | null;
          credito_origem_id?: string | null;
          credito_usado_em?: string | null;
          data: string;
          expira_em?: string | null;
          fim: string;
          fim_com_intervalo: string;
          hora_fim: string;
          hora_inicio: string;
          id?: string;
          inicio: string;
          mimo_incluso?: string | null;
          motivo_cancelamento?: string | null;
          observacao_cliente?: string;
          preco_total: number;
          servico_id: string;
          servico_nome: string;
          sinal_confirmado_em?: string | null;
          sinal_pago?: boolean;
          status?: string;
          tipo: string;
          valor_sinal: number;
        };
        Update: {
          cancelado_em?: string | null;
          cliente_id?: string;
          cor_fio?: string | null;
          created_at?: string;
          credito_disponivel?: boolean;
          credito_expira_em?: string | null;
          credito_origem_id?: string | null;
          credito_usado_em?: string | null;
          data?: string;
          expira_em?: string | null;
          fim?: string;
          fim_com_intervalo?: string;
          hora_fim?: string;
          hora_inicio?: string;
          id?: string;
          inicio?: string;
          mimo_incluso?: string | null;
          motivo_cancelamento?: string | null;
          observacao_cliente?: string;
          preco_total?: number;
          servico_id?: string;
          servico_nome?: string;
          sinal_confirmado_em?: string | null;
          sinal_pago?: boolean;
          status?: string;
          tipo?: string;
          valor_sinal?: number;
        };
        Relationships: [
          {
            foreignKeyName: "agendamentos_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "agendamentos_credito_origem_id_fkey";
            columns: ["credito_origem_id"];
            isOneToOne: false;
            referencedRelation: "agendamentos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agendamentos_servico_id_fkey";
            columns: ["servico_id"];
            isOneToOne: false;
            referencedRelation: "servicos";
            referencedColumns: ["id"];
          },
        ];
      };
      bloqueios_agenda: {
        Row: {
          created_at: string;
          data: string;
          dia_inteiro: boolean;
          hora_fim: string | null;
          hora_inicio: string | null;
          id: string;
          motivo: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          data: string;
          dia_inteiro?: boolean;
          hora_fim?: string | null;
          hora_inicio?: string | null;
          id?: string;
          motivo?: string;
        };
        Update: {
          created_at?: string;
          data?: string;
          dia_inteiro?: boolean;
          hora_fim?: string | null;
          hora_inicio?: string | null;
          id?: string;
          motivo?: string;
        };
        Relationships: [];
      };
      configuracoes: {
        Row: {
          chave_pix: string;
          favorecido: string;
          id: boolean;
          percentual_sinal: number;
          prazo_pagamento_min: number;
          tipo_chave_pix: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          chave_pix: string;
          favorecido?: string;
          id?: boolean;
          percentual_sinal?: number;
          prazo_pagamento_min?: number;
          tipo_chave_pix?: string;
          updated_at?: string;
        };
        Update: {
          chave_pix?: string;
          favorecido?: string;
          id?: boolean;
          percentual_sinal?: number;
          prazo_pagamento_min?: number;
          tipo_chave_pix?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      convites_admin: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          usado_em: string | null;
          usado_por: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          usado_em?: string | null;
          usado_por?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          usado_em?: string | null;
          usado_por?: string | null;
        };
        Relationships: [];
      };
      fichas_anamnese: {
        Row: {
          assinado_em: string;
          autoriza_imagem: boolean;
          autoriza_procedimento: boolean;
          cliente_id: string;
          dados_pessoais: NonNullable<Json>;
          id: string;
          possui_alerta: boolean;
          respostas_saude: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assinado_em?: string;
          autoriza_imagem?: boolean;
          autoriza_procedimento?: boolean;
          cliente_id: string;
          dados_pessoais?: NonNullable<Json>;
          id?: string;
          possui_alerta?: boolean;
          respostas_saude?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          assinado_em?: string;
          autoriza_imagem?: boolean;
          autoriza_procedimento?: boolean;
          cliente_id?: string;
          dados_pessoais?: NonNullable<Json>;
          id?: string;
          possui_alerta?: boolean;
          respostas_saude?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fichas_anamnese_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      galeria: {
        Row: {
          ativo: boolean;
          categoria: string;
          created_at: string;
          id: string;
          imagem_url: string;
          ordem: number;
          titulo: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          categoria?: string;
          created_at?: string;
          id?: string;
          imagem_url: string;
          ordem?: number;
          titulo?: string;
        };
        Update: {
          ativo?: boolean;
          categoria?: string;
          created_at?: string;
          id?: string;
          imagem_url?: string;
          ordem?: number;
          titulo?: string;
        };
        Relationships: [];
      };
      notificacoes: {
        Row: {
          agendamento_id: string | null;
          chave_dedup: string | null;
          created_at: string;
          id: string;
          lida: boolean;
          lida_em: string | null;
          link: string | null;
          mensagem: string;
          papel_destino: string;
          tipo: string;
          titulo: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          agendamento_id?: string | null;
          chave_dedup?: string | null;
          created_at?: string;
          id?: string;
          lida?: boolean;
          lida_em?: string | null;
          link?: string | null;
          mensagem: string;
          papel_destino: string;
          tipo: string;
          titulo: string;
          user_id: string;
        };
        Update: {
          agendamento_id?: string | null;
          chave_dedup?: string | null;
          created_at?: string;
          id?: string;
          lida?: boolean;
          lida_em?: string | null;
          link?: string | null;
          mensagem?: string;
          papel_destino?: string;
          tipo?: string;
          titulo?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notificacoes_agendamento_id_fkey";
            columns: ["agendamento_id"];
            isOneToOne: false;
            referencedRelation: "agendamentos";
            referencedColumns: ["id"];
          },
        ];
      };
      preferencias_notificacao: {
        Row: {
          lembrete_manutencao: boolean;
          lembretes_ativos: boolean;
          resumo_diario_admin: boolean;
          telegram_ativo: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          lembrete_manutencao?: boolean;
          lembretes_ativos?: boolean;
          resumo_diario_admin?: boolean;
          telegram_ativo?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          lembrete_manutencao?: boolean;
          lembretes_ativos?: boolean;
          resumo_diario_admin?: boolean;
          telegram_ativo?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          nome: string;
          telefone: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          nome?: string;
          telefone?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          nome?: string;
          telefone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      registros_tecnicos: {
        Row: {
          adesivo: string;
          agendamento_id: string | null;
          cliente_id: string;
          created_at: string;
          curvatura: string;
          espessura: string;
          estilo: string;
          id: string;
          mapping: string;
          modelo_fios: string;
          notas_privadas: string;
          olho_direito: string;
          olho_esquerdo: string;
        };
        ComputedFields: never;
        Insert: {
          adesivo?: string;
          agendamento_id?: string | null;
          cliente_id: string;
          created_at?: string;
          curvatura?: string;
          espessura?: string;
          estilo?: string;
          id?: string;
          mapping?: string;
          modelo_fios?: string;
          notas_privadas?: string;
          olho_direito?: string;
          olho_esquerdo?: string;
        };
        Update: {
          adesivo?: string;
          agendamento_id?: string | null;
          cliente_id?: string;
          created_at?: string;
          curvatura?: string;
          espessura?: string;
          estilo?: string;
          id?: string;
          mapping?: string;
          modelo_fios?: string;
          notas_privadas?: string;
          olho_direito?: string;
          olho_esquerdo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "registros_tecnicos_agendamento_id_fkey";
            columns: ["agendamento_id"];
            isOneToOne: false;
            referencedRelation: "agendamentos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registros_tecnicos_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      servicos: {
        Row: {
          ativo: boolean;
          created_at: string;
          descricao: string;
          duracao_exibicao: string | null;
          duracao_manutencao_min: number | null;
          duracao_min: number;
          foto_url: string | null;
          id: string;
          mimo_incluso: string | null;
          nome: string;
          ordem: number;
          preco_aplicacao: number;
          preco_manutencao: number | null;
          retencao_texto: string;
          tem_cor_marrom: boolean;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          created_at?: string;
          descricao?: string;
          duracao_exibicao?: string | null;
          duracao_manutencao_min?: number | null;
          duracao_min: number;
          foto_url?: string | null;
          id?: string;
          mimo_incluso?: string | null;
          nome: string;
          ordem?: number;
          preco_aplicacao: number;
          preco_manutencao?: number | null;
          retencao_texto?: string;
          tem_cor_marrom?: boolean;
        };
        Update: {
          ativo?: boolean;
          created_at?: string;
          descricao?: string;
          duracao_exibicao?: string | null;
          duracao_manutencao_min?: number | null;
          duracao_min?: number;
          foto_url?: string | null;
          id?: string;
          mimo_incluso?: string | null;
          nome?: string;
          ordem?: number;
          preco_aplicacao?: number;
          preco_manutencao?: number | null;
          retencao_texto?: string;
          tem_cor_marrom?: boolean;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      cancelar_agendamento: { Args: { p_id: string }; Returns: undefined };
      politica_sinal: {
        Args: Record<PropertyKey, never>;
        Returns: {
          percentual_sinal: number;
          prazo_pagamento_min: number;
        }[];
      };
      criar_agendamento: {
        Args: {
          p_cor_fio: string;
          p_inicio: string;
          p_observacao?: string;
          p_reagendar_de?: string;
          p_servico_id: string;
          p_tipo: string;
        };
        Returns: string;
      };
      expirar_pendentes: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      horarios_ocupados: {
        Args: { p_ate: string; p_de: string };
        Returns: {
          com_intervalo: boolean;
          fim: string;
          inicio: string;
        }[];
      };
    };
    Enums: {
      app_role: "admin" | "cliente";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "cliente"],
    },
  },
} as const;
