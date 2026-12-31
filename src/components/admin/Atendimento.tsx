import { Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarX2, Ellipsis, FileHeart, Loader2, UserX } from "lucide-react";
import { useState } from "react";

import { MenuWhatsApp } from "@/components/admin/MenuWhatsApp";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { AcoesAgenda } from "@/hooks/use-acoes-agenda";
import type { AgendamentoAdmin } from "@/lib/admin";
import {
  type CorFio,
  FIOS_DA_COR,
  formatBRL,
  ROTULO_TIPO,
  type TipoAtendimento,
} from "@/lib/agenda";
import { cn } from "@/lib/utils";

export const nomeDaCliente = (a: AgendamentoAdmin) => a.cliente?.nome.trim() || "Cliente sem nome";

/** "Volume Brasileiro, manutenção, fios pretos". */
export function descreverAtendimento(a: AgendamentoAdmin): string {
  return [
    a.servico_nome,
    ROTULO_TIPO[a.tipo as TipoAtendimento].toLowerCase(),
    a.cor_fio ? FIOS_DA_COR[a.cor_fio as CorFio] : null,
    a.mimo_incluso ? `com ${a.mimo_incluso} de mimo` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Aparece quando a ficha da cliente tem resposta que pede cuidado. */
export function AlertaFicha({ a }: { a: AgendamentoAdmin }) {
  if (!a.possuiAlerta) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-destructive-foreground">
      <AlertTriangle aria-hidden="true" className="size-3" /> Atenção na Anamnese
    </span>
  );
}

export function ObservacaoCliente({ a }: { a: AgendamentoAdmin }) {
  if (!a.observacao_cliente) return null;
  return (
    <p className="mt-2 border-l-2 border-gold/60 pl-3 text-sm leading-relaxed text-foreground/85">
      {a.observacao_cliente}
    </p>
  );
}

type Encerramento = "cancelar" | "falta";

/** Os botões de um horário: a ação do momento em destaque, o WhatsApp e o resto em "Mais". */
export function BotoesDoAtendimento({
  agendamento: a,
  acoes,
  agora,
  className,
  classNameMais,
}: {
  agendamento: AgendamentoAdmin;
  acoes: AcoesAgenda;
  agora: Date;
  className?: string;
  /** Posição do botão "Mais opções". */
  classNameMais?: string;
}) {
  // O tipo continua guardado ao fechar, para o texto não trocar enquanto a janela some.
  const [encerrar, setEncerrar] = useState<{ tipo: Encerramento; aberto: boolean }>({
    tipo: "cancelar",
    aberto: false,
  });
  const nome = nomeDaCliente(a);
  const salvando = acoes.salvando === a.id;
  const vencido = a.status === "cancelado" && a.motivo_cancelamento === "expirado";
  const ativo = a.status === "pendente" || a.status === "confirmado";
  // Concluir e registrar falta só fazem sentido depois da hora marcada.
  const chegou = a.status === "confirmado" && new Date(a.inicio) <= agora;

  const principal = a.status === "pendente" || vencido || chegou;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {principal && (
        <Button
          variant={vencido ? "outline" : "default"}
          className="h-11 flex-1 rounded-full px-4 sm:flex-none sm:px-6"
          disabled={acoes.ocupado}
          aria-label={
            chegou
              ? `Concluir atendimento de ${nome}`
              : vencido
                ? `Confirmar mesmo assim o horário de ${nome}`
                : `Confirmar horário de ${nome}`
          }
          onClick={() => (chegou ? acoes.concluir(a) : acoes.confirmar(a))}
        >
          {salvando && (
            <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          )}
          {chegou ? "Concluir" : vencido ? "Confirmar mesmo assim" : "Confirmar"}
        </Button>
      )}
      <MenuWhatsApp agendamento={a} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className={cn("size-11 rounded-full p-0", classNameMais)}
            aria-label={`Mais opções de ${nome}`}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuItem asChild className="min-h-11 cursor-pointer">
              <Link to="/admin" search={{ aba: "clientes", cliente: a.cliente_id }}>
                <FileHeart /> Ficha da cliente
              </Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {ativo && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {chegou && (
                  <DropdownMenuItem
                    className="min-h-11 cursor-pointer"
                    onSelect={() => setEncerrar({ tipo: "falta", aberto: true })}
                  >
                    <UserX /> Registrar falta
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  className="min-h-11 cursor-pointer text-destructive focus:text-destructive"
                  onSelect={() => setEncerrar({ tipo: "cancelar", aberto: true })}
                >
                  <CalendarX2 /> Cancelar horário
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <DialogoEncerrar
        agendamento={a}
        {...encerrar}
        acoes={acoes}
        onFechar={() => setEncerrar((e) => ({ ...e, aberto: false }))}
      />
    </div>
  );
}

function DialogoEncerrar({
  agendamento: a,
  tipo,
  aberto,
  acoes,
  onFechar,
}: {
  agendamento: AgendamentoAdmin;
  tipo: Encerramento;
  aberto: boolean;
  acoes: AcoesAgenda;
  onFechar: () => void;
}) {
  const [manterCredito, setManterCredito] = useState(true);
  const nome = nomeDaCliente(a);
  const falta = tipo === "falta";
  // Sinal que já veio de um crédito só vale para uma remarcação, então não vira crédito de novo.
  const podeCredito = !falta && a.sinal_pago && a.credito_origem_id === null;
  return (
    <AlertDialog open={aberto} onOpenChange={(abrir) => !abrir && onFechar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-2xl">
            {falta ? `${nome} não veio?` : `Cancelar o horário de ${nome}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {falta
              ? "O atendimento fica registrado como falta no histórico da cliente e o sinal não é reembolsado."
              : "O horário volta a ficar disponível no site e a cliente recebe um aviso. O registro continua no histórico dela."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {podeCredito && (
          <div className="flex items-start gap-3 rounded-xl bg-secondary p-3">
            <Checkbox
              id={`credito-${a.id}`}
              checked={manterCredito}
              onCheckedChange={(v) => setManterCredito(v === true)}
              className="mt-0.5"
            />
            <Label
              htmlFor={`credito-${a.id}`}
              className="text-sm font-normal leading-relaxed text-foreground"
            >
              Manter o sinal de {formatBRL(Number(a.valor_sinal))} como crédito para a cliente
              remarcar uma vez em até 30 dias.
            </Label>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() =>
              falta ? acoes.registrarFalta(a) : acoes.cancelar(a, podeCredito && manterCredito)
            }
          >
            {falta ? "Registrar falta" : "Cancelar horário"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function EsqueletoDaLista({ linhas = 3 }: { linhas?: number }) {
  return (
    <div role="status" className="divide-y divide-border">
      <span className="sr-only">Carregando…</span>
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="flex gap-5 px-4 py-6 sm:px-6">
          <Skeleton className="h-9 w-16 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Skeleton className="h-5 w-40 max-w-full" />
            <Skeleton className="h-4 w-64 max-w-full" />
            <Skeleton className="h-11 w-32 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErroAoCarregar({ texto, onTentar }: { texto: string; onTentar: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <p className="text-destructive">{texto}</p>
      <Button variant="outline" className="h-11 rounded-full px-6" onClick={onTentar}>
        Tentar novamente
      </Button>
    </div>
  );
}
