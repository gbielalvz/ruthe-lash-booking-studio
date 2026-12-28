import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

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

export async function listarAgendaAdmin(de: string, ate: string): Promise<AgendamentoAdmin[]> {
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
  const ids = [...new Set(data.map((a) => a.cliente_id))];
  if (ids.length === 0) return [];
  const [perfis, fichas] = await Promise.all([
    supabase.from("profiles").select("*").in("user_id", ids),
    supabase.from("fichas_anamnese").select("cliente_id, possui_alerta").in("cliente_id", ids),
  ]);
  if (perfis.error) throw perfis.error;
  if (fichas.error) throw fichas.error;
  const porId = new Map(perfis.data.map((p) => [p.user_id, p]));
  const alertas = new Set(fichas.data.filter((f) => f.possui_alerta).map((f) => f.cliente_id));
  return data.map((a) => ({ ...a, cliente: porId.get(a.cliente_id) ?? null, possuiAlerta: alertas.has(a.cliente_id) }));
}

/** Envia uma foto para o armazenamento e devolve o endereço público servido pelo site. */
export async function enviarFoto(pasta: "servicos" | "galeria", arquivo: File): Promise<string> {
  if (!arquivo.type.startsWith("image/")) throw new Error("Envie um arquivo de imagem.");
  if (arquivo.size > 8 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 8 MB.");
  const ext = ({ "image/png": "png", "image/webp": "webp", "image/avif": "avif" } as Record<string, string>)[arquivo.type] ?? "jpg";
  const caminho = `${pasta}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("catalogo").upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return `/api/public/foto/${caminho}`;
}

export function telefoneParaWhatsApp(telefone: string): string | null {
  const d = telefone.replace(/\D/g, "");
  if (d.length < 10) return null;
  return `https://wa.me/${d.startsWith("55") && d.length >= 12 ? d : `55${d}`}`;
}
