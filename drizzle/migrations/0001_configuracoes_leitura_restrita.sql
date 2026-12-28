drop policy "Config: leitura publica" on public.configuracoes;
revoke select on public.configuracoes from anon;
create policy "Config: admin le" on public.configuracoes for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));