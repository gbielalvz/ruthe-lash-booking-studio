import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { textoDoErro } from "@/lib/erros";
import {
  type PreferenciasCliente,
  preferenciasQuery,
  salvarPreferencias,
} from "@/lib/notificacoes-queries";

export function LinhaPreferencia({
  id,
  titulo,
  texto,
  ligada,
  desativada,
  onMudar,
}: {
  id: string;
  titulo: string;
  texto: string;
  ligada: boolean;
  desativada?: boolean;
  onMudar: (v: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4">
      <div>
        <Label htmlFor={id} className="text-sm font-semibold text-primary">
          {titulo}
        </Label>
        <p id={`${id}-texto`} className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {texto}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-texto`}
        checked={ligada}
        disabled={desativada}
        onCheckedChange={onMudar}
      />
    </div>
  );
}

/** Escolhas da cliente. Não aparece enquanto o banco não tem a tabela de preferências. */
export function PreferenciasNotificacao({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const opcoes = preferenciasQuery(userId);
  const prefs = useQuery(opcoes);
  const salvar = useMutation({
    mutationFn: (p: PreferenciasCliente) => salvarPreferencias(userId, p),
    onSuccess: (_d, p) => {
      queryClient.setQueryData(opcoes.queryKey, p);
      toast.success("Preferência salva.");
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  if (!prefs.data) return null;
  const atual = salvar.isPending ? salvar.variables : prefs.data;

  return (
    <section>
      <h2 className="text-3xl font-medium text-primary">Lembretes e avisos</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Os avisos aparecem no sino, no topo do site. Mudanças no seu agendamento são sempre
        avisadas.
      </p>
      <div className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card px-5">
        <LinhaPreferencia
          id="pref-lembretes"
          titulo="Lembretes do atendimento"
          texto="Na véspera e no dia do horário, cuidados depois do atendimento e crédito perto de vencer."
          ligada={atual.lembretes_ativos}
          desativada={salvar.isPending}
          onMudar={(v) => salvar.mutate({ ...atual, lembretes_ativos: v })}
        />
        <LinhaPreferencia
          id="pref-manutencao"
          titulo="Convite para a manutenção"
          texto="Um aviso 18 dias depois da extensão, dentro da janela ideal."
          ligada={atual.lembrete_manutencao}
          desativada={salvar.isPending}
          onMudar={(v) => salvar.mutate({ ...atual, lembrete_manutencao: v })}
        />
      </div>
    </section>
  );
}
