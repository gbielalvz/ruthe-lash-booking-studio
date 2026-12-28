// Envio e gravação das notificações. Só roda no servidor.
// Nada aqui pode derrubar um agendamento: quem chama trata a falha como aviso perdido, não como erro.
import { getRequest } from "@tanstack/react-start/server";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Tables } from "@/integrations/supabase/types";

import type { CorFio, TipoAtendimento } from "./agenda";
import {
  type Aviso,
  avisoCancelamento,
  avisoNovoAgendamento,
  avisoSinalConfirmado,
  type DadosAtendimento,
  type PapelDestino,
  textoTelegram,
} from "./notificacoes";
import { comNotificacoes } from "./notificacoes-db";

export type AgendamentoRow = Tables<"agendamentos">;

const banco = () => comNotificacoes(supabaseAdmin);

/** Endereço do site que recebeu o pedido, usado nos links do Telegram. */
export function origemDoSite(request: Request = getRequest()): string {
  const url = new URL(request.url);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return local ? url.origin : `https://${url.host}`;
}

// ---------------------------------------------------------------------------
// Estúdio: administradoras e preferências de alerta
// ---------------------------------------------------------------------------

export interface Estudio {
  adminIds: string[];
  telegramAtivo: boolean;
  resumoAtivo: boolean;
}

/**
 * Existe um único chat do Telegram para o estúdio, então a preferência vale para todas as
 * administradoras: basta uma desligar. Sem preferência gravada, fica ligado.
 */
export async function carregarEstudio(): Promise<Estudio> {
  const papeis = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  if (papeis.error) throw papeis.error;
  const adminIds = papeis.data.map((p) => p.user_id);
  if (adminIds.length === 0) return { adminIds, telegramAtivo: true, resumoAtivo: true };
  const prefs = await banco()
    .from("preferencias_notificacao")
    .select("telegram_ativo, resumo_diario_admin")
    .in("user_id", adminIds);
  const linhas = prefs.data ?? [];
  return {
    adminIds,
    telegramAtivo: linhas.every((p) => p.telegram_ativo),
    resumoAtivo: linhas.every((p) => p.resumo_diario_admin),
  };
}

export async function salvarPreferenciasAdmins(p: {
  telegramAtivo: boolean;
  resumoAtivo: boolean;
}): Promise<void> {
  const { adminIds } = await carregarEstudio();
  const { error } = await banco()
    .from("preferencias_notificacao")
    .upsert(
      adminIds.map((user_id) => ({
        user_id,
        telegram_ativo: p.telegramAtivo,
        resumo_diario_admin: p.resumoAtivo,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "user_id" },
    );
  if (error) {
    console.error("Falha ao salvar preferências", error.code, error.message);
    throw new Error("Não foi possível salvar as preferências.");
  }
}

// ---------------------------------------------------------------------------
// Telegram
// ---------------------------------------------------------------------------

export type ResultadoTelegram = "enviado" | "sem_configuracao" | "falhou";

export function telegramConfigurado(): boolean {
  return !!process.env["TELEGRAM_BOT_TOKEN"] && !!process.env["TELEGRAM_ADMIN_CHAT_ID"];
}

/** Nunca lança erro. Quem chama confere antes se os alertas estão ligados. */
export async function enviarTelegramAdmin(
  aviso: { titulo: string; mensagem: string; link: string | null },
  origem: string,
): Promise<ResultadoTelegram> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const chatId = process.env["TELEGRAM_ADMIN_CHAT_ID"];
  if (!token || !chatId) return "sem_configuracao";
  try {
    const resposta = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: textoTelegram(aviso, origem),
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (resposta.ok) return "enviado";
    // Só o status: a URL contém o token do bot e a resposta pode repetir o texto da mensagem.
    console.error(`Telegram recusou a mensagem (status ${resposta.status})`);
  } catch (e) {
    console.error(`Falha ao chamar o Telegram (${e instanceof Error ? e.name : "erro"})`);
  }
  return "falhou";
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

export interface NovaNotificacao {
  userId: string;
  papel: PapelDestino;
  aviso: Aviso;
  agendamentoId: string | null;
  /** Identifica o acontecimento, ex.: "expirado:<id>". */
  evento: string;
}

/**
 * Grava ignorando repetidas e devolve quantas eram novas; `null` se o banco falhou.
 * `chave_dedup` é única na tabela inteira, então leva também o papel e a pessoa: o mesmo
 * acontecimento gera uma linha para cada administradora e outra para a cliente.
 */
export async function registrarNotificacoes(
  lista: readonly NovaNotificacao[],
): Promise<number | null> {
  if (lista.length === 0) return 0;
  const { data, error } = await banco()
    .from("notificacoes")
    .upsert(
      lista.map((n) => ({
        user_id: n.userId,
        papel_destino: n.papel,
        tipo: n.aviso.tipo,
        titulo: n.aviso.titulo,
        mensagem: n.aviso.mensagem,
        link: n.aviso.link,
        agendamento_id: n.agendamentoId,
        chave_dedup: `${n.evento}:${n.papel}:${n.userId}`,
      })),
      { onConflict: "chave_dedup", ignoreDuplicates: true },
    )
    .select("id");
  if (error) {
    console.error("Falha ao gravar notificações", error.code, error.message);
    return null;
  }
  return data.length;
}

/**
 * Uma linha para cada administradora e uma única mensagem no Telegram, só quando o aviso é novo.
 * `semBanco` envia mesmo que a gravação falhe; use apenas em acontecimentos de agora, porque
 * sem o banco não há como saber se o aviso já saiu.
 */
export async function notificarAdmins(
  estudio: Estudio,
  dados: { aviso: Aviso; agendamentoId: string | null; evento: string },
  origem: string,
  semBanco = false,
): Promise<number> {
  const novas = await registrarNotificacoes(
    estudio.adminIds.map((userId) => ({ ...dados, userId, papel: "admin" as const })),
  );
  const enviar = novas === null ? semBanco : novas > 0;
  if (enviar && estudio.telegramAtivo) await enviarTelegramAdmin(dados.aviso, origem);
  return novas ?? 0;
}

// ---------------------------------------------------------------------------
// Dados do atendimento
// ---------------------------------------------------------------------------

export function paraDados(a: AgendamentoRow, nome: string): DadosAtendimento {
  return {
    id: a.id,
    nome,
    servico: a.servico_nome,
    tipo: a.tipo as TipoAtendimento,
    cor: a.cor_fio as CorFio | null,
    inicioISO: a.inicio,
    precoTotal: Number(a.preco_total),
    valorSinal: Number(a.valor_sinal),
  };
}

/** Nome e sinal de alerta de cada cliente. Só o `true/false` da ficha é lido, nunca as respostas. */
export async function carregarClientes(ids: readonly string[]) {
  const unicos = [...new Set(ids)];
  if (unicos.length === 0) return { nomes: new Map<string, string>(), alertas: new Set<string>() };
  const [perfis, fichas] = await Promise.all([
    supabaseAdmin.from("profiles").select("user_id, nome").in("user_id", unicos),
    supabaseAdmin
      .from("fichas_anamnese")
      .select("cliente_id")
      .in("cliente_id", unicos)
      .eq("possui_alerta", true),
  ]);
  if (perfis.error) throw perfis.error;
  if (fichas.error) throw fichas.error;
  return {
    nomes: new Map(perfis.data.map((p) => [p.user_id, p.nome])),
    alertas: new Set(fichas.data.map((f) => f.cliente_id)),
  };
}

export async function buscarAgendamento(id: string): Promise<AgendamentoRow | null> {
  const { data, error } = await supabaseAdmin
    .from("agendamentos")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

const recente = (iso: string | null) =>
  !!iso && Math.abs(Date.now() - new Date(iso).getTime()) < 10 * 60_000;

// ---------------------------------------------------------------------------
// Acontecimentos. Chamados pela tela na hora e repassados pela rotina programada,
// que recupera o que se perdeu (aba fechada, internet caiu). A gravação evita repetição.
// ---------------------------------------------------------------------------

export async function processarNovoAgendamento(
  a: AgendamentoRow,
  origem: string,
  estudio?: Estudio,
): Promise<number> {
  const comCredito = a.status === "confirmado" && a.credito_origem_id !== null;
  if (a.status !== "pendente" && !comCredito) return 0;
  const [{ nomes, alertas }, anterior, est] = await Promise.all([
    carregarClientes([a.cliente_id]),
    // No reagendamento o banco cancela o horário antigo na mesma transação, com o mesmo instante.
    supabaseAdmin
      .from("agendamentos")
      .select("inicio")
      .eq("cliente_id", a.cliente_id)
      .eq("cancelado_em", a.created_at)
      .eq("motivo_cancelamento", "cliente")
      .limit(1)
      .maybeSingle(),
    estudio ?? carregarEstudio(),
  ]);
  const avisos = avisoNovoAgendamento(paraDados(a, nomes.get(a.cliente_id) ?? ""), {
    expiraISO: a.status === "pendente" ? a.expira_em : null,
    possuiAlerta: alertas.has(a.cliente_id),
    reagendadoDeISO: anterior.data?.inicio ?? null,
  });
  const evento = `novo_agendamento:${a.id}`;
  const [admin, cliente] = await Promise.all([
    notificarAdmins(
      est,
      { aviso: avisos.admin, agendamentoId: a.id, evento },
      origem,
      recente(a.created_at),
    ),
    registrarNotificacoes([
      {
        userId: a.cliente_id,
        papel: "cliente",
        aviso: avisos.cliente,
        agendamentoId: a.id,
        evento,
      },
    ]),
  ]);
  return admin + (cliente ?? 0);
}

export async function processarSinalConfirmado(a: AgendamentoRow): Promise<number> {
  // Horário pago com crédito já nasce confirmado e tem aviso próprio.
  if (a.status !== "confirmado" || a.credito_origem_id !== null) return 0;
  const { nomes } = await carregarClientes([a.cliente_id]);
  const novas = await registrarNotificacoes([
    {
      userId: a.cliente_id,
      papel: "cliente",
      aviso: avisoSinalConfirmado(paraDados(a, nomes.get(a.cliente_id) ?? "")),
      agendamentoId: a.id,
      evento: `agendamento_confirmado:${a.id}`,
    },
  ]);
  return novas ?? 0;
}

export async function processarCancelamento(
  a: AgendamentoRow,
  origem: string,
  estudio?: Estudio,
): Promise<number> {
  const por = a.motivo_cancelamento;
  if (a.status !== "cancelado" || (por !== "cliente" && por !== "estudio")) return 0;
  if (por === "cliente" && a.cancelado_em) {
    // Faz parte de um reagendamento: o aviso do horário novo já conta a troca.
    const novo = await supabaseAdmin
      .from("agendamentos")
      .select("id")
      .eq("cliente_id", a.cliente_id)
      .eq("created_at", a.cancelado_em)
      .limit(1)
      .maybeSingle();
    if (novo.data) return 0;
  }
  const { nomes } = await carregarClientes([a.cliente_id]);
  const avisos = avisoCancelamento(paraDados(a, nomes.get(a.cliente_id) ?? ""), {
    por,
    creditoAteISO: a.credito_disponivel ? a.credito_expira_em : null,
  });
  const evento = `cancelamento:${a.id}`;
  const [admin, cliente] = await Promise.all([
    avisos.admin
      ? notificarAdmins(
          estudio ?? (await carregarEstudio()),
          { aviso: avisos.admin, agendamentoId: a.id, evento },
          origem,
          recente(a.cancelado_em),
        )
      : 0,
    registrarNotificacoes([
      {
        userId: a.cliente_id,
        papel: "cliente",
        aviso: avisos.cliente,
        agendamentoId: a.id,
        evento,
      },
    ]),
  ]);
  return admin + (cliente ?? 0);
}
