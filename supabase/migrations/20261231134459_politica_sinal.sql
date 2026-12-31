-- O sinal e o prazo aparecem na página inicial. A tabela também guarda a chave Pix e continua
-- fechada, então a vitrine lê só estas duas colunas.
create function public.politica_sinal()
returns table (percentual_sinal integer, prazo_pagamento_min integer)
language sql stable security definer set search_path = '' as $$
  select c.percentual_sinal::integer, c.prazo_pagamento_min::integer
    from public.configuracoes c limit 1;
$$;
revoke execute on function public.politica_sinal() from public;
grant execute on function public.politica_sinal() to anon, authenticated, service_role;
