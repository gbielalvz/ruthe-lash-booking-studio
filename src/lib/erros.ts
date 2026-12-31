// Chrome, Safari e Firefox avisam a falta de internet em inglês, cada um com as suas palavras.
const SEM_INTERNET = /failed to fetch|load failed|networkerror/i;

/** O que mostrar quando algo não salva. As mensagens do banco já chegam em português. */
export function textoDoErro(erro: { message: string }): string {
  return SEM_INTERNET.test(erro.message)
    ? "Sem conexão com a internet. Confira e tente de novo."
    : erro.message;
}

/** Erros do login: o Supabase responde em inglês, com um código fixo para cada caso. */
const ERROS_DE_ACESSO: Record<string, string> = {
  invalid_credentials: "E-mail ou senha não conferem.",
  email_not_confirmed: "Falta confirmar o seu e-mail.",
  user_already_exists: "Este e-mail já tem conta. Entre com a sua senha.",
  email_exists: "Este e-mail já tem conta. Entre com a sua senha.",
  weak_password: "Escolha uma senha mais difícil de adivinhar.",
  same_password: "A senha nova precisa ser diferente da atual.",
  otp_expired: "O código não confere ou já venceu. Peça outro.",
  email_address_invalid: "Confira o e-mail digitado.",
  validation_failed: "Confira o e-mail digitado.",
  over_email_send_rate_limit:
    "Muitos e-mails em pouco tempo. Espere alguns minutos e tente de novo.",
  over_request_rate_limit: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
  email_address_not_authorized: "O envio de e-mails do site ainda não está ligado.",
  reauthentication_needed: "Por segurança, saia da conta e entre de novo antes de trocar a senha.",
  session_not_found: "Sua sessão terminou. Entre de novo para continuar.",
};

export function textoDoErroDeAcesso(erro: { message: string; code?: string | undefined }): string {
  const conhecido = erro.code ? ERROS_DE_ACESSO[erro.code] : undefined;
  if (conhecido) return conhecido;
  if (SEM_INTERNET.test(erro.message)) return textoDoErro(erro);
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}
