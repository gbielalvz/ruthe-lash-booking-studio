import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Carregando } from "@/components/AcessoRestrito";
import { BotaoRemover } from "@/components/admin/BotaoRemover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { bloqueiosQuery } from "@/lib/admin";
import { formatDataDia, hojeSP } from "@/lib/agenda";
import { textoDoErro } from "@/lib/erros";

export function BloqueiosTab() {
  const queryClient = useQueryClient();
  const hoje = hojeSP();
  const [data, setData] = useState("");
  const [diaInteiro, setDiaInteiro] = useState(true);
  const [inicio, setInicio] = useState("12:00");
  const [fim, setFim] = useState("13:00");
  const [motivo, setMotivo] = useState("");

  const bloqueios = useQuery(bloqueiosQuery(hoje));

  const invalidar = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-bloqueios"] }),
      queryClient.invalidateQueries({ queryKey: ["ocupados"] }),
    ]);

  const criar = useMutation({
    mutationFn: async () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < hoje)
        throw new Error("Escolha uma data de hoje em diante.");
      if (!diaInteiro && fim <= inicio)
        throw new Error("O horário final deve ser depois do inicial.");
      const { error } = await supabase.from("bloqueios_agenda").insert({
        data,
        dia_inteiro: diaInteiro,
        hora_inicio: diaInteiro ? null : inicio,
        hora_fim: diaInteiro ? null : fim,
        motivo: motivo.trim().slice(0, 200),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Bloqueio criado. Esse período não aparece mais para agendamento.");
      setMotivo("");
      await invalidar();
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("bloqueios_agenda").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Bloqueio removido.");
      await invalidar();
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <form
        className="space-y-4 rounded-2xl border border-border bg-card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          criar.mutate();
        }}
      >
        <h2 className="text-2xl font-medium text-primary">Novo bloqueio</h2>
        <p className="text-sm text-muted-foreground">
          Use para folgas, almoço ou dias de curso. Agendamentos já marcados não são alterados.
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="bloq-data">Data</Label>
          <Input
            id="bloq-data"
            type="date"
            min={hoje}
            value={data}
            onChange={(e) => setData(e.target.value)}
            required
          />
        </div>
        <div className="flex items-center gap-3">
          <Switch id="bloq-dia" checked={diaInteiro} onCheckedChange={setDiaInteiro} />
          <Label htmlFor="bloq-dia">Dia inteiro</Label>
        </div>
        {!diaInteiro && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="bloq-inicio">Das</Label>
              <Input
                id="bloq-inicio"
                type="time"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bloq-fim">Até</Label>
              <Input
                id="bloq-fim"
                type="time"
                value={fim}
                onChange={(e) => setFim(e.target.value)}
                required
              />
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="bloq-motivo">Motivo (só você vê)</Label>
          <Input
            id="bloq-motivo"
            maxLength={200}
            placeholder="Folga, almoço, curso…"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full rounded-full" disabled={criar.isPending}>
          {criar.isPending ? "Salvando…" : "Bloquear"}
        </Button>
      </form>

      <div>
        <h2 className="text-2xl font-medium text-primary">Bloqueios futuros</h2>
        {bloqueios.isPending && <Carregando />}
        {bloqueios.isError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Não foi possível carregar os bloqueios.
          </p>
        )}
        {bloqueios.isSuccess && bloqueios.data.length === 0 && (
          <p className="mt-3 rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Nenhum bloqueio cadastrado.
          </p>
        )}
        <ul className="mt-3 space-y-2">
          {bloqueios.data?.map((b) => (
            <li
              key={b.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="min-w-0">
                <p className="font-medium first-letter:uppercase text-primary">
                  {formatDataDia(b.data)}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {b.dia_inteiro
                    ? "Dia inteiro"
                    : `Das ${(b.hora_inicio ?? "").slice(0, 5)} às ${(b.hora_fim ?? "").slice(0, 5)}`}
                  {b.motivo && `: ${b.motivo}`}
                </p>
              </div>
              <BotaoRemover
                rotulo={`Remover bloqueio de ${formatDataDia(b.data)}`}
                titulo="Remover este bloqueio?"
                texto="O horário volta a ficar livre para as clientes agendarem no site."
                ocupado={remover.isPending}
                onRemover={() => remover.mutate(b.id)}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
