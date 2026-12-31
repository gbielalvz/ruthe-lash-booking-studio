// Textos e regras das notificações. Módulo puro: sem banco, sem segredos, usado na tela e no servidor.
// Nenhum texto daqui leva detalhe da ficha de anamnese nem a chave Pix.
import {
  type CorFio,
  FIOS_DA_COR,
  formatBRL,
  formatData,
  formatHora,
  FUSO,
  hojeSP,
  restanteNoEstudio,
  ROTULO_TIPO,
  somarDias,
  type TipoAtendimento,
} from "./agenda";
import { CUIDADOS_POS, ORIENTACOES_PRE, STUDIO } from "./studio";

export type TipoNotificacao =
  | "novo_agendamento"
  | "agendamento_confirmado"
  | "cancelamento"
  | "expirado"
  | "sinal_vencendo"
  | "lembrete_24h"
  | "lembrete_2h"
  | "credito_vencendo"
  | "pos_atendimento"
  | "lembrete_manutencao"
  | "resumo_diario";

export type PapelDestino = "admin" | "cliente";

export interface Aviso {
  tipo: TipoNotificacao;
  titulo: string;
  mensagem: string;
  /** Rota interna do site. */
  link: string;
}

export interface DadosAtendimento {
  id: string;
  /** Nome completo da cliente. */
  nome: string;
  servico: string;
  tipo: TipoAtendimento;
  cor: CorFio | null;
  inicioISO: string;
  precoTotal: number;
  valorSinal: number;
}

export const AVISO_FICHA = "⚠️ Ficha com alerta clínico — revise no painel.";
export const LINK_CUIDADOS = "/minha-conta#cuidados-pos";

/** Lembretes programados saem das 08:00 às 20:30. */
const LEMBRETES_DE = 8 * 60;
const LEMBRETES_ATE = 20 * 60 + 30;

/** Quem digitou tudo em maiúsculas ou minúsculas também é chamada pelo nome certo: "ANA" vira "Ana". */
export function primeiroNome(nome: string): string {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  if (p !== p.toUpperCase() && p !== p.toLowerCase()) return p;
  return p.toLowerCase().replace(/(^|[-'’])\p{L}/gu, (inicial) => inicial.toUpperCase());
}

/** "Ana, seu horário está garantido". Sem nome no cadastro, a frase começa sozinha. */
function chamar(a: DadosAtendimento, frase: string): string {
  const p = primeiroNome(a.nome);
  return p ? `${p}, ${frase}` : frase.charAt(0).toUpperCase() + frase.slice(1);
}

/** Minutos desde a meia-noite em Brasília (UTC-03:00 fixo). */
export function minutosDoDiaSP(agora: Date): number {
  const d = new Date(agora.getTime() - 3 * 3_600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** `true` fora do horário em que lembretes programados podem ser enviados. */
export function estaNaJanelaSilencio(agora: Date): boolean {
  const m = minutosDoDiaSP(agora);
  return m < LEMBRETES_DE || m > LEMBRETES_ATE;
}

/** Ex.: "terça-feira, 29 de dezembro". */
export function formatDia(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(iso));
}

function quando(iso: string): string {
  return `${formatDia(iso)} às ${formatHora(iso)}`;
}

/** Ex.: "Volume Brasileiro (Manutenção, fios marrons)". */
export function descreverServico(a: Pick<DadosAtendimento, "servico" | "tipo" | "cor">): string {
  const cor = a.cor ? `, ${FIOS_DA_COR[a.cor]}` : "";
  return `${a.servico} (${ROTULO_TIPO[a.tipo]}${cor})`;
}

/** Data de uma notificação na lista: "hoje às 14:30", "ontem às 09:00", "12/03/2027". */
export function formatQuando(iso: string, agora: Date = new Date()): string {
  const dia = hojeSP(new Date(iso));
  const hoje = hojeSP(agora);
  if (dia === hoje) return `hoje às ${formatHora(iso)}`;
  if (dia === somarDias(hoje, -1)) return `ontem às ${formatHora(iso)}`;
  return formatData(iso, "curta");
}

/** Só aceita caminhos do próprio site, para um link gravado nunca levar a outro endereço. */
export function linkInterno(link: string | null): string | null {
  return link && /^\/(?![/\\])/.test(link) ? link : null;
}

const LINK_CONFIRMAR = "/admin?aba=confirmar";
const linkAgendamento = (id: string) => `/agendamento/${id}`;
const linkAgenda = (inicioISO: string) => `/admin?aba=agenda&data=${hojeSP(new Date(inicioISO))}`;
const nomeCompleto = (a: DadosAtendimento) => a.nome.trim() || "Cliente sem nome";
/** Ex.: "Volume Brasileiro (Manutenção, fios marrons), terça-feira, 5 de janeiro às 14:30." */
const oQueEQuando = (a: DadosAtendimento) => `${descreverServico(a)}, ${quando(a.inicioISO)}.`;

// ---------------------------------------------------------------------------
// Avisos imediatos
// ---------------------------------------------------------------------------

export function avisoNovoAgendamento(
  a: DadosAtendimento,
  o: {
    /** Prazo do sinal; `null` quando o horário já nasce confirmado com crédito. */
    expiraISO: string | null;
    possuiAlerta: boolean;
    /** Início do horário antigo, quando é um reagendamento. */
    reagendadoDeISO?: string | null;
  },
): { admin: Aviso; cliente: Aviso } {
  const pendente = o.expiraISO !== null;
  const situacao = o.expiraISO
    ? `Sinal: ${formatBRL(a.valorSinal)} (vence às ${formatHora(o.expiraISO)}).`
    : "Sinal já pago.";
  const titulo = o.reagendadoDeISO
    ? pendente
      ? "Reagendamento aguardando Pix"
      : "Horário reagendado"
    : pendente
      ? "Novo horário aguardando Pix"
      : "Novo horário confirmado com crédito";
  return {
    admin: {
      tipo: "novo_agendamento",
      titulo,
      mensagem: [
        `${nomeCompleto(a)} — ${oQueEQuando(a)}`,
        o.reagendadoDeISO ? `Antes: ${quando(o.reagendadoDeISO)}.` : null,
        situacao,
        o.possuiAlerta ? AVISO_FICHA : null,
      ]
        .filter(Boolean)
        .join(" "),
      link: pendente ? LINK_CONFIRMAR : linkAgenda(a.inicioISO),
    },
    cliente: {
      tipo: "novo_agendamento",
      titulo: chamar(
        a,
        pendente
          ? "seu horário está pré-reservado"
          : o.reagendadoDeISO
            ? "seu novo horário está confirmado"
            : "seu horário está confirmado",
      ),
      mensagem: o.expiraISO
        ? `${oQueEQuando(a)} Pague o sinal de ${formatBRL(a.valorSinal)} via Pix até ${formatHora(o.expiraISO)} para garantir.`
        : `${oQueEQuando(a)} ${
            o.reagendadoDeISO
              ? "O sinal que você já pagou vale para este horário."
              : "O sinal já está pago com o seu crédito."
          } Te esperamos!`,
      link: linkAgendamento(a.id),
    },
  };
}

export function avisoSinalConfirmado(a: DadosAtendimento): Aviso {
  return {
    tipo: "agendamento_confirmado",
    titulo: chamar(a, "seu horário está garantido"),
    mensagem: `Sinal confirmado. ${oQueEQuando(a)} Restante no estúdio: ${formatBRL(restanteNoEstudio(a.precoTotal, a.valorSinal))}. Confira as orientações pré-atendimento.`,
    link: linkAgendamento(a.id),
  };
}

export function avisoCancelamento(
  a: DadosAtendimento,
  o: { por: "cliente" | "estudio"; creditoAteISO: string | null },
): { admin: Aviso | null; cliente: Aviso } {
  const credito = o.creditoAteISO
    ? `Você tem um crédito de ${formatBRL(a.valorSinal)} para remarcar uma vez até ${formatData(o.creditoAteISO, "curta")}.`
    : null;
  return {
    admin:
      o.por === "cliente"
        ? {
            tipo: "cancelamento",
            titulo: "Horário liberado",
            mensagem: `${nomeCompleto(a)} cancelou ${a.servico} de ${quando(a.inicioISO)}${credito ? " (crédito de 30 dias gerado)" : ""}.`,
            link: linkAgenda(a.inicioISO),
          }
        : null,
    cliente: {
      tipo: "cancelamento",
      titulo: chamar(
        a,
        o.por === "cliente"
          ? "seu horário foi cancelado"
          : "o estúdio precisou cancelar seu horário",
      ),
      mensagem: [oQueEQuando(a), credito].filter(Boolean).join(" "),
      link: o.por === "estudio" || credito ? "/agendar" : "/minha-conta",
    },
  };
}

// ---------------------------------------------------------------------------
// Avisos programados
// ---------------------------------------------------------------------------

export function avisoExpirado(a: DadosAtendimento): { admin: Aviso; cliente: Aviso } {
  return {
    admin: {
      tipo: "expirado",
      titulo: "Reserva expirada",
      mensagem: `${nomeCompleto(a)} não teve o sinal confirmado a tempo. ${a.servico}, ${quando(a.inicioISO)}, voltou a ficar livre.`,
      link: LINK_CONFIRMAR,
    },
    cliente: {
      tipo: "expirado",
      titulo: chamar(a, "o prazo do sinal terminou"),
      mensagem: `Seu horário foi liberado: ${oQueEQuando(a)} Se você já pagou, envie o comprovante para a Ruthe pelo WhatsApp.`,
      link: "/agendar",
    },
  };
}

export function avisoSinalVencendo(
  a: DadosAtendimento,
  expiraISO: string,
): { admin: Aviso; cliente: Aviso } {
  return {
    admin: {
      tipo: "sinal_vencendo",
      titulo: "Sinal prestes a vencer",
      mensagem: `${nomeCompleto(a)} — ${a.servico}, ${quando(a.inicioISO)}. O prazo termina às ${formatHora(expiraISO)}. Se o Pix já caiu, confirme no painel.`,
      link: LINK_CONFIRMAR,
    },
    cliente: {
      tipo: "sinal_vencendo",
      titulo: chamar(a, "seu horário ainda não está garantido"),
      mensagem: `${oQueEQuando(a)} Pague o sinal de ${formatBRL(a.valorSinal)} e envie o comprovante até ${formatHora(expiraISO)} para não perder a vaga.`,
      link: linkAgendamento(a.id),
    },
  };
}

export function avisoLembrete24h(a: DadosAtendimento): Aviso {
  return {
    tipo: "lembrete_24h",
    titulo: chamar(a, `seu horário é amanhã, às ${formatHora(a.inicioISO)}`),
    mensagem: `${descreverServico(a)}, ${formatDia(a.inicioISO)}. Venha sem maquiagem nos olhos.`,
    link: linkAgendamento(a.id),
  };
}

export function avisoLembrete2h(a: DadosAtendimento): Aviso {
  return {
    tipo: "lembrete_2h",
    titulo: chamar(a, `é hoje, às ${formatHora(a.inicioISO)}`),
    mensagem: `${descreverServico(a)}. Retire as lentes de contato antes de iniciar. ${STUDIO.endereco}.`,
    link: linkAgendamento(a.id),
  };
}

export function avisoCreditoVencendo(a: DadosAtendimento, ateISO: string): Aviso {
  return {
    tipo: "credito_vencendo",
    titulo: chamar(a, "seu crédito está perto de vencer"),
    mensagem: `Você tem ${formatBRL(a.valorSinal)} para remarcar até ${formatData(ateISO, "curta")}.`,
    link: "/agendar",
  };
}

export function avisoPosAtendimento(a: DadosAtendimento): Aviso {
  return {
    tipo: "pos_atendimento",
    titulo: chamar(a, "cuide bem dos seus cílios"),
    mensagem: "Veja os 10 cuidados que ajudam a sua extensão a durar mais.",
    link: LINK_CUIDADOS,
  };
}

export function avisoManutencao(a: DadosAtendimento): Aviso {
  return {
    tipo: "lembrete_manutencao",
    titulo: chamar(a, "está na hora da manutenção"),
    mensagem: `A janela ideal para a manutenção do seu ${a.servico} é de 15 a 20 dias. Escolha o seu horário.`,
    link: "/agendar",
  };
}

/** Resumo do dia para a Ruthe. `null` quando não há atendimento. */
export function avisoResumoDiario(
  atendimentos: readonly { inicioISO: string; possuiAlerta: boolean }[],
): Aviso | null {
  const inicios = atendimentos.map((a) => a.inicioISO).sort();
  const primeiro = inicios[0];
  const ultimo = inicios.at(-1);
  if (!primeiro || !ultimo) return null;
  const alertas = atendimentos.filter((a) => a.possuiAlerta).length;
  return {
    tipo: "resumo_diario",
    titulo: `Sua agenda de hoje: ${inicios.length} ${inicios.length === 1 ? "atendimento" : "atendimentos"}`,
    mensagem: [
      inicios.length === 1
        ? `Horário: ${formatHora(primeiro)}.`
        : `Primeiro às ${formatHora(primeiro)}, último às ${formatHora(ultimo)}.`,
      alertas > 0
        ? `⚠️ ${alertas} ${alertas === 1 ? "ficha" : "fichas"} com alerta clínico — revise no painel.`
        : null,
    ]
      .filter(Boolean)
      .join(" "),
    link: linkAgenda(primeiro),
  };
}

/**
 * Os cuidados pós e o aviso de manutenção falam de extensão de cílios. Spa dos Lábios, Lash Lifting
 * e Remoção não têm cor de fio nem manutenção no catálogo, então ficam de fora do envio automático.
 */
export function ehExtensao(s: {
  tem_cor_marrom: boolean;
  preco_manutencao: number | null;
}): boolean {
  return s.tem_cor_marrom || s.preco_manutencao !== null;
}

// ---------------------------------------------------------------------------
// Telegram
// ---------------------------------------------------------------------------

export function escaparHtml(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function textoTelegram(
  aviso: { titulo: string; mensagem: string; link: string | null },
  origem: string,
): string {
  const linhas = [`<b>${escaparHtml(aviso.titulo)}</b>`, escaparHtml(aviso.mensagem)];
  const link = linkInterno(aviso.link);
  if (link) linhas.push(`<a href="${escaparHtml(origem + link)}">Abrir no painel</a>`);
  return linhas.join("\n");
}

// ---------------------------------------------------------------------------
// WhatsApp em um clique (a Ruthe revisa e envia)
// ---------------------------------------------------------------------------

export function telefoneParaWhatsApp(telefone: string): string | null {
  const d = telefone.replace(/\D/g, "");
  if (d.length < 10) return null;
  return `https://wa.me/${d.startsWith("55") && d.length >= 12 ? d : `55${d}`}`;
}

function montarLink(telefone: string, blocos: (string | null)[]): string | null {
  const base = telefoneParaWhatsApp(telefone);
  if (!base) return null;
  return `${base}?text=${encodeURIComponent(blocos.filter(Boolean).join("\n\n"))}`;
}

function saudacao(nome: string): string {
  const p = primeiroNome(nome);
  return p ? `Olá, ${p}!` : "Olá!";
}

const numerada = (itens: readonly string[]) => itens.map((t, i) => `${i + 1}. ${t}`).join("\n");
const ENDERECO = `Endereço: ${STUDIO.endereco}, ${STUDIO.bairro}\n${STUDIO.mapsUrl}`;

export function linkWhatsAppConfirmacao(telefone: string, a: DadosAtendimento): string | null {
  return montarLink(telefone, [
    `${saudacao(a.nome)} Seu sinal foi confirmado e o seu horário está garantido.`,
    [
      `*${descreverServico(a)}*`,
      `${quando(a.inicioISO)}`,
      `Restante no estúdio: ${formatBRL(restanteNoEstudio(a.precoTotal, a.valorSinal))}`,
    ].join("\n"),
    `*Antes do atendimento*\n${numerada(ORIENTACOES_PRE)}`,
    ENDERECO,
  ]);
}

export function linkWhatsAppLembreteAmanha(telefone: string, a: DadosAtendimento): string | null {
  return montarLink(telefone, [
    `${saudacao(a.nome)} Passando para lembrar do seu horário de amanhã, ${quando(a.inicioISO)}: *${descreverServico(a)}*.`,
    "Venha sem maquiagem nos olhos.",
    "Remarcações com menos de 24 horas de antecedência não mantêm o sinal. Se tiver algum imprevisto, me avise por aqui.",
  ]);
}

export function linkWhatsAppLembreteHoje(telefone: string, a: DadosAtendimento): string | null {
  return montarLink(telefone, [
    `${saudacao(a.nome)} Seu horário é hoje, às ${formatHora(a.inicioISO)}: *${descreverServico(a)}*.`,
    "Se você usa lentes de contato, retire antes de iniciar.",
    ENDERECO,
  ]);
}

export function linkWhatsAppPosCuidados(telefone: string, a: DadosAtendimento): string | null {
  return montarLink(telefone, [
    `${saudacao(a.nome)} Obrigada pela visita, foi um prazer atender você.`,
    `*10 cuidados para os seus cílios*\n${numerada(CUIDADOS_POS)}`,
    "Qualquer dúvida, é só me chamar.",
  ]);
}

export function linkWhatsAppManutencao(
  telefone: string,
  a: DadosAtendimento,
  origem: string,
): string | null {
  return montarLink(telefone, [
    `${saudacao(a.nome)} Como estão os seus cílios? Seu ${a.servico} foi em ${formatData(a.inicioISO, "curta")}, e a janela ideal para a manutenção é de 15 a 20 dias.`,
    `Escolha o melhor horário aqui: ${origem}/agendar`,
  ]);
}

export function linkWhatsAppCredito(
  telefone: string,
  a: DadosAtendimento,
  ateISO: string,
  origem: string,
): string | null {
  return montarLink(telefone, [
    `${saudacao(a.nome)} Você tem um crédito de ${formatBRL(a.valorSinal)} do sinal, válido para uma remarcação até ${formatData(ateISO, "curta")}.`,
    `Ele entra automaticamente quando você marcar por aqui: ${origem}/agendar`,
  ]);
}
