create type public.app_role as enum ('admin', 'cliente');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
create table public.profiles (
  user_id uuid primary key,
  nome text not null default '',
  telefone text not null default '',
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.servicos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text not null default '',
  preco_aplicacao numeric(10,2) not null check (preco_aplicacao >= 0),
  preco_manutencao numeric(10,2) check (preco_manutencao >= 0),
  duracao_min integer not null check (duracao_min between 15 and 600),
  duracao_exibicao text,
  duracao_manutencao_min integer check (duracao_manutencao_min between 15 and 600),
  retencao_texto text not null default '',
  tem_cor_marrom boolean not null default false,
  mimo_incluso text,
  foto_url text,
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);
create table public.galeria (
  id uuid primary key default gen_random_uuid(),
  titulo text not null default '',
  categoria text not null default '',
  imagem_url text not null,
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);
create table public.configuracoes (
  id boolean primary key default true check (id),
  chave_pix text not null,
  tipo_chave_pix text not null default 'CNPJ',
  favorecido text not null default '',
  percentual_sinal integer not null default 25 check (percentual_sinal between 0 and 100),
  prazo_pagamento_min integer not null default 120 check (prazo_pagamento_min > 0),
  updated_at timestamptz not null default now()
);
create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(user_id),
  servico_id uuid not null references public.servicos(id),
  servico_nome text not null,
  tipo text not null check (tipo in ('aplicacao', 'manutencao')),
  cor_fio text check (cor_fio in ('preto', 'marrom')),
  mimo_incluso text,
  inicio timestamptz not null,
  fim timestamptz not null,
  fim_com_intervalo timestamptz not null,
  data date not null,
  hora_inicio time not null,
  hora_fim time not null,
  status text not null default 'pendente' check (status in ('pendente', 'confirmado', 'concluido', 'cancelado')),
  motivo_cancelamento text check (motivo_cancelamento in ('cliente', 'estudio', 'expirado', 'falta')),
  preco_total numeric(10,2) not null,
  valor_sinal numeric(10,2) not null,
  sinal_pago boolean not null default false,
  sinal_confirmado_em timestamptz,
  expira_em timestamptz,
  credito_origem_id uuid references public.agendamentos(id),
  credito_disponivel boolean not null default false,
  credito_expira_em timestamptz,
  credito_usado_em timestamptz,
  observacao_cliente text not null default '',
  cancelado_em timestamptz,
  created_at timestamptz not null default now(),
  constraint agendamentos_sem_sobreposicao exclude using gist (tstzrange(inicio, fim_com_intervalo) with &&) where (status <> 'cancelado')
);
create index agendamentos_cliente_idx on public.agendamentos (cliente_id, inicio desc);
create index agendamentos_inicio_idx on public.agendamentos (inicio);
create index agendamentos_servico_idx on public.agendamentos (servico_id);
create index agendamentos_credito_origem_idx on public.agendamentos (credito_origem_id);
create table public.fichas_anamnese (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null unique references public.profiles(user_id),
  dados_pessoais jsonb not null default '{}'::jsonb,
  respostas_saude jsonb not null default '{}'::jsonb,
  possui_alerta boolean not null default false,
  autoriza_procedimento boolean not null default false,
  autoriza_imagem boolean not null default false,
  assinado_em timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.registros_tecnicos (
  id uuid primary key default gen_random_uuid(),
  agendamento_id uuid references public.agendamentos(id),
  cliente_id uuid not null references public.profiles(user_id),
  mapping text not null default '',
  estilo text not null default '',
  curvatura text not null default '',
  espessura text not null default '',
  modelo_fios text not null default '',
  adesivo text not null default '',
  olho_esquerdo text not null default '',
  olho_direito text not null default '',
  notas_privadas text not null default '',
  created_at timestamptz not null default now()
);
create index registros_tecnicos_cliente_idx on public.registros_tecnicos (cliente_id, created_at desc);
create index registros_tecnicos_agendamento_idx on public.registros_tecnicos (agendamento_id);
create table public.bloqueios_agenda (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  hora_inicio time,
  hora_fim time,
  dia_inteiro boolean not null default false,
  motivo text not null default '',
  created_at timestamptz not null default now(),
  check (dia_inteiro or (hora_inicio is not null and hora_fim is not null and hora_fim > hora_inicio))
);
create index bloqueios_agenda_data_idx on public.bloqueios_agenda (data);
create table public.convites_admin (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  role public.app_role not null default 'admin',
  usado_em timestamptz,
  usado_por uuid,
  created_at timestamptz not null default now()
);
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
create table public.preferencias_notificacao (
  user_id uuid primary key,
  lembretes_ativos boolean not null default true,
  lembrete_manutencao boolean not null default true,
  resumo_diario_admin boolean not null default true,
  telegram_ativo boolean not null default true,
  updated_at timestamptz not null default now()
);

-- PERMISSOES: tira o acesso amplo que o Supabase concede por padrao e devolve so o necessario
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant select on public.servicos, public.galeria to anon;
grant select on public.user_roles, public.notificacoes to authenticated;
grant select, insert, update on public.profiles, public.fichas_anamnese, public.preferencias_notificacao to authenticated;
grant select, insert, update, delete on public.servicos, public.galeria, public.registros_tecnicos, public.bloqueios_agenda, public.convites_admin to authenticated;
grant select, update on public.configuracoes, public.agendamentos to authenticated;
grant update (lida, lida_em) on public.notificacoes to authenticated;

alter table public.user_roles enable row level security;
alter table public.profiles enable row level security;
alter table public.servicos enable row level security;
alter table public.galeria enable row level security;
alter table public.configuracoes enable row level security;
alter table public.agendamentos enable row level security;
alter table public.fichas_anamnese enable row level security;
alter table public.registros_tecnicos enable row level security;
alter table public.bloqueios_agenda enable row level security;
alter table public.convites_admin enable row level security;
alter table public.notificacoes enable row level security;
alter table public.preferencias_notificacao enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Usuario le os proprios papeis" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
create policy "Perfil: leitura propria ou admin" on public.profiles for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Perfil: cria o proprio" on public.profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Perfil: edita o proprio" on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Servicos: visitantes veem ativos" on public.servicos for select to anon using (ativo);
create policy "Servicos: ativos ou admin" on public.servicos for select to authenticated using (ativo or (select public.has_role((select auth.uid()), 'admin')));
create policy "Servicos: admin cria" on public.servicos for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Servicos: admin edita" on public.servicos for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Servicos: admin remove" on public.servicos for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Galeria: visitantes veem ativos" on public.galeria for select to anon using (ativo);
create policy "Galeria: ativos ou admin" on public.galeria for select to authenticated using (ativo or (select public.has_role((select auth.uid()), 'admin')));
create policy "Galeria: admin cria" on public.galeria for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Galeria: admin edita" on public.galeria for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Galeria: admin remove" on public.galeria for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Config: admin le" on public.configuracoes for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Config: admin edita" on public.configuracoes for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Agendamentos: proprios ou admin" on public.agendamentos for select to authenticated using (cliente_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Agendamentos: admin edita" on public.agendamentos for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Ficha: propria ou admin" on public.fichas_anamnese for select to authenticated using (cliente_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Ficha: cria a propria" on public.fichas_anamnese for insert to authenticated with check (cliente_id = (select auth.uid()));
create policy "Ficha: edita a propria" on public.fichas_anamnese for update to authenticated using (cliente_id = (select auth.uid())) with check (cliente_id = (select auth.uid()));
create policy "Prontuario: admin le" on public.registros_tecnicos for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Prontuario: admin cria" on public.registros_tecnicos for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Prontuario: admin edita" on public.registros_tecnicos for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Prontuario: admin remove" on public.registros_tecnicos for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Bloqueios: admin le" on public.bloqueios_agenda for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Bloqueios: admin cria" on public.bloqueios_agenda for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Bloqueios: admin edita" on public.bloqueios_agenda for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Bloqueios: admin remove" on public.bloqueios_agenda for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Convites: admin gerencia" on public.convites_admin for all to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Notificacoes: le as proprias" on public.notificacoes for select to authenticated using (user_id = (select auth.uid()));
create policy "Notificacoes: marca as proprias" on public.notificacoes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Preferencias: le as proprias" on public.preferencias_notificacao for select to authenticated using (user_id = (select auth.uid()));
create policy "Preferencias: cria as proprias" on public.preferencias_notificacao for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Preferencias: edita as proprias" on public.preferencias_notificacao for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.notificacoes;

-- FOTOS (bucket privado, servido pelo site)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', false, 8388608, array['image/*']);
create policy "Catalogo fotos: admin le" on storage.objects for select to authenticated using (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Catalogo fotos: admin envia" on storage.objects for insert to authenticated with check (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Catalogo fotos: admin troca" on storage.objects for update to authenticated using (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin'))) with check (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Catalogo fotos: admin remove" on storage.objects for delete to authenticated using (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));
