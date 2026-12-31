import { describe, expect, it } from "vitest";

import {
  calcularSinal,
  ehDiaDeAtendimento,
  gerarHorarios,
  podeCancelarOnline,
  restanteNoEstudio,
} from "@/lib/agenda";
import { creditoDisponivel, type Agendamento } from "@/lib/cliente-queries";

const CEDO = new Date("2027-01-04T12:00:00-03:00"); // segunda, véspera do dia testado
const TERCA = "2027-01-05";

describe("sinal de 25%", () => {
  it("cobra 25% do valor do atendimento", () => {
    expect(calcularSinal(200)).toBe(50);
    expect(calcularSinal(160)).toBe(40);
    expect(calcularSinal(140)).toBe(35);
    expect(calcularSinal(110)).toBe(27.5);
    expect(calcularSinal(30)).toBe(7.5);
  });

  it("desconta o sinal do total: restam 75% para pagar no estúdio", () => {
    expect(restanteNoEstudio(200, calcularSinal(200))).toBe(150);
    expect(restanteNoEstudio(140, calcularSinal(140))).toBe(105);
  });
});

describe("horário de atendimento", () => {
  it("atende de terça a sábado e fecha domingo e segunda", () => {
    expect(ehDiaDeAtendimento("2027-01-03")).toBe(false); // domingo
    expect(ehDiaDeAtendimento("2027-01-04")).toBe(false); // segunda
    expect(ehDiaDeAtendimento("2027-01-05")).toBe(true); // terça
    expect(ehDiaDeAtendimento("2027-01-09")).toBe(true); // sábado
    expect(
      gerarHorarios({ data: "2027-01-04", duracaoMin: 120, ocupados: [], agora: CEDO }),
    ).toEqual([]);
  });

  it("começa às 08h e só oferece horários em que cabem a duração + 15 min até as 21h", () => {
    const doisHoras = gerarHorarios({ data: TERCA, duracaoMin: 120, ocupados: [], agora: CEDO });
    expect(doisHoras[0]?.hora).toBe("08:00");
    expect(doisHoras.at(-1)?.hora).toBe("18:30");
    const capping = gerarHorarios({ data: TERCA, duracaoMin: 210, ocupados: [], agora: CEDO });
    expect(capping.at(-1)?.hora).toBe("17:00");
  });

  it("usa o horário de Brasília", () => {
    const h = gerarHorarios({ data: TERCA, duracaoMin: 30, ocupados: [], agora: CEDO });
    expect(h[0]?.inicioISO).toBe("2027-01-05T11:00:00.000Z");
  });
});

describe("agendamentos sobrepostos", () => {
  // Atendimento das 10h às 12h, ocupando até 12h15 com o intervalo técnico.
  const ocupados = [
    { inicio: "2027-01-05T13:00:00.000Z", fim: "2027-01-05T15:15:00.000Z", com_intervalo: true },
  ];
  const livre = (hora: string, duracaoMin: number) =>
    gerarHorarios({ data: TERCA, duracaoMin, ocupados, agora: CEDO }).find((h) => h.hora === hora)
      ?.disponivel;

  it("bloqueia horários que se sobrepõem a outro atendimento", () => {
    expect(livre("10:00", 120)).toBe(false);
    expect(livre("11:30", 30)).toBe(false);
    expect(livre("09:00", 120)).toBe(false); // terminaria às 11h, dentro do outro
  });

  it("respeita os 15 min de intervalo antes e depois", () => {
    expect(livre("08:00", 120)).toBe(false); // terminaria às 10h, sem intervalo antes do próximo
    expect(livre("12:00", 30)).toBe(false); // ainda dentro do intervalo do anterior
    expect(livre("12:30", 30)).toBe(true);
    expect(livre("09:00", 30)).toBe(true); // 09h30 + 15 min = 09h45
  });

  it("bloqueios manuais fecham o período", () => {
    const almoco = [
      { inicio: "2027-01-05T15:00:00.000Z", fim: "2027-01-05T16:00:00.000Z", com_intervalo: false },
    ];
    const h = gerarHorarios({ data: TERCA, duracaoMin: 30, ocupados: almoco, agora: CEDO });
    expect(h.find((x) => x.hora === "12:00")?.disponivel).toBe(false);
    expect(h.find((x) => x.hora === "11:30")?.disponivel).toBe(true);
    expect(h.find((x) => x.hora === "13:00")?.disponivel).toBe(true);
  });

  it("não oferece horários a menos de 2 horas de agora", () => {
    const agora = new Date("2027-01-05T09:10:00-03:00");
    const h = gerarHorarios({ data: TERCA, duracaoMin: 30, ocupados: [], agora });
    expect(h.find((x) => x.hora === "11:00")?.disponivel).toBe(false);
    expect(h.find((x) => x.hora === "11:30")?.disponivel).toBe(true);
  });
});

describe("cancelamento e crédito do sinal", () => {
  const inicio = "2027-01-06T10:00:00-03:00";

  it("com sinal pago, só cancela ou reagenda online com 24h ou mais de antecedência", () => {
    expect(podeCancelarOnline(inicio, true, new Date("2027-01-05T10:00:00-03:00"))).toBe(true);
    expect(podeCancelarOnline(inicio, true, new Date("2027-01-05T10:01:00-03:00"))).toBe(false);
  });

  it("sem sinal pago, a cliente pode desistir a qualquer momento", () => {
    expect(podeCancelarOnline(inicio, false, new Date("2027-01-06T09:00:00-03:00"))).toBe(true);
  });

  it("o crédito vale até 30 dias e só enquanto não foi usado", () => {
    const base = {
      credito_disponivel: true,
      credito_usado_em: null,
      credito_expira_em: "2027-02-04T10:00:00-03:00",
    } as Agendamento;
    const agora = new Date("2027-01-20T10:00:00-03:00");
    expect(creditoDisponivel([base], agora)).toBe(base);
    expect(
      creditoDisponivel([{ ...base, credito_usado_em: "2027-01-10T10:00:00-03:00" }], agora),
    ).toBeNull();
    expect(creditoDisponivel([base], new Date("2027-02-05T10:00:00-03:00"))).toBeNull();
  });
});
