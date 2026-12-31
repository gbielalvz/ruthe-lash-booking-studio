import { describe, expect, it } from "vitest";

import {
  AVISO_FICHA,
  avisoCancelamento,
  avisoCreditoVencendo,
  avisoExpirado,
  avisoLembrete24h,
  avisoLembrete2h,
  avisoManutencao,
  avisoNovoAgendamento,
  avisoPosAtendimento,
  avisoResumoDiario,
  avisoSinalConfirmado,
  avisoSinalVencendo,
  type DadosAtendimento,
  ehExtensao,
  escaparHtml,
  estaNaJanelaSilencio,
  formatQuando,
  linkInterno,
  linkWhatsAppConfirmacao,
  linkWhatsAppCredito,
  linkWhatsAppLembreteAmanha,
  linkWhatsAppLembreteHoje,
  linkWhatsAppManutencao,
  linkWhatsAppPosCuidados,
  primeiroNome,
  telefoneParaWhatsApp,
  textoTelegram,
} from "@/lib/notificacoes";
import { CUIDADOS_POS, ORIENTACOES_PRE } from "@/lib/studio";

const ID = "11111111-1111-4111-8111-111111111111";
const ORIGEM = "https://site.exemplo";
const FONE = "(62) 99999-0000";
// Terça-feira, 5 de janeiro de 2027, 14:30 em Brasília.
const comCor: DadosAtendimento = {
  id: ID,
  nome: "Maria Souza Lima",
  servico: "Volume Brasileiro",
  tipo: "manutencao",
  cor: "marrom",
  inicioISO: "2027-01-05T17:30:00.000Z",
  precoTotal: 100,
  valorSinal: 25,
};
const semCor: DadosAtendimento = {
  ...comCor,
  servico: "Brasileiro 6D",
  tipo: "aplicacao",
  cor: null,
  precoTotal: 160,
  valorSinal: 40,
};
const EXPIRA = "2027-01-04T15:00:00.000Z"; // 12:00
const CREDITO_ATE = "2027-02-03T15:00:00.000Z";
const sp = (hora: string) => new Date(`2027-01-05T${hora}-03:00`);
/** Intl usa espaço inseparável em valores; os testes comparam com espaço comum. */
const limpo = (t: string) => t.replace(/\u00a0/g, " ");
const mensagemDe = (href: string | null) => limpo(new URL(href!).searchParams.get("text")!);

describe("avisos imediatos", () => {
  it("avisa a Ruthe de um novo horário aguardando Pix", () => {
    const { admin, cliente } = avisoNovoAgendamento(comCor, {
      expiraISO: EXPIRA,
      possuiAlerta: false,
    });
    expect(admin.titulo).toBe("Novo horário aguardando Pix");
    expect(limpo(admin.mensagem)).toBe(
      "Maria Souza Lima — Volume Brasileiro (Manutenção, fios marrons), terça-feira, 5 de janeiro às 14:30. Sinal: R$ 25,00 (vence às 12:00).",
    );
    expect(admin.link).toBe("/admin?aba=confirmar");
    expect(cliente.titulo).toBe("Maria, seu horário está pré-reservado");
    expect(limpo(cliente.mensagem)).toBe(
      "Volume Brasileiro (Manutenção, fios marrons), terça-feira, 5 de janeiro às 14:30. Pague o sinal de R$ 25,00 via Pix até 12:00 para garantir.",
    );
    expect(cliente.link).toBe(`/agendamento/${ID}`);
  });

  it("não menciona cor quando o serviço não tem", () => {
    const { admin } = avisoNovoAgendamento(semCor, { expiraISO: EXPIRA, possuiAlerta: false });
    expect(admin.mensagem).toContain("Brasileiro 6D (Aplicação),");
    expect(admin.mensagem).not.toContain("fios");
  });

  it("acrescenta só o aviso genérico quando a ficha tem alerta, e só para a Ruthe", () => {
    const { admin, cliente } = avisoNovoAgendamento(comCor, {
      expiraISO: EXPIRA,
      possuiAlerta: true,
    });
    expect(admin.mensagem.endsWith(AVISO_FICHA)).toBe(true);
    expect(cliente.mensagem).not.toContain("alerta");
  });

  it("diz que o sinal já está pago quando usa crédito", () => {
    const { admin, cliente } = avisoNovoAgendamento(comCor, {
      expiraISO: null,
      possuiAlerta: false,
    });
    expect(admin.titulo).toBe("Novo horário confirmado com crédito");
    expect(admin.mensagem).toContain("Sinal já pago.");
    expect(admin.link).toBe("/admin?aba=agenda&data=2027-01-05");
    expect(cliente.titulo).toBe("Maria, seu horário está confirmado");
    expect(cliente.mensagem).toBe(
      "Volume Brasileiro (Manutenção, fios marrons), terça-feira, 5 de janeiro às 14:30. O sinal já está pago com o seu crédito. Te esperamos!",
    );
  });

  it("conta um reagendamento como troca, com o horário antigo", () => {
    const { admin, cliente } = avisoNovoAgendamento(comCor, {
      expiraISO: null,
      possuiAlerta: false,
      reagendadoDeISO: "2027-01-02T12:00:00.000Z",
    });
    expect(cliente.titulo).toBe("Maria, seu novo horário está confirmado");
    expect(cliente.mensagem).toContain("O sinal que você já pagou vale para este horário.");
    expect(admin.titulo).toBe("Horário reagendado");
    expect(admin.mensagem).toContain("Antes: sábado, 2 de janeiro às 09:00.");
  });

  it("informa o restante ao confirmar o sinal", () => {
    expect(limpo(avisoSinalConfirmado(semCor).mensagem)).toContain(
      "Restante no estúdio: R$ 120,00.",
    );
  });

  it("avisa cancelamento da cliente com e sem crédito", () => {
    const com = avisoCancelamento(comCor, { por: "cliente", creditoAteISO: CREDITO_ATE });
    expect(com.admin?.mensagem).toBe(
      "Maria Souza Lima cancelou Volume Brasileiro de terça-feira, 5 de janeiro às 14:30 (crédito de 30 dias gerado).",
    );
    expect(limpo(com.cliente.mensagem)).toContain("crédito de R$ 25,00");
    expect(com.cliente.mensagem).toContain("até 03/02/2027");
    const sem = avisoCancelamento(comCor, { por: "cliente", creditoAteISO: null });
    expect(sem.admin?.mensagem).not.toContain("crédito");
    expect(sem.cliente.mensagem).not.toContain("crédito");
  });

  it("não avisa a Ruthe do cancelamento que ela mesma fez", () => {
    const r = avisoCancelamento(comCor, { por: "estudio", creditoAteISO: CREDITO_ATE });
    expect(r.admin).toBeNull();
    expect(r.cliente.titulo).toBe("Maria, o estúdio precisou cancelar seu horário");
    expect(r.cliente.link).toBe("/agendar");
  });
});

describe("avisos da cliente pelo primeiro nome", () => {
  const todos = (a: DadosAtendimento) => [
    avisoNovoAgendamento(a, { expiraISO: EXPIRA, possuiAlerta: false }).cliente,
    avisoNovoAgendamento(a, { expiraISO: null, possuiAlerta: false }).cliente,
    avisoSinalConfirmado(a),
    avisoCancelamento(a, { por: "cliente", creditoAteISO: null }).cliente,
    avisoCancelamento(a, { por: "estudio", creditoAteISO: null }).cliente,
    avisoExpirado(a).cliente,
    avisoSinalVencendo(a, EXPIRA).cliente,
    avisoLembrete24h(a),
    avisoLembrete2h(a),
    avisoCreditoVencendo(a, CREDITO_ATE),
    avisoPosAtendimento(a),
    avisoManutencao(a),
  ];

  it("todo título começa pelo nome dela", () => {
    for (const aviso of todos({ ...comCor, nome: "MARIA SOUZA" }))
      expect(aviso.titulo).toMatch(/^Maria, \p{Ll}/u);
  });

  it("sem nome no cadastro, a frase começa sozinha", () => {
    for (const aviso of todos({ ...comCor, nome: " " })) expect(aviso.titulo).toMatch(/^\p{Lu}/u);
  });

  it("os lembretes dizem o dia, a hora e o serviço completo", () => {
    expect(avisoLembrete24h(comCor)).toMatchObject({
      titulo: "Maria, seu horário é amanhã, às 14:30",
      mensagem:
        "Volume Brasileiro (Manutenção, fios marrons), terça-feira, 5 de janeiro. Venha sem maquiagem nos olhos.",
    });
    const hoje = avisoLembrete2h(semCor);
    expect(hoje.titulo).toBe("Maria, é hoje, às 14:30");
    expect(hoje.mensagem).toContain("Brasileiro 6D (Aplicação). Retire as lentes");
  });
});

describe("avisos da Ruthe abrem a tela certa", () => {
  it("o que depende de confirmação leva à tela de confirmar", () => {
    expect(avisoSinalVencendo(comCor, EXPIRA).admin.link).toBe("/admin?aba=confirmar");
    expect(avisoExpirado(comCor).admin.link).toBe("/admin?aba=confirmar");
  });

  it("cancelamento e resumo levam ao dia na agenda", () => {
    const dia = "/admin?aba=agenda&data=2027-01-05";
    const r = avisoCancelamento(comCor, { por: "cliente", creditoAteISO: null });
    expect(r.admin?.link).toBe(dia);
    expect(avisoResumoDiario([{ inicioISO: comCor.inicioISO, possuiAlerta: false }])?.link).toBe(
      dia,
    );
  });
});

describe("resumo diário", () => {
  it("fica vazio sem atendimentos", () => expect(avisoResumoDiario([])).toBeNull());

  it("mostra quantidade, primeiro, último e fichas com alerta", () => {
    const r = avisoResumoDiario([
      { inicioISO: "2027-01-05T17:30:00Z", possuiAlerta: true },
      { inicioISO: "2027-01-05T11:00:00Z", possuiAlerta: false },
    ])!;
    expect(r.titulo).toBe("Sua agenda de hoje: 2 atendimentos");
    expect(r.mensagem).toBe(
      "Primeiro às 08:00, último às 14:30. ⚠️ 1 ficha com alerta clínico — revise no painel.",
    );
  });
});

describe("links de WhatsApp em 1 clique", () => {
  it("confirmação leva dados, restante, 5 orientações e endereço", () => {
    const href = linkWhatsAppConfirmacao(FONE, comCor)!;
    expect(href.startsWith("https://wa.me/5562999990000?text=")).toBe(true);
    const m = mensagemDe(href);
    expect(m).toContain("Olá, Maria!");
    expect(m).toContain("*Volume Brasileiro (Manutenção, fios marrons)*");
    expect(m).toContain("terça-feira, 5 de janeiro às 14:30");
    expect(m).toContain("Restante no estúdio: R$ 75,00");
    for (const o of ORIENTACOES_PRE) expect(m).toContain(o);
    expect(m).toContain("Studio Pétalas, Galeria Colorado");
    expect(m).toContain("Anápolis – GO");
  });

  it("confirmação sem cor de fio", () =>
    expect(mensagemDe(linkWhatsAppConfirmacao(FONE, semCor))).toContain(
      "*Brasileiro 6D (Aplicação)*",
    ));

  it("lembrete de amanhã fala de maquiagem e da regra de 24 horas", () => {
    const m = mensagemDe(linkWhatsAppLembreteAmanha(FONE, comCor));
    expect(m).toContain("amanhã");
    expect(m).toContain("sem maquiagem");
    expect(m).toContain("24 horas");
  });

  it("lembrete de hoje fala de lentes e leva o endereço", () => {
    const m = mensagemDe(linkWhatsAppLembreteHoje(FONE, comCor));
    expect(m).toContain("hoje, às 14:30");
    expect(m).toContain("lentes de contato");
    expect(m).toContain("Studio Pétalas");
  });

  it("pós-atendimento leva os 10 cuidados", () => {
    const m = mensagemDe(linkWhatsAppPosCuidados(FONE, comCor));
    CUIDADOS_POS.forEach((c, i) => expect(m).toContain(`${i + 1}. ${c}`));
  });

  it("manutenção e crédito levam o link do agendamento", () => {
    const m = mensagemDe(linkWhatsAppManutencao(FONE, comCor, ORIGEM));
    expect(m).toContain("15 a 20 dias");
    expect(m).toContain(`${ORIGEM}/agendar`);
    const c = mensagemDe(linkWhatsAppCredito(FONE, comCor, CREDITO_ATE, ORIGEM));
    expect(c).toContain("R$ 25,00");
    expect(c).toContain("03/02/2027");
    expect(c).toContain(`${ORIGEM}/agendar`);
  });

  it("telefone incompleto não gera link e o 55 não se repete", () => {
    expect(linkWhatsAppConfirmacao("9999", comCor)).toBeNull();
    expect(telefoneParaWhatsApp("+55 62 99999-0000")).toBe("https://wa.me/5562999990000");
  });

  it("cliente sem nome recebe saudação neutra", () =>
    expect(mensagemDe(linkWhatsAppLembreteHoje(FONE, { ...comCor, nome: "  " }))).toMatch(
      /^Olá! /,
    ));
});

describe("privacidade dos textos", () => {
  const novo = avisoNovoAgendamento(comCor, { expiraISO: EXPIRA, possuiAlerta: true });
  const cancelado = avisoCancelamento(comCor, { por: "cliente", creditoAteISO: CREDITO_ATE });
  const vencendo = avisoSinalVencendo(comCor, EXPIRA);
  const expirado = avisoExpirado(comCor);
  const avisos = [
    novo.admin,
    novo.cliente,
    cancelado.admin!,
    cancelado.cliente,
    vencendo.admin,
    vencendo.cliente,
    expirado.admin,
    expirado.cliente,
    avisoSinalConfirmado(comCor),
    avisoLembrete24h(comCor),
    avisoLembrete2h(comCor),
    avisoCreditoVencendo(comCor, CREDITO_ATE),
    avisoPosAtendimento(comCor),
    avisoManutencao(comCor),
    avisoResumoDiario([{ inicioISO: comCor.inicioISO, possuiAlerta: true }])!,
  ];
  const textos = [
    ...avisos.map((a) => `${a.titulo} ${a.mensagem} ${a.link}`),
    ...[
      linkWhatsAppConfirmacao(FONE, comCor),
      linkWhatsAppLembreteAmanha(FONE, comCor),
      linkWhatsAppLembreteHoje(FONE, comCor),
      linkWhatsAppPosCuidados(FONE, comCor),
      linkWhatsAppManutencao(FONE, comCor, ORIGEM),
      linkWhatsAppCredito(FONE, comCor, CREDITO_ATE, ORIGEM),
    ].map(mensagemDe),
  ];

  it("nenhum texto traz detalhe clínico, chave Pix, curso ou apostila", () => {
    for (const t of textos) {
      expect(t).not.toMatch(/gestante|gravid|oncol|c[âa]ncer|alergi|glaucoma|blefarite/i);
      expect(t).not.toMatch(/chave pix|cnpj|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/i);
      expect(t).not.toMatch(/curso|apostila|aluna/i);
    }
  });

  it("todo aviso leva a uma página do próprio site", () => {
    for (const a of avisos) expect(linkInterno(a.link)).toBe(a.link);
  });
});

describe("janela de silêncio (America/Sao_Paulo)", () => {
  it.each([
    ["00:10:00", true],
    ["07:59:59", true],
    ["08:00:00", false],
    ["14:00:00", false],
    ["20:30:00", false],
    ["20:31:00", true],
    ["23:50:00", true],
  ])("%s → silêncio %s", (hora, silencio) => expect(estaNaJanelaSilencio(sp(hora))).toBe(silencio));
});

describe("Telegram", () => {
  it("escapa HTML do nome da cliente", () => {
    const { admin } = avisoNovoAgendamento(
      { ...comCor, nome: '<a href="x">Ana</a> & Cia' },
      { expiraISO: null, possuiAlerta: false },
    );
    const t = textoTelegram(admin, ORIGEM);
    expect(t).toContain("&lt;a href=&quot;x&quot;&gt;Ana&lt;/a&gt; &amp; Cia");
    expect(t.match(/<a /g)).toHaveLength(1);
    expect(t).toContain(`<a href="${ORIGEM}/admin?aba=agenda&amp;data=2027-01-05">`);
  });

  it("não cria link para fora do site", () =>
    expect(
      textoTelegram({ titulo: "T", mensagem: "M", link: "//outro.exemplo" }, ORIGEM),
    ).not.toContain("<a "));

  it("escapa na ordem certa", () => expect(escaparHtml("a<b & c>d")).toBe("a&lt;b &amp; c&gt;d"));
});

describe("apoio", () => {
  it("separa extensões dos outros serviços", () => {
    expect(ehExtensao({ tem_cor_marrom: true, preco_manutencao: null })).toBe(true);
    expect(ehExtensao({ tem_cor_marrom: false, preco_manutencao: 120 })).toBe(true);
    expect(ehExtensao({ tem_cor_marrom: false, preco_manutencao: null })).toBe(false);
  });

  it("recusa links externos", () => {
    for (const l of [null, "", "https://x.com", "//x.com", "/\\x.com", "javascript:alert(1)"])
      expect(linkInterno(l)).toBeNull();
  });

  it("mostra a data da notificação de forma curta", () => {
    const agora = sp("15:00:00");
    expect(formatQuando(sp("14:30:00").toISOString(), agora)).toBe("hoje às 14:30");
    expect(formatQuando("2027-01-04T12:00:00-03:00", agora)).toBe("ontem às 12:00");
    expect(formatQuando("2027-01-01T12:00:00-03:00", agora)).toBe("01/01/2027");
  });

  it.each([
    ["  Maria  Souza ", "Maria"],
    ["MARIA SOUZA", "Maria"],
    ["ângela lima", "Ângela"],
    ["ANA-PAULA", "Ana-Paula"],
    ["McKenna Reis", "McKenna"],
    ["   ", ""],
  ])("primeiro nome de %j é %j", (nome, esperado) => expect(primeiroNome(nome)).toBe(esperado));
});
