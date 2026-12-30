create table public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  papel_destino text not null check (papel_destino in ('admin', 'cliente')),
  tipo text not null,
  titulo text not null,
  mensagem text not null,
  link text check (link is null or (link like '/%' and link not like '//%')),
  agendamento_id uuid references public.agendamentos(id) on delete cascade,
  lida boolean not null default false,
  lida_em timestamptz,
  chave_dedup text unique,
  created_at timestamptz not null default now()
);
create index notificacoes_pessoa_idx on public.notificacoes (user_id, created_at desc);
create index notificacoes_nao_lidas_idx on public.notificacoes (user_id) where not lida;
create index notificacoes_agendamento_idx on public.notificacoes (agendamento_id);
revoke all on public.notificacoes from anon, authenticated;
grant select on public.notificacoes to authenticated;
grant update (lida, lida_em) on public.notificacoes to authenticated;
grant all on public.notificacoes to service_role;
alter table public.notificacoes enable row level security;
create policy "Notificacoes: le as proprias" on public.notificacoes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Notificacoes: marca as proprias" on public.notificacoes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.preferencias_notificacao (
  user_id uuid primary key,
  lembretes_ativos boolean not null default true,
  lembrete_manutencao boolean not null default true,
  resumo_diario_admin boolean not null default true,
  telegram_ativo boolean not null default true,
  updated_at timestamptz not null default now()
);
revoke all on public.preferencias_notificacao from anon, authenticated;
grant select, insert, update on public.preferencias_notificacao to authenticated;
grant all on public.preferencias_notificacao to service_role;
alter table public.preferencias_notificacao enable row level security;
create policy "Preferencias: le as proprias" on public.preferencias_notificacao for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Preferencias: cria as proprias" on public.preferencias_notificacao for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Preferencias: edita as proprias" on public.preferencias_notificacao for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.notificacoes;