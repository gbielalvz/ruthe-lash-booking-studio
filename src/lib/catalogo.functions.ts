import { createServerFn } from "@tanstack/react-start";

import type { PoliticaSinal } from "./politica";

export interface Servico {
  id: string;
  nome: string;
  descricao: string;
  preco_aplicacao: number;
  preco_manutencao: number | null;
  duracao_min: number;
  duracao_exibicao: string | null;
  duracao_manutencao_min: number | null;
  retencao_texto: string;
  tem_cor_marrom: boolean;
  mimo_incluso: string | null;
  foto_url: string | null;
  ativo: boolean;
  ordem: number;
}

export interface FotoGaleria {
  id: string;
  titulo: string;
  categoria: string;
  imagem_url: string;
}

export interface Catalogo {
  servicos: Servico[];
  galeria: FotoGaleria[];
  config: PoliticaSinal | null;
  /** Endereço público do site, para a imagem que acompanha o link. */
  origem: string;
  erro: string | null;
}

// Dados públicos da vitrine: serviços ativos, galeria e política do sinal.
// A chave Pix nunca passa por aqui; ela só sai por getDadosPixAgendamento, com sessão.
export const getCatalogo = createServerFn({ method: "GET" }).handler(
  async (): Promise<Catalogo> => {
    const { criarClientePublico } = await import("@/integrations/supabase/client.server");
    const { origemDoSite } = await import("./origem.server");
    // Com o acesso de visitante, a vitrine só alcança o que as regras do banco liberam.
    const publico = criarClientePublico();
    const [servicos, galeria, config] = await Promise.all([
      publico.from("servicos").select("*").eq("ativo", true).order("ordem").order("nome"),
      publico
        .from("galeria")
        .select("id, titulo, categoria, imagem_url")
        .eq("ativo", true)
        .order("ordem")
        .order("created_at"),
      publico.rpc("politica_sinal").maybeSingle(),
    ]);
    const falha = servicos.error ?? galeria.error ?? config.error;
    if (falha) console.error("Falha ao carregar o catálogo", falha);
    return {
      servicos: (servicos.data ?? []).map((s) => ({
        id: s.id,
        nome: s.nome,
        descricao: s.descricao,
        preco_aplicacao: Number(s.preco_aplicacao),
        preco_manutencao: s.preco_manutencao === null ? null : Number(s.preco_manutencao),
        duracao_min: s.duracao_min,
        duracao_exibicao: s.duracao_exibicao,
        duracao_manutencao_min: s.duracao_manutencao_min,
        retencao_texto: s.retencao_texto,
        tem_cor_marrom: s.tem_cor_marrom,
        mimo_incluso: s.mimo_incluso,
        foto_url: s.foto_url,
        ativo: s.ativo,
        ordem: s.ordem,
      })),
      galeria: galeria.data ?? [],
      config: config.data ?? null,
      origem: origemDoSite(),
      erro: falha ? "Não foi possível carregar o catálogo agora." : null,
    };
  },
);
