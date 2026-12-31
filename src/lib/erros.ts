// Chrome, Safari e Firefox avisam a falta de internet em inglês, cada um com as suas palavras.
const SEM_INTERNET = /failed to fetch|load failed|networkerror/i;

/** O que mostrar quando algo não salva. As mensagens do banco já chegam em português. */
export function textoDoErro(erro: { message: string }): string {
  return SEM_INTERNET.test(erro.message)
    ? "Sem conexão com a internet. Confira e tente de novo."
    : erro.message;
}
