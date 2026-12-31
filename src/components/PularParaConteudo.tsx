/** Primeiro item do Tab: leva quem usa o teclado direto ao conteúdo, sem passar pelo menu. */
export function PularParaConteudo() {
  return (
    <a
      href="#conteudo"
      className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-3 focus-visible:z-50 focus-visible:rounded-full focus-visible:bg-primary focus-visible:px-5 focus-visible:py-2.5 focus-visible:font-medium focus-visible:text-primary-foreground"
    >
      Pular para o conteúdo
    </a>
  );
}
