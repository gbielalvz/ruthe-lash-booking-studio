import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Carregando } from "@/components/AcessoRestrito";
import { BotaoRemover } from "@/components/admin/BotaoRemover";
import { FotoServico } from "@/components/ServicoCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { enviarFoto, type GaleriaRow, type ServicoRow } from "@/lib/admin";
import { calcularSinal, formatBRL, formatDuracao } from "@/lib/agenda";
import { textoDoErro } from "@/lib/erros";
import { lerPolitica } from "@/lib/politica";
import { catalogoQuery } from "@/lib/queries";

interface FormServico {
  nome: string;
  descricao: string;
  preco_aplicacao: string;
  preco_manutencao: string;
  duracao_min: string;
  duracao_exibicao: string;
  duracao_manutencao_min: string;
  retencao_texto: string;
  tem_cor_marrom: boolean;
  mimo_incluso: string;
  ativo: boolean;
  ordem: string;
  foto_url: string | null;
}

function paraForm(s: ServicoRow | null, ordem: number): FormServico {
  return {
    nome: s?.nome ?? "",
    descricao: s?.descricao ?? "",
    preco_aplicacao: s ? String(Number(s.preco_aplicacao)) : "",
    preco_manutencao: s?.preco_manutencao == null ? "" : String(Number(s.preco_manutencao)),
    duracao_min: s ? String(s.duracao_min) : "120",
    duracao_exibicao: s?.duracao_exibicao ?? "",
    duracao_manutencao_min:
      s?.duracao_manutencao_min == null ? "" : String(s.duracao_manutencao_min),
    retencao_texto: s?.retencao_texto ?? "",
    tem_cor_marrom: s?.tem_cor_marrom ?? false,
    mimo_incluso: s?.mimo_incluso ?? "",
    ativo: s?.ativo ?? true,
    ordem: String(s?.ordem ?? ordem),
    foto_url: s?.foto_url ?? null,
  };
}

function numero(v: string): number {
  return Number(v.replace(",", "."));
}

function validar(f: FormServico): TablesInsert<"servicos"> {
  const nome = f.nome.trim();
  if (nome.length < 2) throw new Error("Informe o nome do serviço.");
  const preco = numero(f.preco_aplicacao);
  if (!f.preco_aplicacao.trim() || !Number.isFinite(preco) || preco < 0)
    throw new Error("Informe o preço da aplicação.");
  const dur = Number(f.duracao_min);
  if (!Number.isInteger(dur) || dur < 15 || dur > 600 || dur % 15 !== 0) {
    throw new Error(
      "A duração na agenda deve ser em minutos, múltipla de 15 (ex.: 30, 90, 120, 210).",
    );
  }
  const temPrecoManut = f.preco_manutencao.trim() !== "";
  const temDurManut = f.duracao_manutencao_min.trim() !== "";
  if (temPrecoManut !== temDurManut)
    throw new Error(
      "Para oferecer manutenção, preencha o preço e a duração da manutenção (ou deixe os dois vazios).",
    );
  const precoManut = temPrecoManut ? numero(f.preco_manutencao) : null;
  const durManut = temDurManut ? Number(f.duracao_manutencao_min) : null;
  if (precoManut !== null && (!Number.isFinite(precoManut) || precoManut < 0))
    throw new Error("Preço de manutenção inválido.");
  if (
    durManut !== null &&
    (!Number.isInteger(durManut) || durManut < 15 || durManut > 600 || durManut % 15 !== 0)
  ) {
    throw new Error("A duração da manutenção deve ser em minutos, múltipla de 15.");
  }
  const ordem = Number(f.ordem);
  return {
    nome: nome.slice(0, 80),
    descricao: f.descricao.trim().slice(0, 600),
    preco_aplicacao: Math.round(preco * 100) / 100,
    preco_manutencao: precoManut === null ? null : Math.round(precoManut * 100) / 100,
    duracao_min: dur,
    duracao_exibicao: f.duracao_exibicao.trim().slice(0, 40) || null,
    duracao_manutencao_min: durManut,
    retencao_texto: f.retencao_texto.trim().slice(0, 80),
    tem_cor_marrom: f.tem_cor_marrom,
    mimo_incluso: f.mimo_incluso.trim().slice(0, 60) || null,
    ativo: f.ativo,
    ordem: Number.isInteger(ordem) ? ordem : 0,
    foto_url: f.foto_url,
  };
}

export function CatalogoTab() {
  const queryClient = useQueryClient();
  const [novo, setNovo] = useState(false);
  const servicos = useQuery({
    queryKey: ["admin-servicos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("servicos")
        .select("*")
        .order("ordem")
        .order("nome")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const galeria = useQuery({
    queryKey: ["admin-galeria"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("galeria")
        .select("*")
        .order("ordem")
        .order("created_at")
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
  const invalidar = (chave: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [chave] }),
      queryClient.invalidateQueries({ queryKey: ["catalogo"] }),
    ]);

  return (
    <div className="space-y-12">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 className="text-3xl font-medium text-primary">Serviços</h2>
            <p className="text-sm text-muted-foreground">
              Preços, tempos e descrições aparecem no site assim que você salva.
            </p>
          </div>
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => setNovo(true)}
            disabled={novo}
          >
            <Plus /> Novo serviço
          </Button>
        </div>
        {servicos.isPending && <Carregando />}
        {servicos.isError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Não foi possível carregar os serviços.
          </p>
        )}
        <div className="mt-5 space-y-4">
          {novo && (
            <EditorServico
              servico={null}
              ordem={(servicos.data?.length ?? 0) + 1}
              onSalvo={async () => {
                setNovo(false);
                await invalidar("admin-servicos");
              }}
              onCancelar={() => setNovo(false)}
            />
          )}
          {servicos.data?.map((s) => (
            <EditorServico
              key={s.id}
              servico={s}
              ordem={s.ordem}
              onSalvo={() => invalidar("admin-servicos")}
            />
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-3xl font-medium text-primary">Galeria de resultados</h2>
        <p className="text-sm text-muted-foreground">
          Fotos exibidas na página inicial. Publique apenas imagens de clientes que autorizaram o
          uso.
        </p>
        {galeria.isPending && <Carregando />}
        {galeria.isError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Não foi possível carregar a galeria.
          </p>
        )}
        <Galeria fotos={galeria.data ?? []} onMudou={() => invalidar("admin-galeria")} />
      </section>
    </div>
  );
}

function EditorServico({
  servico,
  ordem,
  onSalvo,
  onCancelar,
}: {
  servico: ServicoRow | null;
  ordem: number;
  onSalvo: () => Promise<unknown>;
  onCancelar?: () => void;
}) {
  const [f, setF] = useState(() => paraForm(servico, ordem));
  const [aberto, setAberto] = useState(servico === null);
  const arquivo = useRef<HTMLInputElement>(null);
  const id = servico?.id ?? "novo";
  const set = <K extends keyof FormServico>(k: K, v: FormServico[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const salvar = useMutation({
    mutationFn: async () => {
      const dados = validar(f);
      const r = servico
        ? await supabase.from("servicos").update(dados).eq("id", servico.id)
        : await supabase.from("servicos").insert(dados);
      if (r.error) throw new Error(r.error.message);
    },
    onSuccess: async () => {
      toast.success(servico ? `${f.nome} atualizado.` : "Serviço criado.");
      await onSalvo();
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  const foto = useMutation({
    mutationFn: (file: File) => enviarFoto("servicos", file),
    onSuccess: (url) => {
      set("foto_url", url);
      toast.success("Foto enviada. Clique em Salvar para publicar.");
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  const { percentual } = lerPolitica(useQuery(catalogoQuery).data?.config);
  const precoNum = numero(f.preco_aplicacao);
  const durNum = Number(f.duracao_min);

  return (
    <article className="rounded-2xl border border-border bg-card">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 p-4 text-left focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
          <FotoServico servico={{ foto_url: f.foto_url, nome: "" }} />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-2xl font-semibold leading-tight text-primary">
            {f.nome || "Novo serviço"}
          </span>
          {Number.isFinite(precoNum) && f.preco_aplicacao && (
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {formatBRL(precoNum)}, com sinal de {formatBRL(calcularSinal(precoNum, percentual))}
            </span>
          )}
          {Number.isInteger(durNum) && durNum > 0 && (
            <span className="block text-sm text-muted-foreground">
              {formatDuracao(durNum)} na agenda
            </span>
          )}
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${f.ativo ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
        >
          {f.ativo ? "Ativo" : "Pausado"}
        </span>
      </button>

      {aberto && (
        <form
          className="space-y-4 border-t border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            salvar.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Campo id={`${id}-nome`} rotulo="Nome" className="sm:col-span-2">
              <Input
                id={`${id}-nome`}
                maxLength={80}
                value={f.nome}
                onChange={(e) => set("nome", e.target.value)}
              />
            </Campo>
            <Campo id={`${id}-preco`} rotulo="Preço da aplicação (R$)">
              <Input
                id={`${id}-preco`}
                inputMode="decimal"
                value={f.preco_aplicacao}
                onChange={(e) => set("preco_aplicacao", e.target.value)}
              />
            </Campo>
            <Campo
              id={`${id}-dur`}
              rotulo="Tempo na agenda (min)"
              ajuda="Usado para reservar o horário."
            >
              <Input
                id={`${id}-dur`}
                inputMode="numeric"
                value={f.duracao_min}
                onChange={(e) => set("duracao_min", e.target.value)}
              />
            </Campo>
            <Campo
              id={`${id}-durtxt`}
              rotulo="Tempo exibido no site"
              ajuda="Opcional. Ex.: 2h30 a 3h30."
            >
              <Input
                id={`${id}-durtxt`}
                maxLength={40}
                value={f.duracao_exibicao}
                onChange={(e) => set("duracao_exibicao", e.target.value)}
              />
            </Campo>
            <Campo
              id={`${id}-pm`}
              rotulo="Preço da manutenção (R$)"
              ajuda="Vazio = sem manutenção."
            >
              <Input
                id={`${id}-pm`}
                inputMode="decimal"
                value={f.preco_manutencao}
                onChange={(e) => set("preco_manutencao", e.target.value)}
              />
            </Campo>
            <Campo id={`${id}-dm`} rotulo="Tempo da manutenção (min)">
              <Input
                id={`${id}-dm`}
                inputMode="numeric"
                value={f.duracao_manutencao_min}
                onChange={(e) => set("duracao_manutencao_min", e.target.value)}
              />
            </Campo>
            <Campo id={`${id}-ret`} rotulo="Retenção / duração">
              <Input
                id={`${id}-ret`}
                maxLength={80}
                value={f.retencao_texto}
                onChange={(e) => set("retencao_texto", e.target.value)}
              />
            </Campo>
            <Campo id={`${id}-mimo`} rotulo="Brinde incluso" ajuda="Opcional. Ex.: Spa Labial.">
              <Input
                id={`${id}-mimo`}
                maxLength={60}
                value={f.mimo_incluso}
                onChange={(e) => set("mimo_incluso", e.target.value)}
              />
            </Campo>
            <Campo id={`${id}-ordem`} rotulo="Ordem no site">
              <Input
                id={`${id}-ordem`}
                inputMode="numeric"
                value={f.ordem}
                onChange={(e) => set("ordem", e.target.value)}
              />
            </Campo>
          </div>
          <Campo id={`${id}-desc`} rotulo="Descrição">
            <Textarea
              id={`${id}-desc`}
              maxLength={600}
              rows={3}
              value={f.descricao}
              onChange={(e) => set("descricao", e.target.value)}
            />
          </Campo>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <Switch
                id={`${id}-cor`}
                checked={f.tem_cor_marrom}
                onCheckedChange={(v) => set("tem_cor_marrom", v)}
              />
              <Label htmlFor={`${id}-cor`}>Oferece fios preto ou marrom</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id={`${id}-ativo`}
                checked={f.ativo}
                onCheckedChange={(v) => set("ativo", v)}
              />
              <Label htmlFor={`${id}-ativo`}>Visível no site</Label>
            </div>
            <input
              ref={arquivo}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label={`Foto de ${f.nome || "novo serviço"}`}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) foto.mutate(file);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={foto.isPending}
              onClick={() => arquivo.current?.click()}
            >
              <ImagePlus />{" "}
              {foto.isPending ? "Enviando…" : f.foto_url ? "Trocar foto" : "Enviar foto"}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="rounded-full" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando…" : "Salvar"}
            </Button>
            {onCancelar && (
              <Button type="button" variant="ghost" className="rounded-full" onClick={onCancelar}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      )}
    </article>
  );
}

function Campo({
  id,
  rotulo,
  ajuda,
  className,
  children,
}: {
  id: string;
  rotulo: string;
  ajuda?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {ajuda && <p className="text-xs text-muted-foreground">{ajuda}</p>}
    </div>
  );
}

function Galeria({ fotos, onMudou }: { fotos: GaleriaRow[]; onMudou: () => Promise<unknown> }) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [titulo, setTitulo] = useState("");

  const adicionar = useMutation({
    mutationFn: async (file: File) => {
      const url = await enviarFoto("galeria", file);
      const { error } = await supabase.from("galeria").insert({
        titulo: titulo.trim().slice(0, 80),
        imagem_url: url,
        ordem: fotos.reduce((m, f) => Math.max(m, f.ordem), 0) + 1,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Foto adicionada à galeria.");
      setTitulo("");
      await onMudou();
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  const alternar = useMutation({
    mutationFn: async (f: GaleriaRow) => {
      const { error } = await supabase.from("galeria").update({ ativo: !f.ativo }).eq("id", f.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: onMudou,
    onError: (e) => toast.error(textoDoErro(e)),
  });

  const remover = useMutation({
    mutationFn: async (f: GaleriaRow) => {
      const { error } = await supabase.from("galeria").delete().eq("id", f.id);
      if (error) throw new Error(error.message);
      // Apaga também o arquivo enviado pelo painel (fotos originais do catálogo ficam fora deste armazenamento).
      const prefixo = "/api/public/foto/";
      if (f.imagem_url.startsWith(prefixo)) {
        const { error: erroArquivo } = await supabase.storage
          .from("catalogo")
          .remove([f.imagem_url.slice(prefixo.length)]);
        if (erroArquivo) console.error("Não foi possível apagar o arquivo da foto", erroArquivo);
      }
    },
    onSuccess: async () => {
      toast.success("Foto removida da galeria.");
      await onMudou();
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  return (
    <div className="mt-5 space-y-5">
      <div className="grid grid-cols-1 items-end gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-1.5">
          <Label htmlFor="galeria-titulo">Legenda da nova foto (opcional)</Label>
          <Input
            id="galeria-titulo"
            maxLength={80}
            placeholder="Ex.: Volume Brasileiro"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </div>
        <input
          ref={arquivo}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Nova foto da galeria"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) adicionar.mutate(file);
            e.target.value = "";
          }}
        />
        <Button
          className="rounded-full"
          disabled={adicionar.isPending}
          onClick={() => arquivo.current?.click()}
        >
          <ImagePlus /> {adicionar.isPending ? "Enviando…" : "Adicionar foto"}
        </Button>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {fotos.map((f) => (
          <li key={f.id} className="overflow-hidden rounded-2xl border border-border bg-card">
            <img
              src={f.imagem_url}
              alt={f.titulo || "Foto da galeria"}
              loading="lazy"
              className={`aspect-square w-full object-cover ${f.ativo ? "" : "opacity-40"}`}
            />
            <div className="space-y-2 p-3">
              <p className="truncate text-sm font-medium text-primary">
                {f.titulo || "Sem legenda"}
              </p>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <div className="flex items-center gap-2">
                  <Switch
                    id={`gal-${f.id}`}
                    checked={f.ativo}
                    disabled={alternar.isPending}
                    onCheckedChange={() => alternar.mutate(f)}
                  />
                  <Label htmlFor={`gal-${f.id}`} className="text-xs font-normal">
                    Visível
                  </Label>
                </div>
                <BotaoRemover
                  rotulo={`Remover ${f.titulo || "foto"}`}
                  titulo="Remover esta foto?"
                  texto="Ela sai da galeria do site e não pode ser recuperada. Para só esconder, desligue “Visível”."
                  ocupado={remover.isPending}
                  onRemover={() => remover.mutate(f)}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
