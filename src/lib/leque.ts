/** A partir desta quantidade o leque gira em círculo: a carta troca de lado fora da área visível. */
export const MINIMO_CIRCULAR = 7;

export function ehCircular(total: number) {
  return total >= MINIMO_CIRCULAR;
}

/** Foto que começa na frente: a primeira no leque circular, a do meio quando ele tem pontas. */
export function centroInicial(total: number) {
  return ehCircular(total) ? 0 : Math.floor(total / 2);
}

/** Distância da carta até o centro: negativa à esquerda, zero na frente, positiva à direita. */
export function posicaoNoLeque(indice: number, centro: number, total: number) {
  const distancia = indice - centro;
  if (!ehCircular(total)) return distancia;
  const volta = ((distancia % total) + total) % total;
  return volta > total / 2 ? volta - total : volta;
}

/** Próximo centro naquele sentido, ou null quando o leque já está na ponta. */
export function vizinho(centro: number, passo: 1 | -1, total: number) {
  const destino = centro + passo;
  if (ehCircular(total)) return (destino + total) % total;
  return destino < 0 || destino >= total ? null : destino;
}
