create table public.convites_admin (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  role public.app_role not null default 'admin',
  usado_em timestamptz,
  usado_por uuid,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.convites_admin to authenticated;
grant all on public.convites_admin to service_role;
alter table public.convites_admin enable row level security;
create policy "Convites: admin gerencia" on public.convites_admin for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
insert into public.convites_admin (email, role) values
  ('bielsegundo2020@icloud.com', 'admin'),
  ('cristinaruthe@gmail.com', 'admin');