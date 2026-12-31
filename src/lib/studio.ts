// Dados fixos do estúdio usados em todo o site.
export const STUDIO = {
  nome: "Ruthe Cristina",
  marca: "Ruthe Cristina — Lash Design",
  slogan: "Transforme cílios em confiança e beleza.",
  subtitulo: "Especialista em Fios Tecnológicos e Naturalidade no Olhar.",
  endereco: "Rua 4, Quadra 4, Lote 21 — Studio Pétalas, Galeria Colorado",
  bairro: "Bairro Chácaras Colorado, Anápolis – GO",
  horario: "Terça a sábado, das 08h às 21h",
  fechado: "Domingo e segunda-feira: fechado",
  whatsappNumero: "5562981135815",
  whatsappExibicao: "(62) 98113-5815",
  instagram: "ruthedesigner",
  instagramUrl: "https://www.instagram.com/ruthedesigner",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent("Studio Pétalas, Galeria Colorado, Chácaras Colorado, Anápolis - GO"),
} as const;

export const LOCALE_AUTH = "pt-BR";

export function linkWhatsApp(mensagem?: string): string {
  const base = `https://wa.me/${STUDIO.whatsappNumero}`;
  return mensagem ? `${base}?text=${encodeURIComponent(mensagem)}` : base;
}

/** Imagem mostrada quando o link do site é enviado no WhatsApp. Só vale com o endereço completo. */
export function imagemDoLink(origem: string) {
  const imagem = `${origem}/compartilhar.jpg`;
  return [
    { property: "og:image", content: imagem },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: `${STUDIO.marca}. Agende seu horário online.` },
    { name: "twitter:image", content: imagem },
  ];
}

export const ORIENTACOES_PRE = [
  "Venha sem maquiagem nos olhos.",
  "Evite produtos oleosos (cremes, loções, óleos e maquiagem à prova d'água) antes do atendimento.",
  "Retire as lentes de contato antes de iniciar.",
  "Venha com roupa confortável para permanecer deitada na maca.",
  "Utilize o banheiro antes do início do procedimento.",
] as const;

export const CUIDADOS_POS = [
  "Não molhar nas primeiras 24h.",
  "Não coçar ou puxar os fios.",
  "Não usar rímel nas extensões.",
  "Evitar água quente e saunas.",
  "Evitar demaquilante com óleo.",
  "Higienizar diariamente.",
  "Pentear diariamente.",
  "Enxugar o rosto delicadamente.",
  "Não dormir com o rosto no travesseiro.",
  "Manter a manutenção em dia.",
] as const;

export const CRITERIOS_MANUTENCAO = [
  "Não realizo manutenção de extensões feitas por outras profissionais. Nesse caso, é necessária a Remoção + Nova Aplicação.",
  "O prazo máximo é de até 28 dias (ideal entre 15 e 20 dias), com pelo menos 50% a 60% dos fios.",
  "Após 2 a 3 manutenções, recomenda-se a remoção total e uma nova aplicação.",
] as const;
