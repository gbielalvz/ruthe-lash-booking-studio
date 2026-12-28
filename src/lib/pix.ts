// Quem pode ver a chave Pix: a dona de um agendamento pendente dentro do prazo, ou a administradora.
export interface DadosPix {
  chave_pix: string;
  tipo_chave_pix: string;
  favorecido: string;
}

export function podeVerPix(opts: {
  agendamento: { cliente_id: string; status: string; expira_em: string | null } | null;
  userId: string;
  admin: boolean;
  agora?: Date;
}): boolean {
  if (opts.admin) return true;
  const a = opts.agendamento;
  if (!a || a.cliente_id !== opts.userId || a.status !== "pendente") return false;
  const agora = opts.agora ?? new Date();
  return a.expira_em === null || new Date(a.expira_em).getTime() > agora.getTime();
}
