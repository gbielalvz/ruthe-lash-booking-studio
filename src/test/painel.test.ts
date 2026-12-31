import { describe, expect, it } from "vitest";

import {
  diaVazio,
  DIAS_NA_FAIXA,
  formatTelefone,
  montarFaixa,
  nomearDia,
  prazoDoSinal,
  resumirAtendimentos,
} from "@/lib/painel";

const HOJE = "2026-12-30"; // quarta-feira
const limpo = (t: string) => t.replace(/\u00a0/g, " ");

describe("nome dos dias na agenda", () => {
  it.each([
    ["2026-12-29", "Ontem", "terça-feira, 29 de dezembro"],
    ["2026-12-30", "Hoje", "quarta-feira, 30 de dezembro"],
    ["2026-12-31", "Amanhã", "quinta-feira, 31 de dezembro"],
    ["2027-01-01", "Depois de amanhã", "sexta-feira, 1 de janeiro"],
    ["2027-01-05", "Terça-feira", "5 de janeiro"],
  ])("%s é %s", (data, nome, complemento) =>
    expect(nomearDia(data, HOJE)).toEqual({ nome, complemento }),
  );

  it("mostra o ano só quando a data está longe", () =>
    expect(nomearDia("2025-12-30", HOJE).complemento).toBe("30 de dezembro de 2025"));
});

describe("faixa de dias", () => {
  const faixa = montarFaixa(
    HOJE,
    [
      { data: "2026-12-30", status: "confirmado", cliente_id: "a" },
      { data: "2026-12-30", status: "pendente", cliente_id: "a" },
      { data: "2026-12-30", status: "concluido", cliente_id: "b" },
      { data: "2026-12-31", status: "cancelado", cliente_id: "c" },
      { data: "2027-01-05", status: "confirmado", cliente_id: "d" },
    ],
    [
      { data: "2026-12-31", dia_inteiro: false },
      { data: "2027-01-06", dia_inteiro: true },
    ],
  );
  const dia = (data: string) => faixa.find((d) => d.data === data);

  it("começa hoje e vira o ano sem pular dia", () => {
    expect(faixa).toHaveLength(DIAS_NA_FAIXA);
    expect(faixa.map((d) => d.rotulo).slice(0, 4)).toEqual([
      "Hoje",
      "Amanhã",
      "Depois de amanhã",
      "Sáb",
    ]);
    expect(faixa.map((d) => d.dia).slice(0, 4)).toEqual(["30", "31", "1", "2"]);
  });

  it("conta cada cliente uma vez e ignora o que foi cancelado", () => {
    expect(dia("2026-12-30")).toMatchObject({ clientes: 2, situacao: "2 clientes" });
    expect(dia("2027-01-05")).toMatchObject({ clientes: 1, situacao: "1 cliente" });
    expect(dia("2026-12-31")).toMatchObject({ clientes: 0, situacao: "Livre" });
  });

  it("diferencia dia livre, bloqueado e fechado", () => {
    expect(dia("2027-01-06")?.situacao).toBe("Bloqueado");
    expect(dia("2027-01-03")?.situacao).toBe("Fechado"); // domingo
    expect(diaVazio("2026-12-31", [{ data: "2026-12-31", dia_inteiro: false }])).toBe("Livre");
  });
});

describe("resumo do dia", () => {
  it("diz quantos são, quando começa e quando termina", () =>
    expect(
      resumirAtendimentos([
        { inicio: "2026-12-30T17:00:00Z", fim: "2026-12-30T20:30:00Z" },
        { inicio: "2026-12-30T11:00:00Z", fim: "2026-12-30T13:00:00Z" },
      ]),
    ).toBe("2 atendimentos, das 08:00 às 17:30"));

  it("não diz nada sem atendimentos", () => expect(resumirAtendimentos([])).toBe(""));
});

describe("prazo do sinal", () => {
  const reserva = { created_at: "2026-12-30T12:00:00Z", expira_em: "2026-12-30T14:00:00Z" };
  it.each([
    ["12:00:00", "Faltam 2h", 100, false],
    ["12:30:00", "Falta 1h30", 75, false],
    ["13:25:00", "Faltam 35 min", 29, false],
    ["13:30:00", "Faltam 30 min", 25, true],
    ["13:59:30", "Falta 1 min", 0, true],
    ["14:00:00", "Prazo encerrado", 0, true],
  ])("às %s UTC: %s", (hora, texto, restante, urgente) => {
    const p = prazoDoSinal(reserva, new Date(`2026-12-30T${hora}Z`));
    expect(p && { ...p, texto: limpo(p.texto) }).toEqual({ texto, restante, urgente });
  });

  it("não existe para quem já pagou com crédito", () =>
    expect(prazoDoSinal({ ...reserva, expira_em: null }, new Date())).toBeNull());
});

describe("telefone", () => {
  it.each([
    ["62991110001", "(62) 99111-0001"],
    ["+55 62 99111-0001", "(62) 99111-0001"],
    ["6233110001", "(62) 3311-0001"],
    ["(62) 99111-0001", "(62) 99111-0001"],
    ["55991110001", "(55) 99111-0001"], // DDD 55, no Rio Grande do Sul
    ["+1 555 0100", "+1 555 0100"],
    ["", ""],
  ])("%j aparece como %j", (digitado, mostrado) => expect(formatTelefone(digitado)).toBe(mostrado));
});
