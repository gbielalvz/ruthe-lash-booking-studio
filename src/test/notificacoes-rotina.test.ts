import { beforeEach, describe, expect, it, vi } from "vitest";

type Linha = Record<string, unknown>;

// Banco simulado em memória, com a mesma regra de unicidade de `chave_dedup`.
const db = vi.hoisted(() => ({
  tabelas: {} as Record<string, Record<string, unknown>[]>,
  semTabela: false,
}));

vi.mock("@/integrations/supabase/client.server", () => {
  function from(tabela: string) {
    const filtros: ((l: Linha) => boolean)[] = [];
    let um = false;
    let novas: Linha[] | null = null;
    const v = (l: Linha, c: string) => l[c] as string;
    const b: Record<string, unknown> = {
      then(ok: (r: unknown) => unknown) {
        if (db.semTabela && /notificac/.test(tabela))
          return Promise.resolve({ data: null, error: { code: "PGRST205" } }).then(ok);
        const linhas = (db.tabelas[tabela] ??= []);
        if (novas) {
          const inseridas = novas.filter(
            (n) => !linhas.some((l) => l["chave_dedup"] === n["chave_dedup"]),
          );
          linhas.push(...inseridas);
          return Promise.resolve({ data: inseridas, error: null }).then(ok);
        }
        const r = linhas.filter((l) => filtros.every((f) => f(l)));
        return Promise.resolve({ data: um ? (r[0] ?? null) : r, error: null }).then(ok);
      },
    };
    const add = (f: (l: Linha) => boolean) => (filtros.push(f), b);
    Object.assign(b, {
      select: () => b,
      limit: () => b,
      order: () => b,
      maybeSingle: () => ((um = true), b),
      eq: (c: string, x: unknown) => add((l) => l[c] === x),
      neq: (c: string, x: unknown) => add((l) => l[c] !== x),
      is: (c: string, x: unknown) => add((l) => (l[c] ?? null) === x),
      in: (c: string, x: unknown[]) => add((l) => x.includes(l[c])),
      gte: (c: string, x: string) => add((l) => l[c] != null && v(l, c) >= x),
      lte: (c: string, x: string) => add((l) => l[c] != null && v(l, c) <= x),
      upsert: (x: Linha[]) => ((novas = x), b),
    });
    return b;
  }
  return { supabaseAdmin: { from, rpc: () => Promise.resolve({ data: null, error: null }) } };
});
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => new Request("https://site.exemplo/"),
}));

const { rodarNotificacoesProgramadas } = await import("@/lib/notificacoes-cron.server");
const { Route } = await import("@/routes/api/public/cron/notificacoes");
const { processarCancelamento, processarNovoAgendamento } =
  await import("@/lib/notificacoes.server");
const { origemDoSite } = await import("@/lib/origem.server");

const ORIGEM = "https://site.exemplo";
const telegram = vi.fn();
const HORA = 3_600_000;
const sp = (d: string) => new Date(`${d}-03:00`);

let serie = 0;
function agendamento(p: Linha = {}): Linha {
  const inicio = (p["inicio"] as string) ?? sp("2027-01-20T10:00:00").toISOString();
  return {
    id: `ag-${++serie}`,
    cliente_id: "cliente-1",
    servico_id: "extensao",
    servico_nome: "Volume Brasileiro",
    tipo: "aplicacao",
    cor_fio: "preto",
    inicio,
    fim: new Date(new Date(inicio).getTime() + 2 * HORA).toISOString(),
    data: new Date(new Date(inicio).getTime() - 3 * HORA).toISOString().slice(0, 10),
    status: "confirmado",
    motivo_cancelamento: null,
    preco_total: 140,
    valor_sinal: 35,
    sinal_confirmado_em: null,
    expira_em: null,
    credito_origem_id: null,
    credito_disponivel: false,
    credito_expira_em: null,
    credito_usado_em: null,
    cancelado_em: null,
    created_at: "2026-12-01T12:00:00.000Z",
    ...p,
  };
}
const marcar = (...l: Linha[]) => (db.tabelas["agendamentos"] = l);
const gravadas = (tipo: string, papel?: string) =>
  (db.tabelas["notificacoes"] ?? []).filter(
    (n) => n["tipo"] === tipo && (!papel || n["papel_destino"] === papel),
  );
async function rodar(agora: Date) {
  const r = await rodarNotificacoesProgramadas(ORIGEM, agora);
  if (!r.ok) throw new Error(r.motivo);
  expect(r.falhas).toEqual([]);
  return r.enviadas;
}

beforeEach(() => {
  db.semTabela = false;
  db.tabelas = {
    user_roles: [
      { user_id: "admin-1", role: "admin" },
      { user_id: "admin-2", role: "admin" },
    ],
    profiles: [{ user_id: "cliente-1", nome: "Maria Souza" }],
    fichas_anamnese: [{ cliente_id: "cliente-1", possui_alerta: true }],
    servicos: [
      { id: "extensao", tem_cor_marrom: true, preco_manutencao: 100 },
      { id: "labios", tem_cor_marrom: false, preco_manutencao: null },
    ],
  };
  telegram.mockReset().mockImplementation(() => Promise.resolve(new Response("{}")));
  vi.stubGlobal("fetch", telegram);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "token-de-teste");
  vi.stubEnv("TELEGRAM_ADMIN_CHAT_ID", "1");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("sem repetição", () => {
  it("avisa as duas administradoras e a cliente, com um só Telegram, mesmo rodando de novo", async () => {
    const agora = sp("2027-01-06T10:00:00");
    marcar(
      agendamento({
        status: "pendente",
        expira_em: new Date(agora.getTime() + 0.5 * HORA).toISOString(),
      }),
    );
    expect((await rodar(agora)).sinal_vencendo).toBe(3);
    expect(gravadas("sinal_vencendo", "admin").map((n) => n["user_id"])).toEqual([
      "admin-1",
      "admin-2",
    ]);
    expect(gravadas("sinal_vencendo", "cliente")).toHaveLength(1);
    expect(telegram).toHaveBeenCalledTimes(1);

    expect((await rodar(new Date(agora.getTime() + HORA / 4))).sinal_vencendo).toBe(0);
    expect(telegram).toHaveBeenCalledTimes(1);
  });

  it("prazo que venceu à noite, com a rotina parada, é avisado de manhã", async () => {
    marcar(
      agendamento({
        status: "cancelado",
        motivo_cancelamento: "expirado",
        cancelado_em: sp("2027-01-05T21:40:00").toISOString(),
      }),
    );
    expect((await rodar(sp("2027-01-06T07:00:00"))).expirado).toBe(3);
    expect((await rodar(sp("2027-01-06T07:30:00"))).expirado).toBe(0);
  });

  it("para sem enviar nada quando a tabela não existe", async () => {
    db.semTabela = true;
    marcar(agendamento({ status: "cancelado", motivo_cancelamento: "expirado" }));
    expect(await rodarNotificacoesProgramadas(ORIGEM, sp("2027-01-06T10:00:00"))).toEqual({
      ok: false,
      motivo: "tabela_indisponivel",
    });
    expect(telegram).not.toHaveBeenCalled();
  });
});

describe("endereço chamado pelo agendador", () => {
  const { POST } = (
    Route.options as unknown as {
      server: { handlers: { POST: (c: { request: Request }) => Promise<Response> } };
    }
  ).server.handlers;
  const chamar = async (authorization?: string) => {
    const request = new Request(`${ORIGEM}/api/public/cron/notificacoes`, {
      method: "POST",
      headers: authorization ? { authorization } : {},
    });
    return (await POST({ request })).status;
  };

  it("só aceita quem tem o segredo", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "segredo-de-teste");
    expect(await chamar()).toBe(401);
    expect(await chamar("Bearer outro")).toBe(401);
    expect(await chamar("Bearer segredo-de-teste")).toBe(200);
  });

  it("fica fechado enquanto o segredo não existe", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "");
    expect(await chamar("Bearer ")).toBe(500);
  });
});

describe("resumo diário", () => {
  const manha = () => agendamento({ inicio: sp("2027-01-06T09:00:00").toISOString() });

  it("sai às 07:30 em dia de atendimento, fora da janela dos lembretes", async () => {
    marcar(manha());
    expect((await rodar(sp("2027-01-06T07:30:00"))).resumo_diario).toBe(2);
    expect(telegram).toHaveBeenCalledTimes(1);
    expect(gravadas("resumo_diario")[0]!["mensagem"]).toContain("1 ficha com alerta clínico");
  });

  it("não sai antes das 07:30, na segunda-feira, nem sem atendimentos", async () => {
    marcar(manha());
    expect((await rodar(sp("2027-01-06T07:15:00"))).resumo_diario).toBeUndefined();
    expect((await rodar(sp("2027-01-04T07:30:00"))).resumo_diario).toBeUndefined();
    expect((await rodar(sp("2027-01-07T07:30:00"))).resumo_diario).toBe(0);
  });

  it("respeita as preferências desligadas por qualquer administradora", async () => {
    marcar(manha());
    db.tabelas["preferencias_notificacao"] = [
      { user_id: "admin-2", telegram_ativo: false, resumo_diario_admin: true },
    ];
    expect((await rodar(sp("2027-01-06T07:30:00"))).resumo_diario).toBe(2);
    expect(telegram).not.toHaveBeenCalled();
  });
});

describe("lembretes da cliente", () => {
  it("nada é enviado durante o silêncio", async () => {
    marcar(agendamento({ inicio: sp("2027-01-06T08:30:00").toISOString() }));
    expect((await rodar(sp("2027-01-06T07:00:00"))).lembrete_2h).toBeUndefined();
  });

  it("quem tem horário às 09:00 ainda recebe o lembrete do dia às 08:00", async () => {
    marcar(agendamento({ inicio: sp("2027-01-06T09:00:00").toISOString() }));
    expect((await rodar(sp("2027-01-06T08:00:00"))).lembrete_2h).toBe(1);
  });

  it("respeita a cliente que desligou os lembretes", async () => {
    db.tabelas["preferencias_notificacao"] = [
      { user_id: "cliente-1", lembretes_ativos: false, lembrete_manutencao: true },
    ];
    marcar(agendamento({ inicio: sp("2027-01-07T10:00:00").toISOString() }));
    expect((await rodar(sp("2027-01-06T10:00:00"))).lembrete_24h).toBe(0);
  });

  it("cuidados pós chegam na manhã seguinte e só para extensões", async () => {
    const noite = { inicio: sp("2027-01-06T18:30:00").toISOString(), status: "concluido" };
    marcar(agendamento(noite), agendamento({ ...noite, servico_id: "labios" }));
    expect((await rodar(sp("2027-01-07T08:00:00"))).pos_atendimento).toBe(1);
  });

  it("convida para a manutenção só quem ainda não voltou nem marcou", async () => {
    const antigo = agendamento({
      inicio: sp("2027-01-06T10:00:00").toISOString(),
      status: "concluido",
    });
    const agora = sp("2027-01-25T10:00:00");
    marcar(
      antigo,
      agendamento({ inicio: sp("2027-01-20T10:00:00").toISOString(), status: "concluido" }),
    );
    expect((await rodar(agora)).lembrete_manutencao).toBe(0);
    marcar(antigo);
    expect((await rodar(agora)).lembrete_manutencao).toBe(1);
  });
});

describe("acontecimentos na hora", () => {
  type Ag = Parameters<typeof processarNovoAgendamento>[0];

  it("reagendamento gera um aviso de troca, e não um cancelamento à parte", async () => {
    const instante = new Date().toISOString();
    const antigo = agendamento({
      status: "cancelado",
      motivo_cancelamento: "cliente",
      cancelado_em: instante,
    });
    const novo = agendamento({ created_at: instante, credito_origem_id: antigo["id"] });
    marcar(antigo, novo);
    expect(await processarCancelamento(antigo as unknown as Ag, ORIGEM)).toBe(0);
    expect(await processarNovoAgendamento(novo as unknown as Ag, ORIGEM)).toBe(3);
    expect(gravadas("novo_agendamento", "admin")[0]!["titulo"]).toBe("Horário reagendado");
    expect(telegram).toHaveBeenCalledTimes(1);
  });

  it("sem a tabela, o Telegram ainda recebe o que acabou de acontecer, mas não o antigo", async () => {
    db.semTabela = true;
    const pendente = { status: "pendente", expira_em: new Date().toISOString() };
    await processarNovoAgendamento(
      agendamento({ ...pendente, created_at: new Date().toISOString() }) as unknown as Ag,
      ORIGEM,
    );
    expect(telegram).toHaveBeenCalledTimes(1);
    await processarNovoAgendamento(agendamento(pendente) as unknown as Ag, ORIGEM);
    expect(telegram).toHaveBeenCalledTimes(1);
  });

  it("falha do Telegram não lança erro nem registra o token", async () => {
    telegram.mockRejectedValue(new Error("https://api.telegram.org/bottoken-de-teste/"));
    const novo = agendamento({ status: "pendente", expira_em: new Date().toISOString() });
    await expect(processarNovoAgendamento(novo as unknown as Ag, ORIGEM)).resolves.toBe(3);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("token-de-teste");
  });
});

describe("endereço usado nos links do Telegram", () => {
  const agenda = new Request("https://endereco-da-agenda.exemplo/api/public/cron/notificacoes");

  it("vale o endereço público informado pela Lovable", () => {
    vi.stubEnv("LOVABLE_SITE_URL", "https://publico.exemplo/");
    expect(origemDoSite(agenda)).toBe("https://publico.exemplo");
  });

  it("sem ele, usa o endereço que recebeu o pedido", () => {
    vi.stubEnv("LOVABLE_SITE_URL", undefined);
    expect(origemDoSite(agenda)).toBe("https://endereco-da-agenda.exemplo");
    expect(origemDoSite(new Request("http://localhost:3000/admin"))).toBe("http://localhost:3000");
  });
});
