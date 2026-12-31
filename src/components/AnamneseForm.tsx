import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { textoDoErro } from "@/lib/erros";
import { cn } from "@/lib/utils";

export const PERGUNTAS = [
  { chave: "rimel", texto: "Está usando rímel?", alerta: false, detalhe: null },
  { chave: "gestante", texto: "É gestante?", alerta: true, detalhe: "De quantas semanas?" },
  {
    chave: "procedimento_recente",
    texto: "Fez algum procedimento recente nos olhos?",
    alerta: true,
    detalhe: "Qual e quando?",
  },
  {
    chave: "alergias",
    texto: "Possui alergias a esmaltes, cosméticos ou cianoacrilato?",
    alerta: true,
    detalhe: "Quais?",
  },
  { chave: "tireoide", texto: "Possui problemas de tireoide?", alerta: false, detalhe: "Qual?" },
  {
    chave: "problema_ocular",
    texto: "Possui glaucoma, blefarite ou algum problema ocular?",
    alerta: true,
    detalhe: "Qual?",
  },
  {
    chave: "oncologico",
    texto: "Está em tratamento oncológico?",
    alerta: true,
    detalhe: "Descreva, se quiser.",
  },
  { chave: "dorme_de_lado", texto: "Dorme de lado?", alerta: false, detalhe: "Qual lado?" },
] as const;

export type ChavePergunta = (typeof PERGUNTAS)[number]["chave"];
export interface Resposta {
  resposta: boolean;
  detalhe: string;
}
export type RespostasSaude = Partial<Record<ChavePergunta, Resposta>> & {
  outras_informacoes?: string;
};

export interface DadosPessoais {
  nome: string;
  nascimento: string;
  telefone: string;
  email: string;
  cpf: string;
  profissao: string;
  endereco: string;
}

export interface Ficha {
  dados_pessoais: Json;
  respostas_saude: Json;
  possui_alerta: boolean;
  autoriza_procedimento: boolean;
  autoriza_imagem: boolean;
  assinado_em: string;
}

const DADOS_VAZIOS: DadosPessoais = {
  nome: "",
  nascimento: "",
  telefone: "",
  email: "",
  cpf: "",
  profissao: "",
  endereco: "",
};

export function lerDados(json: Json | undefined): DadosPessoais {
  const o = json && typeof json === "object" && !Array.isArray(json) ? json : {};
  const out = { ...DADOS_VAZIOS };
  for (const k of Object.keys(DADOS_VAZIOS) as (keyof DadosPessoais)[]) {
    const v = o[k];
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function lerRespostas(json: Json | undefined): RespostasSaude {
  const o = json && typeof json === "object" && !Array.isArray(json) ? json : {};
  const out: RespostasSaude = {};
  for (const p of PERGUNTAS) {
    const v = o[p.chave];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      out[p.chave] = {
        resposta: v["resposta"] === true,
        detalhe: typeof v["detalhe"] === "string" ? v["detalhe"] : "",
      };
    }
  }
  const outras = o["outras_informacoes"];
  if (typeof outras === "string") out.outras_informacoes = outras;
  return out;
}

const dadosSchema = z.object({
  nome: z.string().trim().min(3, "Informe seu nome completo.").max(120),
  nascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe sua data de nascimento."),
  telefone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v.replace(/\D/g, "").length >= 10, "Informe um telefone com DDD."),
  email: z.string().trim().email("E-mail inválido.").max(255),
  cpf: z
    .string()
    .trim()
    .refine((v) => v.replace(/\D/g, "").length === 11, "O CPF deve ter 11 dígitos."),
  profissao: z.string().trim().max(120),
  endereco: z.string().trim().min(5, "Informe seu endereço.").max(255),
});

interface Props {
  userId: string;
  inicial?: Ficha | null;
  sugestao?: Partial<DadosPessoais>;
  textoBotao?: string;
  onSalvo?: () => void;
}

export function AnamneseForm({
  userId,
  inicial,
  sugestao,
  textoBotao = "Salvar ficha",
  onSalvo,
}: Props) {
  const queryClient = useQueryClient();
  const [dados, setDados] = useState<DadosPessoais>(() => {
    const base = lerDados(inicial?.dados_pessoais);
    return {
      ...base,
      nome: base.nome || sugestao?.nome || "",
      email: base.email || sugestao?.email || "",
      telefone: base.telefone || sugestao?.telefone || "",
    };
  });
  const [respostas, setRespostas] = useState<RespostasSaude>(() =>
    lerRespostas(inicial?.respostas_saude),
  );
  const [autorizaProcedimento, setAutorizaProcedimento] = useState(
    inicial?.autoriza_procedimento ?? false,
  );
  const [autorizaImagem, setAutorizaImagem] = useState(inicial?.autoriza_imagem ?? false);
  const [erros, setErros] = useState<Record<string, string>>({});

  const salvar = useMutation({
    mutationFn: async () => {
      const d = dadosSchema.parse(dados);
      const perfil = await supabase
        .from("profiles")
        .upsert(
          { user_id: userId, nome: d.nome, telefone: d.telefone, email: d.email },
          { onConflict: "user_id" },
        );
      if (perfil.error) throw perfil.error;
      const saude: RespostasSaude = {
        outras_informacoes: (respostas.outras_informacoes ?? "").slice(0, 1000),
      };
      for (const p of PERGUNTAS) {
        const r = respostas[p.chave];
        saude[p.chave] = {
          resposta: r?.resposta === true,
          detalhe: r?.resposta ? (r.detalhe ?? "").slice(0, 300) : "",
        };
      }
      const ficha = await supabase.from("fichas_anamnese").upsert(
        {
          cliente_id: userId,
          dados_pessoais: d as unknown as NonNullable<Json>,
          respostas_saude: saude as unknown as NonNullable<Json>,
          autoriza_procedimento: autorizaProcedimento,
          autoriza_imagem: autorizaImagem,
          assinado_em: new Date().toISOString(),
        },
        { onConflict: "cliente_id" },
      );
      if (ficha.error) throw ficha.error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["ficha", userId] });
      toast.success("Ficha de anamnese salva.");
      onSalvo?.();
    },
    onError: (e) => toast.error(textoDoErro(e)),
  });

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const novos: Record<string, string> = {};
    const r = dadosSchema.safeParse(dados);
    if (!r.success) {
      for (const issue of r.error.issues) {
        const campo = String(issue.path[0] ?? "");
        if (campo && !novos[campo]) novos[campo] = issue.message;
      }
    }
    for (const p of PERGUNTAS) {
      if (respostas[p.chave] === undefined) novos[p.chave] = "Responda Sim ou Não.";
    }
    if (!autorizaProcedimento)
      novos["autoriza"] = "Esta declaração é obrigatória para realizar o procedimento.";
    setErros(novos);
    if (Object.keys(novos).length > 0) {
      toast.error("Revise os campos destacados.");
      // A ficha é longa e o botão fica no fim: leva a cliente ao primeiro campo com erro.
      requestAnimationFrame(() => {
        const primeiro = form.querySelector<HTMLElement>('[aria-invalid="true"]');
        primeiro?.focus({ preventScroll: true });
        primeiro?.scrollIntoView({ block: "center" });
      });
      return;
    }
    salvar.mutate();
  }

  const campo = (
    k: keyof DadosPessoais,
    label: string,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`ficha-${k}`}>{label}</Label>
      <Input
        id={`ficha-${k}`}
        value={dados[k]}
        onChange={(e) => setDados((d) => ({ ...d, [k]: e.target.value }))}
        aria-invalid={!!erros[k]}
        aria-describedby={erros[k] ? `erro-${k}` : undefined}
        {...extra}
      />
      {erros[k] && (
        <p id={`erro-${k}`} className="text-sm text-destructive">
          {erros[k]}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={enviar} className="space-y-8" noValidate>
      <fieldset className="space-y-4">
        <legend className="font-display text-2xl font-medium text-primary">Dados cadastrais</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {campo("nome", "Nome completo", { autoComplete: "name", maxLength: 120 })}
          {campo("nascimento", "Data de nascimento", { type: "date" })}
          {campo("telefone", "Telefone / WhatsApp", {
            type: "tel",
            autoComplete: "tel",
            placeholder: "(62) 90000-0000",
            maxLength: 20,
          })}
          {campo("email", "E-mail", { type: "email", autoComplete: "email", maxLength: 255 })}
          {campo("cpf", "CPF", {
            inputMode: "numeric",
            placeholder: "000.000.000-00",
            maxLength: 14,
          })}
          {campo("profissao", "Profissão", { maxLength: 120 })}
        </div>
        {campo("endereco", "Endereço", { autoComplete: "street-address", maxLength: 255 })}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-2xl font-medium text-primary">Avaliação ocular</legend>
        {PERGUNTAS.map((p) => {
          const r = respostas[p.chave];
          return (
            <div
              key={p.chave}
              className={cn(
                "rounded-xl border bg-background/60 p-4",
                erros[p.chave] ? "border-destructive" : "border-border",
              )}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                <p id={`q-${p.chave}`} className="text-sm font-medium text-foreground">
                  {p.texto}
                </p>
                <RadioGroup
                  aria-labelledby={`q-${p.chave}`}
                  aria-invalid={!!erros[p.chave]}
                  aria-describedby={erros[p.chave] ? `erro-${p.chave}` : undefined}
                  className="flex gap-4"
                  value={r === undefined ? "" : r.resposta ? "sim" : "nao"}
                  onValueChange={(v) =>
                    setRespostas((prev) => ({
                      ...prev,
                      [p.chave]: { resposta: v === "sim", detalhe: prev[p.chave]?.detalhe ?? "" },
                    }))
                  }
                >
                  <div className="flex items-center gap-1.5">
                    <RadioGroupItem value="sim" id={`${p.chave}-sim`} />
                    <Label htmlFor={`${p.chave}-sim`}>Sim</Label>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <RadioGroupItem value="nao" id={`${p.chave}-nao`} />
                    <Label htmlFor={`${p.chave}-nao`}>Não</Label>
                  </div>
                </RadioGroup>
              </div>
              {r?.resposta && p.detalhe && (
                <Input
                  className="mt-3"
                  placeholder={p.detalhe}
                  aria-label={p.detalhe}
                  maxLength={300}
                  value={r.detalhe}
                  onChange={(e) =>
                    setRespostas((prev) => ({
                      ...prev,
                      [p.chave]: { resposta: true, detalhe: e.target.value },
                    }))
                  }
                />
              )}
              {erros[p.chave] && (
                <p id={`erro-${p.chave}`} className="mt-2 text-sm text-destructive">
                  {erros[p.chave]}
                </p>
              )}
            </div>
          );
        })}
        <div className="space-y-1.5">
          <Label htmlFor="ficha-outras">
            Existe alguma outra informação importante para a profissional?
          </Label>
          <Textarea
            id="ficha-outras"
            maxLength={1000}
            value={respostas.outras_informacoes ?? ""}
            onChange={(e) =>
              setRespostas((prev) => ({ ...prev, outras_informacoes: e.target.value }))
            }
          />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-2xl font-medium text-primary">
          Termos de ciência
        </legend>
        <div className="flex items-start gap-3">
          <Checkbox
            id="aut-proc"
            checked={autorizaProcedimento}
            onCheckedChange={(v) => setAutorizaProcedimento(v === true)}
            aria-invalid={!!erros["autoriza"]}
            aria-describedby={erros["autoriza"] ? "erro-autoriza" : undefined}
            className="mt-0.5"
          />
          <Label htmlFor="aut-proc" className="text-sm font-normal leading-relaxed">
            <strong>Obrigatório.</strong> Declaro que as informações acima são verdadeiras, autorizo
            a realização do procedimento e me comprometo a seguir os cuidados pós-procedimento.
          </Label>
        </div>
        {erros["autoriza"] && (
          <p id="erro-autoriza" className="text-sm text-destructive">
            {erros["autoriza"]}
          </p>
        )}
        <div className="flex items-start gap-3">
          <Checkbox
            id="aut-img"
            checked={autorizaImagem}
            onCheckedChange={(v) => setAutorizaImagem(v === true)}
            className="mt-0.5"
          />
          <Label htmlFor="aut-img" className="text-sm font-normal leading-relaxed">
            <strong>Opcional.</strong> Autorizo o registro fotográfico do resultado e a divulgação
            profissional no Instagram @ruthedesigner. Você pode agendar normalmente sem marcar esta
            opção.
          </Label>
        </div>
        <p className="text-xs text-muted-foreground">
          Seus dados de saúde são vistos apenas por você e pela Ruthe Cristina, conforme a LGPD.
        </p>
      </fieldset>

      <Button
        type="submit"
        size="lg"
        className="w-full rounded-full sm:w-auto"
        disabled={salvar.isPending}
      >
        {salvar.isPending ? "Salvando…" : textoBotao}
      </Button>
    </form>
  );
}
