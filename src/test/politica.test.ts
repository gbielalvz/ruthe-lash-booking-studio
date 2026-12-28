import { describe, expect, it } from "vitest";

import {
  calcularSinal,
  type CorFio,
  gerarHorarios,
  mensagemComprovante,
  podeCancelarOnline,
  restanteNoEstudio,
  semProprioHorario,
} from "@/lib/agenda";
import { type Agendamento, atingiuLimitePendentes, creditoDisponivel } from "@/lib/cliente-queries";
import { podeVerPix } from "@/lib/pix";
import { formatPrazo, lerPolitica, politicaDoAgendamento } from "@/lib/politica";

const VESPERA = new Date("2027-01-04T12:00:00-03:00"); // segunda
const TERCA = "2027-01-05";

describe("política do sinal dinâmica", () => {
  it("usa 25% e 2 horas quando a configuração falta ou é inválida", () => {
    const padrao = {
      percentual: 25,
      prazoMin: 120,
      sinal: "25%",
      restante: "75%",
      prazo: "2 horas",
    };
    expect(lerPolitica(null)).toEqual(padrao);
    expect(lerPolitica(undefined)).toEqual(padrao);
    expect(lerPolitica({ percentual_sinal: 140, prazo_pagamento_min: 0 })).toEqual(padrao);
    expect(lerPolitica({ percentual_sinal: NaN, prazo_pagamento_min: NaN })).toEqual(padrao);
  });

  it("acompanha o que a Ruthe configurar", () => {
    expect(lerPolitica({ percentual_sinal: 30, prazo_pagamento_min: 90 })).toEqual({
      percentual: 30,
      prazoMin: 90,
      sinal: "30%",
      restante: "70%",
      prazo: "1 hora e 30 minutos",
    });
    expect(lerPolitica({ percentual_sinal: 0, prazo_pagamento_min: 60 }).sinal).toBe("0%");
  });

  it("escreve o prazo por extenso", () => {
    expect(formatPrazo(120)).toBe("2 horas");
    expect(formatPrazo(60)).toBe("1 hora");
    expect(formatPrazo(61)).toBe("1 hora e 1 minuto");
    expect(formatPrazo(45)).toBe("45 minutos");
  });

  it("um agendamento já feito mantém o sinal e o prazo do dia da reserva", () => {
    const reserva = {
      preco_total: 110,
      valor_sinal: 27.5,
      created_at: "2027-01-04T12:00:00-03:00",
      expira_em: "2027-01-04T14:00:00-03:00",
    };
    const p = politicaDoAgendamento(reserva, { percentual_sinal: 40, prazo_pagamento_min: 30 });
    expect(p.sinal).toBe("25%");
    expect(p.prazo).toBe("2 horas");
  });
});

describe("sinal e restante do catálogo oficial", () => {
  it.each([
    ["Capping Egípcio 6D", 200, 50, 150],
    ["Brasileiro 6D", 160, 40, 120],
    ["Brasileiro 6D, manutenção", 120, 30, 90],
    ["Volume, Egípcio, Sirena e Lash Lifting", 140, 35, 105],
    ["Volume, Egípcio e Sirena, manutenção", 100, 25, 75],
    ["Efeito Fox, manutenção", 110, 27.5, 82.5],
    ["Spa dos Lábios", 30, 7.5, 22.5],
    ["Remoção Química", 40, 10, 30],
  ])("%s", (_nome, preco, sinal, restante) => {
    expect(calcularSinal(preco)).toBe(sinal);
    expect(restanteNoEstudio(preco, sinal)).toBe(restante);
  });

  it("calcula com outro percentual e arredonda o meio centavo para cima, como o banco", () => {
    expect(calcularSinal(200, 30)).toBe(60);
    expect(calcularSinal(1.15, 50)).toBe(0.58);
  });
});

describe("último horário de início por duração", () => {
  it.each([
    [210, "17:00"],
    [120, "18:30"],
    [90, "19:00"],
    [30, "20:00"],
  ])("%i min termina o dia às %s", (duracaoMin, ultimo) => {
    for (const data of ["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09"]) {
      const h = gerarHorarios({ data, duracaoMin, ocupados: [], agora: VESPERA });
      expect(h[0]?.hora).toBe("08:00");
      expect(h.at(-1)?.hora).toBe(ultimo);
    }
  });

  it("não oferece horários a mais de 90 dias de agora, contando a hora", () => {
    const agora = new Date("2027-01-06T12:00:00-03:00"); // + 90 dias = terça, 6 de abril, 12h
    const h = gerarHorarios({ data: "2027-04-06", duracaoMin: 30, ocupados: [], agora });
    expect(h.find((x) => x.hora === "12:00")?.disponivel).toBe(true);
    expect(h.find((x) => x.hora === "12:30")?.disponivel).toBe(false);
  });
});

describe("reagendamento", () => {
  const proprio = {
    inicio: "2027-01-05T13:00:00+00:00",
    fim_com_intervalo: "2027-01-05T15:15:00+00:00",
  };
  const ocupados = [
    { inicio: "2027-01-05T13:00:00.000Z", fim: "2027-01-05T15:15:00.000Z", com_intervalo: true },
    { inicio: "2027-01-05T18:00:00.000Z", fim: "2027-01-05T20:15:00.000Z", com_intervalo: true },
  ];

  it("libera o próprio horário antigo e mantém os das outras clientes", () => {
    const livres = semProprioHorario(ocupados, proprio);
    expect(livres).toHaveLength(1);
    const h = gerarHorarios({ data: TERCA, duracaoMin: 120, ocupados: livres, agora: VESPERA });
    expect(h.find((x) => x.hora === "10:30")?.disponivel).toBe(true);
    expect(h.find((x) => x.hora === "15:00")?.disponivel).toBe(false);
    expect(semProprioHorario(ocupados, null)).toHaveLength(2);
  });

  it("com sinal pago, exatamente 24h antes ainda pode; um segundo depois, não", () => {
    const inicio = "2027-01-06T10:00:00-03:00";
    expect(podeCancelarOnline(inicio, true, new Date("2027-01-05T10:00:00-03:00"))).toBe(true);
    expect(podeCancelarOnline(inicio, true, new Date("2027-01-05T10:00:01-03:00"))).toBe(false);
  });

  it("usa primeiro o crédito que vence antes", () => {
    const credito = (id: string, vence: string) =>
      ({
        id,
        credito_disponivel: true,
        credito_usado_em: null,
        credito_expira_em: vence,
      }) as Agendamento;
    const lista = [
      credito("tarde", "2027-02-10T10:00:00-03:00"),
      credito("cedo", "2027-01-20T10:00:00-03:00"),
      credito("vencido", "2027-01-01T10:00:00-03:00"),
    ];
    expect(creditoDisponivel(lista, VESPERA)?.id).toBe("cedo");
  });

  it("limita a 2 reservas aguardando sinal, sem contar a que está sendo trocada", () => {
    const lista = [
      { id: "a", status: "pendente" },
      { id: "b", status: "pendente" },
      { id: "c", status: "confirmado" },
    ];
    expect(atingiuLimitePendentes(lista)).toBe(true);
    expect(atingiuLimitePendentes(lista, "a")).toBe(false);
    expect(atingiuLimitePendentes(undefined)).toBe(false);
  });
});

describe("acesso à chave Pix", () => {
  const agendamento = {
    cliente_id: "ana",
    status: "pendente",
    expira_em: "2027-01-04T14:00:00-03:00",
  };

  it("só a dona de um agendamento pendente no prazo vê a chave", () => {
    expect(podeVerPix({ agendamento, userId: "ana", admin: false, agora: VESPERA })).toBe(true);
    expect(podeVerPix({ agendamento, userId: "bia", admin: false, agora: VESPERA })).toBe(false);
    expect(podeVerPix({ agendamento: null, userId: "ana", admin: false, agora: VESPERA })).toBe(
      false,
    );
  });

  it("não mostra depois do prazo nem em agendamento confirmado ou cancelado", () => {
    const depois = new Date("2027-01-04T14:00:00-03:00");
    expect(podeVerPix({ agendamento, userId: "ana", admin: false, agora: depois })).toBe(false);
    for (const status of ["confirmado", "cancelado", "concluido"]) {
      expect(
        podeVerPix({
          agendamento: { ...agendamento, status },
          userId: "ana",
          admin: false,
          agora: VESPERA,
        }),
      ).toBe(false);
    }
  });

  it("a administradora sempre pode ver", () => {
    expect(podeVerPix({ agendamento: null, userId: "ruthe", admin: true })).toBe(true);
  });
});

describe("mensagem do comprovante", () => {
  const base = {
    nome: "Ana",
    servico: "Efeito Fox",
    tipo: "manutencao" as const,
    inicioISO: "2027-01-05T13:00:00.000Z",
    sinal: 27.5,
    percentual: "25%",
  };

  it("leva nome, procedimento, tipo, cor, data, horário e valor exato", () => {
    const m = mensagemComprovante({ ...base, cor: "marrom" as CorFio });
    for (const parte of [
      "Ana",
      "Efeito Fox (Manutenção)",
      "Marrom",
      "05 de janeiro de 2027",
      "10:00",
      "Sinal (25%)",
    ]) {
      expect(m).toContain(parte);
    }
    expect(m).toMatch(/R\$\s27,50/);
  });

  it("omite a cor quando o serviço não tem", () => {
    expect(mensagemComprovante({ ...base, cor: null })).not.toContain("Cor dos fios");
  });
});
