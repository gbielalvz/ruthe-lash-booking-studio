// Textos e contas do painel da Ruthe. Módulo puro: sem banco, usado só na tela.
import { ehDiaDeAtendimento, formatDuracao, formatHora, somarDias } from "./agenda";

/** Quantos dias a faixa da agenda mostra, contando com hoje. */
export const DIAS_NA_FAIXA = 12;
/** Últimos minutos do prazo do sinal, em que a tela chama atenção. */
const MINUTOS_URGENTES = 30;

const RELATIVOS = [
  [-1, "Ontem"],
  [0, "Hoje"],
  [1, "Amanhã"],
  [2, "Depois de amanhã"],
] as const;

function relativo(data: string, hoje: string): string | undefined {
  return RELATIVOS.find(([dias]) => somarDias(hoje, dias) === data)?.[1];
}

function escrever(data: string, opcoes: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("pt-BR", { ...opcoes, timeZone: "UTC" }).format(
    new Date(`${data}T12:00:00Z`),
  );
}

const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Mais longe que isto, a data mostra o ano. O site agenda até 90 dias à frente. */
const DIAS_SEM_ANO = 180;

/** "Hoje" + "quarta-feira, 30 de dezembro", ou "Terça-feira" + "5 de janeiro". */
export function nomearDia(data: string, hoje: string): { nome: string; complemento: string } {
  const longe = data > somarDias(hoje, DIAS_SEM_ANO) || data < somarDias(hoje, -DIAS_SEM_ANO);
  const semana = escrever(data, { weekday: "long" });
  const dia = escrever(data, {
    day: "numeric",
    month: "long",
    ...(longe ? { year: "numeric" } : {}),
  });
  const nome = relativo(data, hoje);
  return nome
    ? { nome, complemento: `${semana}, ${dia}` }
    : { nome: maiuscula(semana), complemento: dia };
}

export interface DiaDaFaixa {
  data: string;
  /** "Hoje", "Amanhã", "Depois de amanhã" ou "Ter". */
  rotulo: string;
  dia: string;
  clientes: number;
  /** "3 clientes", "Livre", "Bloqueado" ou "Fechado". */
  situacao: string;
}

/** O que dizer de um dia sem atendimento marcado. */
export function diaVazio(
  data: string,
  bloqueios: readonly { data: string; dia_inteiro: boolean }[],
): "Livre" | "Bloqueado" | "Fechado" {
  if (!ehDiaDeAtendimento(data)) return "Fechado";
  return bloqueios.some((b) => b.data === data && b.dia_inteiro) ? "Bloqueado" : "Livre";
}

export function montarFaixa(
  hoje: string,
  atendimentos: readonly { data: string; status: string; cliente_id: string }[],
  bloqueios: readonly { data: string; dia_inteiro: boolean }[],
): DiaDaFaixa[] {
  return Array.from({ length: DIAS_NA_FAIXA }, (_, i) => {
    const data = somarDias(hoje, i);
    const doDia = atendimentos.filter((a) => a.data === data && a.status !== "cancelado");
    const clientes = new Set(doDia.map((a) => a.cliente_id)).size;
    return {
      data,
      rotulo:
        relativo(data, hoje) ??
        maiuscula(escrever(data, { weekday: "short" }).replace(".", "").slice(0, 3)),
      dia: String(Number(data.slice(8))),
      clientes,
      situacao:
        clientes > 0
          ? `${clientes} ${clientes === 1 ? "cliente" : "clientes"}`
          : diaVazio(data, bloqueios),
    };
  });
}

/** "3 atendimentos, das 08:00 às 17:30". Sem atendimentos, não diz nada. */
export function resumirAtendimentos(lista: readonly { inicio: string; fim: string }[]): string {
  const primeiro = lista.map((a) => a.inicio).sort()[0];
  const ultimo = lista
    .map((a) => a.fim)
    .sort()
    .at(-1);
  if (!primeiro || !ultimo) return "";
  return `${lista.length} ${lista.length === 1 ? "atendimento" : "atendimentos"}, das ${formatHora(primeiro)} às ${formatHora(ultimo)}`;
}

/** Quanto falta para a reserva sem sinal vencer. `restante` vai de 0 a 100, para a barra. */
export function prazoDoSinal(
  a: { created_at: string; expira_em: string | null },
  agora: Date,
): { texto: string; restante: number; urgente: boolean } | null {
  if (!a.expira_em) return null;
  const fim = new Date(a.expira_em).getTime();
  const falta = fim - agora.getTime();
  if (falta <= 0) return { texto: "Prazo encerrado", restante: 0, urgente: true };
  const minutos = Math.ceil(falta / 60_000);
  const total = Math.max(fim - new Date(a.created_at).getTime(), falta);
  // "Falta 1 min" e "Falta 1h30", mas "Faltam 35 min" e "Faltam 2h".
  const singular = minutos === 1 || (minutos >= 60 && minutos < 120);
  return {
    texto: `${singular ? "Falta" : "Faltam"} ${formatDuracao(minutos)}`,
    restante: Math.round((falta / total) * 100),
    urgente: minutos <= MINUTOS_URGENTES,
  };
}

/** "(62) 99111-0001". Um número fora do padrão brasileiro volta como foi digitado. */
export function formatTelefone(telefone: string): string {
  const numero = telefone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const partes = /^(\d{2})(\d{4,5})(\d{4})$/.exec(numero);
  return partes ? `(${partes[1]}) ${partes[2]}-${partes[3]}` : telefone;
}
