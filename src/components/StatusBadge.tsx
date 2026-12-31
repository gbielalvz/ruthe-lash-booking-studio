import type { Agendamento } from "@/lib/cliente-queries";
import { cn } from "@/lib/utils";

export function rotuloStatus(a: Pick<Agendamento, "status" | "motivo_cancelamento">): string {
  if (a.status === "pendente") return "Aguardando sinal";
  if (a.status === "confirmado") return "Confirmado";
  if (a.status === "concluido") return "Concluído";
  if (a.motivo_cancelamento === "expirado") return "Expirado (sinal não pago)";
  if (a.motivo_cancelamento === "falta") return "Falta";
  return "Cancelado";
}

export function StatusBadge({
  agendamento,
  className,
}: {
  agendamento: Pick<Agendamento, "status" | "motivo_cancelamento">;
  className?: string;
}) {
  const s = agendamento.status;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        s === "pendente" && "border-gold bg-gold-soft/50 text-primary",
        s === "confirmado" && "border-success/40 bg-success/10 text-success",
        s === "concluido" && "border-border bg-secondary text-primary",
        s === "cancelado" && "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      {rotuloStatus(agendamento)}
    </span>
  );
}
