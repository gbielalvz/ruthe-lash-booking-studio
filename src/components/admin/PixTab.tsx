import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Carregando } from "@/components/AcessoRestrito";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { textoDoErro } from "@/lib/erros";
import { lerPolitica } from "@/lib/politica";

export function PixTab() {
  const queryClient = useQueryClient();
  const config = useQuery({
    queryKey: ["admin-config"],
    queryFn: async () => {
      const { data, error } = await supabase.from("configuracoes").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [chave, setChave] = useState("");
  const [tipo, setTipo] = useState("");
  const [favorecido, setFavorecido] = useState("");
  useEffect(() => {
    if (config.data) {
      setChave(config.data.chave_pix);
      setTipo(config.data.tipo_chave_pix);
      setFavorecido(config.data.favorecido);
    }
  }, [config.data]);

  const salvar = useMutation({
    mutationFn: async () => {
      if (chave.trim().length < 5) throw new Error("Informe a chave Pix.");
      const { error } = await supabase
        .from("configuracoes")
        .update({
          chave_pix: chave.trim().slice(0, 120),
          tipo_chave_pix: tipo.trim().slice(0, 30) || "Pix",
          favorecido: favorecido.trim().slice(0, 80),
          updated_at: new Date().toISOString(),
        })
        .eq("id", true);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Dados do Pix atualizados.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-config"] }),
        queryClient.invalidateQueries({ queryKey: ["pix-agendamento"] }),
      ]);
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  if (config.isPending) return <Carregando />;
  if (config.isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar os dados do Pix.
      </p>
    );

  const politica = lerPolitica(config.data);

  return (
    <form
      className="max-w-lg space-y-4 rounded-2xl border border-border bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        salvar.mutate();
      }}
    >
      <h2 className="text-3xl font-medium text-primary">Pix do sinal</h2>
      <p className="text-sm text-muted-foreground">
        Só quem tem um agendamento aguardando sinal vê esta chave, junto com o valor exato do sinal
        ({politica.sinal}) e o prazo de {politica.prazo} para pagar.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="pix-chave">Chave Pix</Label>
        <Input
          id="pix-chave"
          maxLength={120}
          value={chave}
          onChange={(e) => setChave(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pix-tipo">Tipo da chave</Label>
          <Input
            id="pix-tipo"
            maxLength={30}
            placeholder="CNPJ, CPF, e-mail, telefone…"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pix-fav">Nome do favorecido</Label>
          <Input
            id="pix-fav"
            maxLength={80}
            value={favorecido}
            onChange={(e) => setFavorecido(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" className="rounded-full" disabled={salvar.isPending}>
        {salvar.isPending ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}
