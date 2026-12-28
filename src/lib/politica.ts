// Política do sinal: percentual e prazo vêm de `configuracoes`, com valores seguros quando faltam.
import { PERCENTUAL_SINAL, PRAZO_PAGAMENTO_MIN } from "./agenda";

export interface PoliticaSinal {
  percentual_sinal: number;
  prazo_pagamento_min: number;
}

export interface PoliticaExibicao {
  /** Percentual do sinal, de 0 a 100. */
  percentual: number;
  /** Prazo para pagar, em minutos. */
  prazoMin: number;
  /** Ex.: "25%". */
  sinal: string;
  /** Ex.: "75%". */
  restante: string;
  /** Ex.: "2 horas". */
  prazo: string;
}

function percentualValido(v: number | null | undefined): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? v : PERCENTUAL_SINAL;
}

function prazoValido(v: number | null | undefined): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : PRAZO_PAGAMENTO_MIN;
}

/** Prazo por extenso: "2 horas", "1 hora e 30 minutos", "45 minutos". */
export function formatPrazo(min: number): string {
  const total = Math.max(1, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  const horas = h > 0 ? `${h} ${h === 1 ? "hora" : "horas"}` : "";
  const minutos = m > 0 ? `${m} ${m === 1 ? "minuto" : "minutos"}` : "";
  return [horas, minutos].filter(Boolean).join(" e ");
}

export function lerPolitica(config: Partial<PoliticaSinal> | null | undefined): PoliticaExibicao {
  const percentual = percentualValido(config?.percentual_sinal);
  const prazoMin = prazoValido(config?.prazo_pagamento_min);
  return {
    percentual,
    prazoMin,
    sinal: `${percentual}%`,
    restante: `${100 - percentual}%`,
    prazo: formatPrazo(prazoMin),
  };
}

/**
 * Política gravada em um agendamento já feito. Valor do sinal e prazo são copiados na reserva (RN12),
 * então uma mudança posterior em `configuracoes` não altera o que a cliente contratou.
 */
export function politicaDoAgendamento(
  a: { preco_total: number; valor_sinal: number; created_at: string; expira_em: string | null },
  config: Partial<PoliticaSinal> | null | undefined,
): PoliticaExibicao {
  const preco = Number(a.preco_total);
  const percentual = preco > 0 ? Math.round((Number(a.valor_sinal) / preco) * 100) : undefined;
  const prazoMs = a.expira_em
    ? new Date(a.expira_em).getTime() - new Date(a.created_at).getTime()
    : NaN;
  const atual = lerPolitica(config);
  return lerPolitica({
    percentual_sinal: percentual ?? atual.percentual,
    prazo_pagamento_min: prazoMs > 0 ? prazoMs / 60_000 : atual.prazoMin,
  });
}
