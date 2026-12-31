// Regras da agenda e do sinal. Tudo em horário de Brasília (America/Sao_Paulo, UTC-03:00, sem horário de verão).
export const FUSO = "America/Sao_Paulo";
const OFFSET = "-03:00";
export const ABERTURA_MIN = 8 * 60;
export const FECHAMENTO_MIN = 21 * 60;
export const INTERVALO_TECNICO_MIN = 15;
export const PASSO_MIN = 30;
export const ANTECEDENCIA_MIN_HORAS = 2;
export const JANELA_AGENDA_DIAS = 90;
/** Valores de segurança da política do sinal; os oficiais ficam em `configuracoes`. */
export const PERCENTUAL_SINAL = 25;
export const PRAZO_PAGAMENTO_MIN = 120;
export const MAX_PENDENTES = 2;
export const HORAS_CANCELAMENTO = 24;

export type TipoAtendimento = "aplicacao" | "manutencao";
export type CorFio = "preto" | "marrom";

export interface Ocupado {
  inicio: string;
  fim: string;
  com_intervalo: boolean;
}

export interface Horario {
  hora: string;
  inicioISO: string;
  disponivel: boolean;
}

export function formatBRL(valor: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
}

export function formatDuracao(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

/** Sinal para reservar o horário: percentual do valor do atendimento, em centavos exatos como no banco. */
export function calcularSinal(preco: number, percentual: number = PERCENTUAL_SINAL): number {
  return Math.round((Math.round(preco * 100) * percentual) / 100) / 100;
}

export function restanteNoEstudio(preco: number, sinal: number): number {
  return Math.round((preco - sinal) * 100) / 100;
}

export function hojeSP(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
}

export function paraInstante(data: string, hora: string): Date {
  return new Date(`${data}T${hora}:00${OFFSET}`);
}

export function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T12:00:00${OFFSET}`);
  d.setUTCDate(d.getUTCDate() + dias);
  return hojeSP(d);
}

/** 0 = domingo ... 6 = sábado, no calendário de Brasília. */
export function diaDaSemana(data: string): number {
  return new Date(`${data}T12:00:00${OFFSET}`).getUTCDay();
}

/** Atendimento apenas de terça (2) a sábado (6). */
export function ehDiaDeAtendimento(data: string): boolean {
  const d = diaDaSemana(data);
  return d >= 2 && d <= 6;
}

function minutosParaHora(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/**
 * Horários do dia para um serviço: só entram os horários em que cabem a duração + 15 min de
 * intervalo técnico dentro do expediente; ficam indisponíveis os que se sobrepõem a outro
 * atendimento, a um bloqueio, que estão a menos de 2 horas de agora ou a mais de 90 dias.
 */
export function gerarHorarios(opts: {
  data: string;
  duracaoMin: number;
  ocupados: readonly Ocupado[];
  agora?: Date;
}): Horario[] {
  const { data, duracaoMin, ocupados } = opts;
  const agora = opts.agora ?? new Date();
  if (!ehDiaDeAtendimento(data)) return [];
  const limite = agora.getTime() + ANTECEDENCIA_MIN_HORAS * 3_600_000;
  const maximo = agora.getTime() + JANELA_AGENDA_DIAS * 86_400_000;
  const horarios: Horario[] = [];
  for (
    let m = ABERTURA_MIN;
    m + duracaoMin + INTERVALO_TECNICO_MIN <= FECHAMENTO_MIN;
    m += PASSO_MIN
  ) {
    const hora = minutosParaHora(m);
    const inicio = paraInstante(data, hora).getTime();
    const fim = inicio + duracaoMin * 60_000;
    const fimComIntervalo = fim + INTERVALO_TECNICO_MIN * 60_000;
    const conflito = ocupados.some((o) => {
      const oi = new Date(o.inicio).getTime();
      const of = new Date(o.fim).getTime();
      const meuFim = o.com_intervalo ? fimComIntervalo : fim;
      return inicio < of && oi < meuFim;
    });
    horarios.push({
      hora,
      inicioISO: new Date(inicio).toISOString(),
      disponivel: !conflito && inicio >= limite && inicio <= maximo,
    });
  }
  return horarios;
}

/**
 * Ao reagendar, o banco libera o horário antigo antes de reservar o novo. Tira o próprio
 * atendimento da lista de ocupados para a tela oferecer os mesmos horários que ele aceita.
 */
export function semProprioHorario(
  ocupados: readonly Ocupado[],
  proprio: { inicio: string; fim_com_intervalo: string } | null,
): Ocupado[] {
  if (!proprio) return [...ocupados];
  const inicio = new Date(proprio.inicio).getTime();
  const fim = new Date(proprio.fim_com_intervalo).getTime();
  return ocupados.filter(
    (o) =>
      !(
        o.com_intervalo &&
        new Date(o.inicio).getTime() === inicio &&
        new Date(o.fim).getTime() === fim
      ),
  );
}

/**
 * A cliente cancela ou reagenda sozinha com 24h ou mais de antecedência.
 * Enquanto o sinal não foi pago, pode desistir a qualquer momento.
 */
export function podeCancelarOnline(
  inicioISO: string,
  sinalPago: boolean,
  agora: Date = new Date(),
): boolean {
  if (!sinalPago) return true;
  return new Date(inicioISO).getTime() - agora.getTime() >= HORAS_CANCELAMENTO * 3_600_000;
}

export function formatData(iso: string, estilo: "longa" | "curta" = "longa"): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(
    "pt-BR",
    estilo === "longa"
      ? { timeZone: FUSO, weekday: "long", day: "2-digit", month: "long", year: "numeric" }
      : { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" },
  ).format(d);
}

export function formatHora(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDataDia(data: string, estilo: "longa" | "curta" = "longa"): string {
  return formatData(`${data}T12:00:00${OFFSET}`, estilo);
}

export const ROTULO_TIPO: Record<TipoAtendimento, string> = {
  aplicacao: "Aplicação",
  manutencao: "Manutenção",
};

export const ROTULO_COR: Record<CorFio, string> = { preto: "Preto", marrom: "Marrom" };

/** No meio da frase: "Volume Brasileiro, aplicação, fios pretos". */
export const FIOS_DA_COR: Record<CorFio, string> = { preto: "fios pretos", marrom: "fios marrons" };

export function mensagemComprovante(a: {
  nome: string;
  servico: string;
  tipo: TipoAtendimento;
  cor: CorFio | null;
  inicioISO: string;
  sinal: number;
  /** Ex.: "25%". */
  percentual: string;
}): string {
  const linhas = [
    `Olá, Ruthe! Sou ${a.nome || "cliente do site"} e acabei de agendar pelo site.`,
    `Procedimento: ${a.servico} (${ROTULO_TIPO[a.tipo]})`,
    a.cor ? `Cor dos fios: ${ROTULO_COR[a.cor]}` : null,
    `Data: ${formatData(a.inicioISO)}`,
    `Horário: ${formatHora(a.inicioISO)}`,
    `Sinal (${a.percentual}): ${formatBRL(a.sinal)} via Pix`,
    "Segue o comprovante do pagamento do sinal:",
  ];
  return linhas.filter((l): l is string => l !== null).join("\n");
}
