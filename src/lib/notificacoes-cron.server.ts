// Rotina chamada a cada 30 minutos, das 07:00 às 21:30, por POST /api/public/cron/notificacoes.
// Só roda no servidor.
// As janelas de tempo são mais largas que o intervalo da rotina: se uma chamada atrasar ou falhar,
// a próxima envia o que faltou, e `chave_dedup` impede repetição.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { ehDiaDeAtendimento, hojeSP } from "./agenda";
import {
  type Aviso,
  avisoCreditoVencendo,
  avisoExpirado,
  avisoLembrete24h,
  avisoLembrete2h,
  avisoManutencao,
  avisoPosAtendimento,
  avisoResumoDiario,
  avisoSinalVencendo,
  type DadosAtendimento,
  ehExtensao,
  estaNaJanelaSilencio,
  minutosDoDiaSP,
  type TipoNotificacao,
} from "./notificacoes";
import { comNotificacoes, type PreferenciasNotificacao } from "./notificacoes-db";
import {
  type AgendamentoRow,
  carregarClientes,
  carregarEstudio,
  type Estudio,
  notificarAdmins,
  paraDados,
  processarCancelamento,
  processarNovoAgendamento,
  processarSinalConfirmado,
  registrarNotificacoes,
} from "./notificacoes.server";

const MIN = 60_000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const LIMITE = 500;
/** Até onde se procura o que já aconteceu. Cobre a noite, em que a rotina não roda. */
const RECUPERA = 13 * HORA;

export type Contagem = Partial<Record<TipoNotificacao, number>>;

export type ResultadoRotina =
  { ok: true; enviadas: Contagem; falhas: string[] } | { ok: false; motivo: "tabela_indisponivel" };

const agendamentos = () => supabaseAdmin.from("agendamentos").select("*").limit(LIMITE);

function linhas(r: { data: AgendamentoRow[] | null; error: unknown }): AgendamentoRow[] {
  if (r.error) throw r.error;
  return r.data ?? [];
}

type Preferencia = keyof Pick<PreferenciasNotificacao, "lembretes_ativos" | "lembrete_manutencao">;

/** Avisa só as clientes que não desligaram a preferência. Sem preferência gravada, fica ligada. */
async function avisarClientes(
  lista: readonly AgendamentoRow[],
  preferencia: Preferencia,
  prefixo: string,
  montar: (dados: DadosAtendimento, a: AgendamentoRow) => Aviso,
): Promise<number> {
  if (lista.length === 0) return 0;
  const ids = [...new Set(lista.map((a) => a.cliente_id))];
  const [prefs, { nomes }] = await Promise.all([
    comNotificacoes(supabaseAdmin).from("preferencias_notificacao").select("*").in("user_id", ids),
    carregarClientes(ids),
  ]);
  // Na dúvida não envia: a próxima chamada tenta de novo.
  if (prefs.error) throw prefs.error;
  const desligadas = new Set(prefs.data.filter((p) => !p[preferencia]).map((p) => p.user_id));
  const novas = await registrarNotificacoes(
    lista
      .filter((a) => !desligadas.has(a.cliente_id))
      .map((a) => ({
        userId: a.cliente_id,
        papel: "cliente" as const,
        aviso: montar(paraDados(a, nomes.get(a.cliente_id) ?? ""), a),
        agendamentoId: a.id,
        evento: `${prefixo}:${a.id}`,
      })),
  );
  return novas ?? 0;
}

/** Avisa a administradora e a cliente sobre o mesmo acontecimento. */
async function avisarAmbas(
  lista: readonly AgendamentoRow[],
  prefixo: string,
  montar: (dados: DadosAtendimento, a: AgendamentoRow) => { admin: Aviso; cliente: Aviso },
  estudio: Estudio,
  origem: string,
): Promise<number> {
  const { nomes } = await carregarClientes(lista.map((a) => a.cliente_id));
  let total = 0;
  for (const a of lista) {
    const avisos = montar(paraDados(a, nomes.get(a.cliente_id) ?? ""), a);
    const evento = `${prefixo}:${a.id}`;
    total += await notificarAdmins(
      estudio,
      { aviso: avisos.admin, agendamentoId: a.id, evento },
      origem,
    );
    total +=
      (await registrarNotificacoes([
        {
          userId: a.cliente_id,
          papel: "cliente",
          aviso: avisos.cliente,
          agendamentoId: a.id,
          evento,
        },
      ])) ?? 0;
  }
  return total;
}

export async function rodarNotificacoesProgramadas(
  origem: string,
  agora: Date = new Date(),
): Promise<ResultadoRotina> {
  const teste = await comNotificacoes(supabaseAdmin).from("notificacoes").select("id").limit(1);
  // Sem a tabela não há como evitar repetição, então a rotina inteira para aqui.
  if (teste.error) {
    console.error("Rotina de notificações sem a tabela", teste.error.code);
    return { ok: false, motivo: "tabela_indisponivel" };
  }

  const t = agora.getTime();
  const em = (ms: number) => new Date(t + ms).toISOString();
  const estudio = await carregarEstudio();
  const enviadas: Contagem = {};
  const falhas: string[] = [];
  // Um passo com erro não impede os outros.
  const passo = async (tipo: TipoNotificacao, fn: () => Promise<number>) => {
    try {
      enviadas[tipo] = (enviadas[tipo] ?? 0) + (await fn());
    } catch (e) {
      falhas.push(tipo);
      console.error(`Falha na rotina de notificações (${tipo})`, e);
    }
  };

  const expirar = await supabaseAdmin.rpc("expirar_pendentes");
  if (expirar.error) console.error("Falha ao expirar pendentes", expirar.error.code);

  // Recupera avisos imediatos que a tela não conseguiu enviar.
  await passo("novo_agendamento", async () => {
    let n = 0;
    for (const a of linhas(await agendamentos().gte("created_at", em(-RECUPERA))))
      n += await processarNovoAgendamento(a, origem, estudio);
    return n;
  });
  await passo("agendamento_confirmado", async () => {
    let n = 0;
    for (const a of linhas(
      await agendamentos().eq("status", "confirmado").gte("sinal_confirmado_em", em(-RECUPERA)),
    ))
      n += await processarSinalConfirmado(a);
    return n;
  });
  await passo("cancelamento", async () => {
    let n = 0;
    for (const a of linhas(
      await agendamentos().eq("status", "cancelado").gte("cancelado_em", em(-RECUPERA)),
    ))
      n += await processarCancelamento(a, origem, estudio);
    return n;
  });

  await passo("expirado", async () =>
    avisarAmbas(
      linhas(
        await agendamentos()
          .eq("status", "cancelado")
          .eq("motivo_cancelamento", "expirado")
          .gte("cancelado_em", em(-RECUPERA)),
      ),
      "expirado",
      avisoExpirado,
      estudio,
      origem,
    ),
  );
  await passo("sinal_vencendo", async () =>
    avisarAmbas(
      linhas(
        await agendamentos()
          .eq("status", "pendente")
          .gte("expira_em", em(0))
          .lte("expira_em", em(35 * MIN)),
      ),
      "sinal_vencendo",
      (d, a) => avisoSinalVencendo(d, a.expira_em!),
      estudio,
      origem,
    ),
  );

  const hoje = hojeSP(agora);
  const minutos = minutosDoDiaSP(agora);
  if (
    estudio.resumoAtivo &&
    ehDiaDeAtendimento(hoje) &&
    minutos >= 7 * 60 + 30 &&
    minutos < 8 * 60 + 30
  ) {
    await passo("resumo_diario", async () => {
      const lista = linhas(
        await agendamentos().eq("data", hoje).in("status", ["pendente", "confirmado"]),
      );
      const { alertas } = await carregarClientes(lista.map((a) => a.cliente_id));
      const aviso = avisoResumoDiario(
        lista.map((a) => ({ inicioISO: a.inicio, possuiAlerta: alertas.has(a.cliente_id) })),
      );
      if (!aviso) return 0;
      return notificarAdmins(
        estudio,
        { aviso, agendamentoId: null, evento: `resumo_diario:${hoje}` },
        origem,
      );
    });
  }

  if (!estaNaJanelaSilencio(agora)) {
    await passo("lembrete_24h", async () =>
      avisarClientes(
        linhas(
          await agendamentos()
            .eq("status", "confirmado")
            .gte("inicio", em(23 * HORA))
            .lte("inicio", em(25 * HORA)),
        ),
        "lembretes_ativos",
        "lembrete_24h",
        avisoLembrete24h,
      ),
    );
    // Começa em 30 min, e não em 90, para alcançar às 08:00 quem tem horário às 08:30 ou 09:00.
    await passo("lembrete_2h", async () =>
      avisarClientes(
        linhas(
          await agendamentos()
            .eq("status", "confirmado")
            .gte("inicio", em(30 * MIN))
            .lte("inicio", em(150 * MIN)),
        ),
        "lembretes_ativos",
        "lembrete_2h",
        avisoLembrete2h,
      ),
    );
    await passo("credito_vencendo", async () =>
      avisarClientes(
        linhas(
          await agendamentos()
            .eq("credito_disponivel", true)
            .is("credito_usado_em", null)
            .gte("credito_expira_em", em(0))
            .lte("credito_expira_em", em(5 * DIA)),
        ),
        "lembretes_ativos",
        "credito_vencendo",
        (d, a) => avisoCreditoVencendo(d, a.credito_expira_em!),
      ),
    );

    const servicos = await supabaseAdmin
      .from("servicos")
      .select("id, tem_cor_marrom, preco_manutencao");
    const extensoes = (servicos.data ?? []).filter(ehExtensao).map((s) => s.id);
    const comManutencao = (servicos.data ?? [])
      .filter((s) => s.preco_manutencao !== null)
      .map((s) => s.id);

    // Até 16h depois, para que o atendimento do fim da noite receba o aviso na manhã seguinte.
    await passo("pos_atendimento", async () => {
      if (servicos.error) throw servicos.error;
      return avisarClientes(
        linhas(
          await agendamentos()
            .eq("status", "concluido")
            .in("servico_id", extensoes)
            .gte("fim", em(-16 * HORA))
            .lte("fim", em(-2 * HORA)),
        ),
        "lembretes_ativos",
        "pos_atendimento",
        avisoPosAtendimento,
      );
    });
    await passo("lembrete_manutencao", async () => {
      if (servicos.error) throw servicos.error;
      const lista = linhas(
        await agendamentos()
          .eq("status", "concluido")
          .in("servico_id", comManutencao)
          .gte("fim", em(-20 * DIA))
          .lte("fim", em(-18 * DIA)),
      );
      if (lista.length === 0) return 0;
      // Quem já voltou ou já marcou outro horário não precisa do convite.
      const depois = linhas(
        await agendamentos()
          .in(
            "cliente_id",
            lista.map((a) => a.cliente_id),
          )
          .neq("status", "cancelado")
          .gte("inicio", em(-20 * DIA)),
      );
      return avisarClientes(
        lista.filter(
          (a) => !depois.some((d) => d.cliente_id === a.cliente_id && d.inicio > a.inicio),
        ),
        "lembrete_manutencao",
        "manutencao_18d",
        avisoManutencao,
      );
    });
  }

  return { ok: true, enviadas, falhas };
}
