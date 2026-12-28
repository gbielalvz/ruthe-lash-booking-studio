create or replace function public.dados_pix()
returns table (chave_pix text, tipo_chave_pix text, favorecido text)
language sql stable security definer set search_path = public as $$
  select c.chave_pix, c.tipo_chave_pix, c.favorecido
  from public.configuracoes c
  where (select auth.uid()) is not null
  limit 1
$$;
revoke execute on function public.dados_pix() from public, anon;
grant execute on function public.dados_pix() to authenticated, service_role;