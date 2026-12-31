import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, MessageCircle, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Carregando } from "@/components/AcessoRestrito";
import { lerDados, lerRespostas, PERGUNTAS } from "@/components/AnamneseForm";
import { BotaoRemover } from "@/components/admin/BotaoRemover";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { telefoneParaWhatsApp } from "@/lib/notificacoes";
import { formatTelefone } from "@/lib/painel";
import { formatData, formatHora, ROTULO_TIPO, type TipoAtendimento } from "@/lib/agenda";
import { textoDoErro } from "@/lib/erros";
import { cn } from "@/lib/utils";

const CAMPOS = [
  { k: "mapping", rotulo: "Mapping" },
  { k: "estilo", rotulo: "Estilo" },
  { k: "curvatura", rotulo: "Curvatura" },
  { k: "espessura", rotulo: "Espessura" },
  { k: "modelo_fios", rotulo: "Modelo dos fios" },
  { k: "adesivo", rotulo: "Adesivo / Cola" },
  { k: "olho_esquerdo", rotulo: "Notas do olho esquerdo" },
  { k: "olho_direito", rotulo: "Notas do olho direito" },
] as const;
type CampoTecnico = (typeof CAMPOS)[number]["k"];
const VAZIO: Record<CampoTecnico, string> = {
  mapping: "",
  estilo: "",
  curvatura: "",
  espessura: "",
  modelo_fios: "",
  adesivo: "",
  olho_esquerdo: "",
  olho_direito: "",
};

export function ClientesTab({
  clienteId,
  onSelecionar,
}: {
  clienteId: string | undefined;
  onSelecionar: (id: string | undefined) => void;
}) {
  const [busca, setBusca] = useState("");
  const termo = busca
    .trim()
    .replace(/[%,()*\\]/g, "")
    .slice(0, 60);

  const clientes = useQuery({
    queryKey: ["admin-clientes", termo],
    enabled: !clienteId,
    queryFn: async () => {
      let q = supabase.from("profiles").select("*").order("nome").order("user_id").limit(100);
      if (termo) q = q.or(`nome.ilike.%${termo}%,telefone.ilike.%${termo}%,email.ilike.%${termo}%`);
      const [perfis, alertas] = await Promise.all([
        q,
        supabase.from("fichas_anamnese").select("cliente_id").eq("possui_alerta", true).limit(1000),
      ]);
      if (perfis.error) throw perfis.error;
      if (alertas.error) throw alertas.error;
      const comAlerta = new Set(alertas.data.map((a) => a.cliente_id));
      return perfis.data.map((p) => ({ ...p, possuiAlerta: comAlerta.has(p.user_id) }));
    },
  });

  if (clienteId)
    return <DetalheCliente clienteId={clienteId} onVoltar={() => onSelecionar(undefined)} />;

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          autoComplete="off"
          spellCheck={false}
          className="pl-9"
          placeholder="Buscar por nome, telefone ou e-mail"
          aria-label="Buscar cliente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      {clientes.isPending && <Carregando />}
      {clientes.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar as clientes.
        </p>
      )}
      {clientes.isSuccess && clientes.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          {termo
            ? "Nenhuma cliente encontrada para essa busca."
            : "Nenhuma cliente cadastrada ainda."}
        </p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {clientes.data?.map((c) => (
          <li key={c.user_id}>
            <button
              type="button"
              onClick={() => onSelecionar(c.user_id)}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-4 text-left hover:border-gold focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-primary">
                  {c.nome || "Sem nome"}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {formatTelefone(c.telefone) || c.email || "Sem contato"}
                </span>
              </span>
              {c.possuiAlerta && (
                <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-destructive-foreground">
                  <AlertTriangle className="h-3 w-3" /> Atenção
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DetalheCliente({ clienteId, onVoltar }: { clienteId: string; onVoltar: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(VAZIO);
  const [notas, setNotas] = useState("");
  const [agendamentoId, setAgendamentoId] = useState("nenhum");

  const detalhe = useQuery({
    queryKey: ["admin-cliente", clienteId],
    queryFn: async () => {
      const [perfil, ficha, agendamentos, registros] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", clienteId).maybeSingle(),
        supabase.from("fichas_anamnese").select("*").eq("cliente_id", clienteId).maybeSingle(),
        supabase
          .from("agendamentos")
          .select("*")
          .eq("cliente_id", clienteId)
          .order("inicio", { ascending: false })
          .limit(100),
        supabase
          .from("registros_tecnicos")
          .select("*")
          .eq("cliente_id", clienteId)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);
      const erro = perfil.error ?? ficha.error ?? agendamentos.error ?? registros.error;
      if (erro) throw erro;
      return {
        perfil: perfil.data,
        ficha: ficha.data,
        agendamentos: agendamentos.data ?? [],
        registros: registros.data ?? [],
      };
    },
  });

  const salvar = useMutation({
    mutationFn: async () => {
      if (Object.values(form).every((v) => !v.trim()) && !notas.trim())
        throw new Error("Preencha ao menos um campo do prontuário.");
      const { error } = await supabase.from("registros_tecnicos").insert({
        cliente_id: clienteId,
        agendamento_id: agendamentoId === "nenhum" ? null : agendamentoId,
        ...form,
        notas_privadas: notas.trim(),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Registro salvo no prontuário.");
      setForm(VAZIO);
      setNotas("");
      setAgendamentoId("nenhum");
      await queryClient.invalidateQueries({ queryKey: ["admin-cliente", clienteId] });
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("registros_tecnicos").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Registro removido.");
      await queryClient.invalidateQueries({ queryKey: ["admin-cliente", clienteId] });
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  if (detalhe.isPending) return <Carregando />;
  if (detalhe.isError || !detalhe.data.perfil) {
    return (
      <div className="space-y-3">
        <Button variant="outline" className="rounded-full" onClick={onVoltar}>
          <ArrowLeft /> Voltar
        </Button>
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar esta cliente.
        </p>
      </div>
    );
  }

  const { perfil, ficha, agendamentos, registros } = detalhe.data;
  const dados = lerDados(ficha?.dados_pessoais);
  const respostas = lerRespostas(ficha?.respostas_saude);
  const zap = telefoneParaWhatsApp(perfil.telefone);
  const porId = new Map(agendamentos.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      <Button variant="outline" className="rounded-full" onClick={onVoltar}>
        <ArrowLeft /> Todas as clientes
      </Button>

      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h1 className="text-4xl font-medium leading-tight text-primary sm:text-5xl">
            {perfil.nome || "Cliente sem nome"}
          </h1>
          <p className="truncate text-sm text-muted-foreground">
            {[formatTelefone(perfil.telefone), perfil.email].filter(Boolean).join(", ") ||
              "Sem contato cadastrado"}
          </p>
        </div>
        {zap && (
          <Button asChild className="rounded-full">
            <a href={zap} target="_blank" rel="noreferrer">
              <MessageCircle /> Chamar no WhatsApp
            </a>
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 text-sm">
          <h2 className="font-display text-2xl font-medium text-primary">Ficha de anamnese</h2>
          {!ficha && (
            <p className="mt-3 text-muted-foreground">A cliente ainda não preencheu a ficha.</p>
          )}
          {ficha && (
            <>
              {ficha.possui_alerta && (
                <p className="mt-3 flex items-center gap-2 rounded-xl bg-destructive px-3 py-2 font-semibold text-destructive-foreground">
                  <AlertTriangle className="h-4 w-4" /> Atenção na Anamnese
                </p>
              )}
              <dl className="mt-4 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                {(
                  [
                    ["Nome", dados.nome],
                    [
                      "Nascimento",
                      dados.nascimento
                        ? formatData(`${dados.nascimento}T12:00:00-03:00`, "curta")
                        : "",
                    ],
                    ["Telefone", formatTelefone(dados.telefone)],
                    ["E-mail", dados.email],
                    ["CPF", dados.cpf],
                    ["Profissão", dados.profissao],
                    ["Endereço", dados.endereco],
                  ] as const
                ).map(([r, v]) => (
                  <div key={r}>
                    <dt className="text-sm text-muted-foreground">{r}</dt>
                    <dd className="break-words text-primary">{v || "—"}</dd>
                  </div>
                ))}
              </dl>
              <ul className="mt-4 space-y-1.5 border-t border-border pt-4">
                {PERGUNTAS.map((p) => {
                  const r = respostas[p.chave];
                  const destaque =
                    p.alerta && r?.resposta
                      ? "font-semibold text-destructive"
                      : "font-medium text-primary";
                  return (
                    <li key={p.chave} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
                      <span className="text-muted-foreground">{p.texto}</span>
                      <span className={destaque}>{r?.resposta ? "Sim" : "Não"}</span>
                      {r?.resposta && r.detalhe && (
                        <span className={cn("col-span-2 break-words", destaque)}>{r.detalhe}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {respostas.outras_informacoes && (
                <p className="mt-3 text-foreground/85">
                  Outras informações: {respostas.outras_informacoes}
                </p>
              )}
              <div className="mt-4 space-y-1 border-t border-border pt-4 text-xs text-muted-foreground">
                <p>Procedimento: {ficha.autoriza_procedimento ? "autorizado" : "não autorizado"}</p>
                <p>
                  Uso de imagem no Instagram:{" "}
                  <strong>{ficha.autoriza_imagem ? "autorizado" : "NÃO autorizado"}</strong>
                </p>
                <p>Assinada em {formatData(ficha.assinado_em, "curta")}</p>
              </div>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 text-sm">
          <h2 className="font-display text-2xl font-medium text-primary">Atendimentos</h2>
          {agendamentos.length === 0 && (
            <p className="mt-3 text-muted-foreground">Nenhum agendamento.</p>
          )}
          <ul className="mt-3 divide-y divide-border">
            {agendamentos.map((a) => (
              <li
                key={a.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-medium text-primary">
                    {a.servico_nome} ({ROTULO_TIPO[a.tipo as TipoAtendimento]})
                  </p>
                  <p className="text-muted-foreground">
                    {formatData(a.inicio, "curta")} às {formatHora(a.inicio)}
                  </p>
                </div>
                <StatusBadge agendamento={a} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-2xl font-medium text-primary">Prontuário técnico</h2>
        <p className="text-sm text-muted-foreground">Privado: somente você vê estes registros.</p>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            salvar.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPOS.map((c) => (
              <div key={c.k} className="space-y-1.5">
                <Label htmlFor={`pt-${c.k}`}>{c.rotulo}</Label>
                <Input
                  id={`pt-${c.k}`}
                  maxLength={200}
                  value={form[c.k]}
                  onChange={(e) => setForm((f) => ({ ...f, [c.k]: e.target.value }))}
                />
              </div>
            ))}
            <div className="space-y-1.5">
              <Label htmlFor="pt-agendamento">Atendimento relacionado</Label>
              <Select value={agendamentoId} onValueChange={setAgendamentoId}>
                <SelectTrigger id="pt-agendamento">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nenhum</SelectItem>
                  {agendamentos
                    .filter((a) => a.status !== "cancelado")
                    .map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {formatData(a.inicio, "curta")}, {a.servico_nome}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pt-notas">Observações privadas</Label>
            <Textarea
              id="pt-notas"
              maxLength={2000}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
          </div>
          <Button type="submit" className="rounded-full" disabled={salvar.isPending}>
            {salvar.isPending ? "Salvando…" : "Salvar registro"}
          </Button>
        </form>

        {registros.length > 0 && (
          <ul className="mt-6 space-y-3 border-t border-border pt-5">
            {registros.map((r) => {
              const ag = r.agendamento_id ? porId.get(r.agendamento_id) : undefined;
              return (
                <li
                  key={r.id}
                  className="rounded-xl border border-border bg-background/60 p-4 text-sm"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <p className="font-medium text-primary">
                      {formatData(r.created_at, "curta")}
                      {ag && `, sobre ${ag.servico_nome} de ${formatData(ag.inicio, "curta")}`}
                    </p>
                    <BotaoRemover
                      rotulo={`Remover registro de ${formatData(r.created_at, "curta")}`}
                      titulo="Remover este registro?"
                      texto="As anotações somem do prontuário e não podem ser recuperadas."
                      ocupado={remover.isPending}
                      onRemover={() => remover.mutate(r.id)}
                    />
                  </div>
                  <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                    {CAMPOS.filter((c) => r[c.k]).map((c) => (
                      <div key={c.k}>
                        <dt className="inline text-muted-foreground">{c.rotulo}: </dt>
                        <dd className="inline text-primary">{r[c.k]}</dd>
                      </div>
                    ))}
                  </dl>
                  {r.notas_privadas && (
                    <p className="mt-2 whitespace-pre-wrap text-foreground/85">
                      {r.notas_privadas}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
