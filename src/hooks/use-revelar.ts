import { useEffect } from "react";

/**
 * Faz os elementos com `data-revelar` surgirem quando entram na tela (o movimento fica em styles.css).
 * A página vem visível do servidor: só se esconde o que ainda está abaixo da tela, então nada some
 * sem JavaScript nem para quem pediu menos movimento no aparelho.
 */
export function useRevelar() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const escondidos = [...document.querySelectorAll<HTMLElement>("[data-revelar]")].filter(
      (el) => el.getBoundingClientRect().top >= window.innerHeight,
    );
    const mostrar = (el: HTMLElement) => delete el.dataset["oculto"];

    const observador = new IntersectionObserver(
      (entradas) => {
        // Os que entram juntos surgem um depois do outro.
        entradas
          .filter((e) => e.isIntersecting)
          .forEach(({ target }, ordem) => {
            const el = target as HTMLElement;
            el.style.setProperty("--ordem", String(Math.min(ordem, 4)));
            mostrar(el);
            observador.unobserve(el);
          });
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const el of escondidos) {
      el.dataset["oculto"] = "";
      observador.observe(el);
    }
    return () => {
      observador.disconnect();
      escondidos.forEach(mostrar);
    };
  }, []);
}
