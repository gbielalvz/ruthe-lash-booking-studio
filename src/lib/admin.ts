import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import type { CorFio, TipoAtendimento } from "./agenda";
import type { DadosAtendimento } from "./notificacoes";

export type Perfil = Tables<"profiles">;
export type FichaRow = Tables<"fichas_anamnese">;
export type AgendamentoRow = Tables<"agendamentos">;
export type ServicoRow = Tables<"servicos">;
export type GaleriaRow = Tables<"galeria">;
export type BloqueioRow = Tables<"bloqueios_agenda">;
export type RegistroTecnico = Tables<"registros_tecnicos">;

export interface AgendamentoAdmin extends AgendamentoRow {
  cliente: Perfil | null;
  possuiAlerta: boolean;
}

async function comClientes(linhas: AgendamentoRow[]): Promise<AgendamentoAdmin[]> {
  const ids = [...new Set(linhas.map((a) => a.cliente_id))];
  if (ids.length === 0) return [];
  const [perfis, fichas] = await Promise.all([
    supabase.from("profiles").select("*").in("user_id", ids),
    supabase.from("fichas_anamnese").select("cliente_id, possui_alerta").in("cliente_id", ids),
  ]);
  if (perfis.error) throw perfis.error;
  if (fichas.error) throw fichas.error;
  const porId = new Map(perfis.data.map((p) => [p.user_id, p]));
  const alertas = new Set(fichas.data.filter((f) => f.possui_alerta).map((f) => f.cliente_id));
  return linhas.map((a) => ({
    ...a,
    cliente: porId.get(a.cliente_id) ?? null,
    possuiAlerta: alertas.has(a.cliente_id),
  }));
}

async function listarAgendaAdmin(de: string, ate: string): Promise<AgendamentoAdmin[]> {
  await supabase.rpc("expirar_pendentes");
  const { data, error } = await supabase
    .from("agendamentos")
    .select("*")
    .gte("data", de)
    .lte("data", ate)
    .order("inicio")
    .order("id")
    .limit(1000);
  if (error) throw error;
  return comClientes(data);
}

/** Por quantos dias uma reserva vencida ainda aparece para ser confirmada. */
const DIAS_VENCIDOS = 3;

export interface ParaConfirmar {
  /** Aguardando a conferência do Pix, a que vence antes primeiro. */
  pendentes: AgendamentoAdmin[];
  /** Perderam o prazo há pouco, mas o atendimento ainda não chegou. */
  vencidos: AgendamentoAdmin[];
}

async function listarParaConfirmar(): Promise<ParaConfirmar> {
  await supabase.rpc("expirar_pendentes");
  const agora = Date.now();
  const desde = new Date(agora - DIAS_VENCIDOS * 86_400_000).toISOString();
  const [pendentes, expirados] = await Promise.all([
    supabase
      .from("agendamentos")
      .select("*")
      .eq("status", "pendente")
      .order("expira_em")
      .order("id")
      .limit(200),
    supabase
      .from("agendamentos")
      .select("*")
      .eq("status", "cancelado")
      .eq("motivo_cancelamento", "expirado")
      .gte("cancelado_em", desde)
      .gt("inicio", new Date(agora).toISOString())
      .order("cancelado_em", { ascending: false })
      .limit(50),
  ]);
  if (pendentes.error) throw pendentes.error;
  if (expirados.error) throw expirados.error;

  // Quem perdeu o prazo e já marcou de novo não precisa da reserva antiga.
  let vencidos = expirados.data;
  if (vencidos.length > 0) {
    const novos = await supabase
      .from("agendamentos")
      .select("cliente_id, created_at")
      .in("cliente_id", [...new Set(vencidos.map((a) => a.cliente_id))])
      .neq("status", "cancelado")
      .gte("created_at", desde);
    if (novos.error) throw novos.error;
    vencidos = vencidos.filter(
      (a) => !novos.data.some((n) => n.cliente_id === a.cliente_id && n.created_at > a.created_at),
    );
  }

  const [p, v] = await Promise.all([comClientes(pendentes.data), comClientes(vencidos)]);
  return { pendentes: p, vencidos: v };
}

/** Início comum das consultas da agenda: invalidar esta chave atualiza o painel inteiro. */
export const CHAVE_AGENDA = "admin-agenda";

export const agendaQuery = (de: string, ate: string) =>
  queryOptions({
    queryKey: [CHAVE_AGENDA, "periodo", de, ate],
    queryFn: () => listarAgendaAdmin(de, ate),
    refetchInterval: 60_000,
  });

export const paraConfirmarQuery = queryOptions({
  queryKey: [CHAVE_AGENDA, "confirmar"],
  queryFn: listarParaConfirmar,
  refetchInterval: 60_000,
});

/** Folgas e pausas de hoje em diante. */
export const bloqueiosQuery = (hoje: string) =>
  queryOptions({
    queryKey: ["admin-bloqueios", hoje],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bloqueios_agenda")
        .select("*")
        .gte("data", hoje)
        .order("data")
        .order("hora_inicio", { nullsFirst: true })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

/** O que os textos prontos do WhatsApp precisam saber do atendimento. */
export function dadosDoAtendimento(a: AgendamentoAdmin): DadosAtendimento {
  return {
    id: a.id,
    nome: a.cliente?.nome ?? "",
    servico: a.servico_nome,
    tipo: a.tipo as TipoAtendimento,
    cor: a.cor_fio as CorFio | null,
    inicioISO: a.inicio,
    precoTotal: Number(a.preco_total),
    valorSinal: Number(a.valor_sinal),
  };
}

/**
 * Diminui a foto e a regrava em JPEG no próprio aparelho. A página fica leve e a localização que o
 * celular guarda dentro da foto não é publicada.
 */
async function prepararFoto(arquivo: File): Promise<Blob> {
  const LADO_MAXIMO = 1600;
  let imagem: ImageBitmap;
  try {
    imagem = await createImageBitmap(arquivo);
  } catch {
    throw new Error("Não foi possível abrir esta foto. Envie em JPG ou PNG.");
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  const pincel = tela.getContext("2d");
  if (!pincel) throw new Error("Não foi possível preparar esta foto neste aparelho.");
  // Imagens com fundo transparente ficam sobre branco: o JPEG não guarda transparência.
  pincel.fillStyle = "#fff";
  pincel.fillRect(0, 0, tela.width, tela.height);
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  const foto = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.85));
  if (!foto) throw new Error("Não foi possível preparar esta foto neste aparelho.");
  return foto;
}

/** Envia uma foto para o armazenamento e devolve o endereço público servido pelo site. */
export async function enviarFoto(pasta: "servicos" | "galeria", arquivo: File): Promise<string> {
  const foto = await prepararFoto(arquivo);
  const caminho = `${pasta}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("catalogo")
    .upload(caminho, foto, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return `/api/public/foto/${caminho}`;
}
