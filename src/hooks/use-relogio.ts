import { useEffect, useState } from "react";

/** Hora atual que se atualiza sozinha, para prazos e para a virada do dia com o painel aberto. */
export function useRelogio(intervaloMs = 30_000): Date {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), intervaloMs);
    return () => clearInterval(t);
  }, [intervaloMs]);
  return agora;
}
