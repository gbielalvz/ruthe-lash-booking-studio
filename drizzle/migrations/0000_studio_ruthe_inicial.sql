create type public.app_role as enum ('admin', 'cliente');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Usuario le os proprios papeis" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

-- PROFILES
create table public.profiles (
  user_id uuid primary key,
  nome text not null default '',
  telefone text not null default '',
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Perfil: leitura propria ou admin" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Perfil: cria o proprio" on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Perfil: edita o proprio" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- SERVICOS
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
grant select on public.servicos to anon;
grant select, insert, update, delete on public.servicos to authenticated;
grant all on public.servicos to service_role;
alter table public.servicos enable row level security;
create policy "Servicos: visitantes veem ativos" on public.servicos for select to anon using (ativo);
create policy "Servicos: ativos ou admin" on public.servicos for select to authenticated
  using (ativo or (select public.has_role((select auth.uid()), 'admin')));
create policy "Servicos: admin cria" on public.servicos for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Servicos: admin edita" on public.servicos for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Servicos: admin remove" on public.servicos for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- GALERIA
create table public.galeria (
  id uuid primary key default gen_random_uuid(),
  titulo text not null default '',
  categoria text not null default '',
  imagem_url text not null,
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.galeria to anon;
grant select, insert, update, delete on public.galeria to authenticated;
grant all on public.galeria to service_role;
alter table public.galeria enable row level security;
create policy "Galeria: visitantes veem ativos" on public.galeria for select to anon using (ativo);
create policy "Galeria: ativos ou admin" on public.galeria for select to authenticated
  using (ativo or (select public.has_role((select auth.uid()), 'admin')));
create policy "Galeria: admin cria" on public.galeria for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Galeria: admin edita" on public.galeria for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Galeria: admin remove" on public.galeria for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- CONFIGURACOES (linha unica)
create table public.configuracoes (
  id boolean primary key default true check (id),
  chave_pix text not null,
  tipo_chave_pix text not null default 'CNPJ',
  favorecido text not null default '',
  percentual_sinal integer not null default 25 check (percentual_sinal between 0 and 100),
  prazo_pagamento_min integer not null default 120 check (prazo_pagamento_min > 0),
  updated_at timestamptz not null default now()
);
grant select on public.configuracoes to anon;
grant select, update on public.configuracoes to authenticated;
grant all on public.configuracoes to service_role;
alter table public.configuracoes enable row level security;
create policy "Config: leitura publica" on public.configuracoes for select to anon, authenticated using (true);
create policy "Config: admin edita" on public.configuracoes for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- AGENDAMENTOS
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
grant select, update on public.agendamentos to authenticated;
grant all on public.agendamentos to service_role;
alter table public.agendamentos enable row level security;
create policy "Agendamentos: proprios ou admin" on public.agendamentos for select to authenticated
  using (cliente_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Agendamentos: admin edita" on public.agendamentos for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- FICHAS DE ANAMNESE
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
grant select, insert, update on public.fichas_anamnese to authenticated;
grant all on public.fichas_anamnese to service_role;
alter table public.fichas_anamnese enable row level security;
create policy "Ficha: propria ou admin" on public.fichas_anamnese for select to authenticated
  using (cliente_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Ficha: cria a propria" on public.fichas_anamnese for insert to authenticated
  with check (cliente_id = (select auth.uid()));
create policy "Ficha: edita a propria" on public.fichas_anamnese for update to authenticated
  using (cliente_id = (select auth.uid())) with check (cliente_id = (select auth.uid()));

create or replace function public.ficha_calcula_alerta()
returns trigger language plpgsql set search_path = public as $$
declare r jsonb := coalesce(new.respostas_saude, '{}'::jsonb);
begin
  if not new.autoriza_procedimento then
    raise exception 'A autorização do procedimento é obrigatória.';
  end if;
  new.possui_alerta :=
       coalesce((r #>> '{gestante,resposta}')::boolean, false)
    or coalesce((r #>> '{procedimento_recente,resposta}')::boolean, false)
    or coalesce((r #>> '{alergias,resposta}')::boolean, false)
    or coalesce((r #>> '{problema_ocular,resposta}')::boolean, false)
    or coalesce((r #>> '{oncologico,resposta}')::boolean, false);
  new.updated_at := now();
  return new;
end $$;
create trigger ficha_calcula_alerta_trg before insert or update on public.fichas_anamnese
  for each row execute function public.ficha_calcula_alerta();

-- PRONTUARIO TECNICO (somente admin)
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
grant select, insert, update, delete on public.registros_tecnicos to authenticated;
grant all on public.registros_tecnicos to service_role;
alter table public.registros_tecnicos enable row level security;
create policy "Prontuario: admin le" on public.registros_tecnicos for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Prontuario: admin cria" on public.registros_tecnicos for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Prontuario: admin edita" on public.registros_tecnicos for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Prontuario: admin remove" on public.registros_tecnicos for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- BLOQUEIOS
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
grant select, insert, update, delete on public.bloqueios_agenda to authenticated;
grant all on public.bloqueios_agenda to service_role;
alter table public.bloqueios_agenda enable row level security;
create policy "Bloqueios: admin le" on public.bloqueios_agenda for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Bloqueios: admin cria" on public.bloqueios_agenda for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Bloqueios: admin edita" on public.bloqueios_agenda for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Bloqueios: admin remove" on public.bloqueios_agenda for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- FUNCOES DE AGENDA
create or replace function public.expirar_pendentes()
returns void language sql security definer set search_path = public as $$
  update public.agendamentos
     set status = 'cancelado', motivo_cancelamento = 'expirado', cancelado_em = now()
   where status = 'pendente' and expira_em is not null and expira_em < now();
$$;
revoke execute on function public.expirar_pendentes() from public;
grant execute on function public.expirar_pendentes() to anon, authenticated, service_role;

-- Retorna apenas intervalos ocupados (sem nomes nem motivos).
create or replace function public.horarios_ocupados(p_de date, p_ate date)
returns table (inicio timestamptz, fim timestamptz, com_intervalo boolean)
language sql stable security definer set search_path = public as $$
  select a.inicio, a.fim_com_intervalo, true
    from public.agendamentos a
   where a.status <> 'cancelado'
     and not (a.status = 'pendente' and a.expira_em is not null and a.expira_em < now())
     and a.data between p_de and p_ate
  union all
  select case when b.dia_inteiro then (b.data::timestamp) at time zone 'America/Sao_Paulo'
              else (b.data + b.hora_inicio) at time zone 'America/Sao_Paulo' end,
         case when b.dia_inteiro then ((b.data + 1)::timestamp) at time zone 'America/Sao_Paulo'
              else (b.data + b.hora_fim) at time zone 'America/Sao_Paulo' end,
         false
    from public.bloqueios_agenda b
   where b.data between p_de and p_ate;
$$;
revoke execute on function public.horarios_ocupados(date, date) from public;
grant execute on function public.horarios_ocupados(date, date) to anon, authenticated, service_role;

create or replace function public.cancelar_agendamento(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  a public.agendamentos%rowtype;
begin
  if v_uid is null then raise exception 'Faça login para continuar.'; end if;
  select * into a from public.agendamentos where id = p_id and cliente_id = v_uid for update;
  if not found then raise exception 'Agendamento não encontrado.'; end if;
  if a.status not in ('pendente', 'confirmado') then
    raise exception 'Este agendamento não pode mais ser cancelado.';
  end if;
  if a.sinal_pago and a.inicio - now() < interval '24 hours' then
    raise exception 'Faltam menos de 24 horas para o atendimento. Fale com a Ruthe pelo WhatsApp.';
  end if;
  update public.agendamentos
     set status = 'cancelado', motivo_cancelamento = 'cliente', cancelado_em = now(),
         credito_disponivel = (a.sinal_pago and a.credito_origem_id is null),
         credito_expira_em = case when a.sinal_pago and a.credito_origem_id is null then now() + interval '30 days' end
   where id = p_id;
end $$;
revoke execute on function public.cancelar_agendamento(uuid) from public, anon;
grant execute on function public.cancelar_agendamento(uuid) to authenticated, service_role;

create or replace function public.criar_agendamento(
  p_servico_id uuid, p_tipo text, p_cor_fio text, p_inicio timestamptz,
  p_observacao text default '', p_reagendar_de uuid default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  s public.servicos%rowtype;
  c public.configuracoes%rowtype;
  v_dur integer;
  v_preco numeric(10,2);
  v_local timestamp;
  v_fim timestamptz;
  v_fim_int timestamptz;
  v_credito public.agendamentos%rowtype;
  v_tem_credito boolean := false;
  v_sinal numeric(10,2);
  v_id uuid;
begin
  if v_uid is null then raise exception 'Faça login para continuar.'; end if;
  perform pg_advisory_xact_lock(hashtext('agenda_ruthe'));
  perform public.expirar_pendentes();

  if not exists (select 1 from public.profiles where user_id = v_uid) then
    insert into public.profiles (user_id) values (v_uid);
  end if;
  if not exists (select 1 from public.fichas_anamnese where cliente_id = v_uid and autoriza_procedimento) then
    raise exception 'Preencha a Ficha de Anamnese antes de agendar.';
  end if;

  select * into s from public.servicos where id = p_servico_id and ativo;
  if not found then raise exception 'Serviço indisponível.'; end if;
  select * into c from public.configuracoes limit 1;

  if p_tipo = 'aplicacao' then
    v_dur := s.duracao_min; v_preco := s.preco_aplicacao;
  elsif p_tipo = 'manutencao' then
    if s.preco_manutencao is null or s.duracao_manutencao_min is null then
      raise exception 'Este serviço não possui manutenção.';
    end if;
    v_dur := s.duracao_manutencao_min; v_preco := s.preco_manutencao;
  else
    raise exception 'Tipo de atendimento inválido.';
  end if;

  if p_cor_fio is not null and p_cor_fio not in ('preto', 'marrom') then
    raise exception 'Cor do fio inválida.';
  end if;
  if s.tem_cor_marrom and p_cor_fio is null then raise exception 'Escolha a cor dos fios.'; end if;
  if not s.tem_cor_marrom then p_cor_fio := null; end if;

  v_local := p_inicio at time zone 'America/Sao_Paulo';
  v_fim := p_inicio + make_interval(mins => v_dur);
  v_fim_int := v_fim + interval '15 minutes';

  if extract(isodow from v_local) not between 2 and 6 then
    raise exception 'Atendemos de terça a sábado.';
  end if;
  if extract(minute from v_local)::int not in (0, 30) or extract(second from v_local) <> 0 then
    raise exception 'Horário inválido.';
  end if;
  if v_local::time < time '08:00'
     or v_local + make_interval(mins => v_dur + 15) > date_trunc('day', v_local) + interval '21 hours' then
    raise exception 'Este horário fica fora do expediente (08h às 21h).';
  end if;
  if p_inicio < now() + interval '2 hours' then
    raise exception 'Escolha um horário com pelo menos 2 horas de antecedência.';
  end if;
  if p_inicio > now() + interval '90 days' then
    raise exception 'A agenda abre com até 90 dias de antecedência.';
  end if;

  if p_reagendar_de is not null then
    perform public.cancelar_agendamento(p_reagendar_de);
  end if;

  if (select count(*) from public.agendamentos where cliente_id = v_uid and status = 'pendente') >= 2 then
    raise exception 'Você já tem 2 agendamentos aguardando o sinal. Conclua o pagamento antes de marcar outro.';
  end if;

  if exists (select 1 from public.agendamentos a
              where a.status <> 'cancelado'
                and tstzrange(a.inicio, a.fim_com_intervalo) && tstzrange(p_inicio, v_fim_int)) then
    raise exception 'Este horário acabou de ser ocupado. Escolha outro.';
  end if;
  if exists (select 1 from public.bloqueios_agenda b
              where b.data = v_local::date
                and (b.dia_inteiro
                     or tsrange(b.data + b.hora_inicio, b.data + b.hora_fim) && tsrange(v_local, v_local + make_interval(mins => v_dur)))) then
    raise exception 'Este horário está bloqueado na agenda. Escolha outro.';
  end if;

  select * into v_credito from public.agendamentos
   where cliente_id = v_uid and credito_disponivel and credito_usado_em is null and credito_expira_em > now()
   order by credito_expira_em limit 1 for update;
  v_tem_credito := found;

  if v_tem_credito then
    v_sinal := least(v_credito.valor_sinal, v_preco);
  else
    v_sinal := round(v_preco * c.percentual_sinal / 100.0, 2);
  end if;

  insert into public.agendamentos (
    cliente_id, servico_id, servico_nome, tipo, cor_fio, mimo_incluso,
    inicio, fim, fim_com_intervalo, data, hora_inicio, hora_fim,
    status, preco_total, valor_sinal, sinal_pago, sinal_confirmado_em, expira_em,
    credito_origem_id, observacao_cliente
  ) values (
    v_uid, s.id, s.nome, p_tipo, p_cor_fio, case when p_tipo = 'aplicacao' then s.mimo_incluso end,
    p_inicio, v_fim, v_fim_int, v_local::date, v_local::time, (v_local + make_interval(mins => v_dur))::time,
    case when v_tem_credito then 'confirmado' else 'pendente' end,
    v_preco, v_sinal, v_tem_credito, case when v_tem_credito then now() end,
    case when v_tem_credito then null else now() + make_interval(mins => c.prazo_pagamento_min) end,
    case when v_tem_credito then v_credito.id end, left(coalesce(p_observacao, ''), 500)
  ) returning id into v_id;

  if v_tem_credito then
    update public.agendamentos set credito_disponivel = false, credito_usado_em = now() where id = v_credito.id;
  end if;
  return v_id;
exception
  when exclusion_violation then
    raise exception 'Este horário acabou de ser ocupado. Escolha outro.';
end $$;
revoke execute on function public.criar_agendamento(uuid, text, text, timestamptz, text, uuid) from public, anon;
grant execute on function public.criar_agendamento(uuid, text, text, timestamptz, text, uuid) to authenticated, service_role;

-- FOTOS (bucket privado "catalogo", servido pelo site)
create policy "Catalogo fotos: admin le" on storage.objects for select to authenticated
  using (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Catalogo fotos: admin envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Catalogo fotos: admin troca" on storage.objects for update to authenticated
  using (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Catalogo fotos: admin remove" on storage.objects for delete to authenticated
  using (bucket_id = 'catalogo' and (select public.has_role((select auth.uid()), 'admin')));

-- DADOS INICIAIS
insert into public.configuracoes (chave_pix, tipo_chave_pix, favorecido) values ('60.650.486/0001-35', 'CNPJ', 'Ruthe Cristina Studio');

insert into public.servicos (nome, descricao, preco_aplicacao, preco_manutencao, duracao_min, duracao_exibicao, duracao_manutencao_min, retencao_texto, tem_cor_marrom, mimo_incluso, foto_url, ordem) values
('Capping Egípcio 6D', 'Volume e alta durabilidade com acoplamento duplo de fios tecnológicos (6D/WW+) em 100% dos fios naturais, garantindo retenção e densidade maiores na extensão.', 200, null, 210, '2h30 a 3h30', null, 'Até 40 dias', true, null, '/__l5e/assets-v1/4587519f-c0fa-4a47-bbef-ad35ae06f997/capping_egipcio.jpg', 1),
('Brasileiro 6D', 'O resultado é mais natural e clean, perfeito para quem quer colocar a extensão de cílios e ficar com a aparência de "nasci assim".', 160, 120, 120, null, 90, 'Até 28 dias', false, null, '/__l5e/assets-v1/01c0117c-e822-4b72-8740-67d0f38a92d6/brasileiro_6d.jpg', 2),
('Volume Brasileiro', 'Técnica que proporciona volume na medida certa, com fios leves e bem distribuídos, garantindo um olhar marcado, expressivo e sofisticado, mantendo a naturalidade e o conforto.', 140, 100, 120, null, 90, 'Até 28 dias', true, null, '/__l5e/assets-v1/720a9579-3e6b-4190-935d-64d1bf53d94c/volume_brasileiro.jpg', 3),
('Efeito Egípcio', 'Alongamento com efeito arqueado, que levanta o olhar e valoriza os cílios externos. Traz um resultado sensual, elegante e marcante, ideal para clientes que buscam um olhar mais poderoso e definido.', 140, 100, 120, null, 90, 'Até 28 dias', true, null, '/__l5e/assets-v1/4ccccd07-116f-47a7-b813-58bcdd242c86/efeito_egipcio.jpg', 4),
('Efeito Sirena', 'Mapeamento que alonga o olhar com suavidade, destacando o canto externo e criando um efeito amendoado, elegante e levemente puxado. Ideal para quem deseja um olhar expressivo e delicadamente sedutor.', 140, 100, 120, null, 90, 'Até 28 dias', true, null, '/__l5e/assets-v1/2fe6d5aa-2314-4afd-bd97-a96b1d026c16/efeito_sirena.jpg', 5),
('Efeito Fox', 'Desenho alongado e moderno que valoriza o canto externo, trazendo sensualidade e elegância ao olhar.', 160, 110, 120, null, 90, 'Até 28 dias', true, null, null, 6),
('Lash Lifting', 'Técnica que curva, alonga e realça os cílios naturais, proporcionando um olhar mais aberto, leve e expressivo, sem a necessidade de extensão.', 140, null, 120, null, null, 'Duração de 40 a 60 dias', false, 'Spa Labial', '/__l5e/assets-v1/3af5f6a9-453a-4adb-b70e-f67a53994d8a/lash_lifting.jpg', 7),
('Spa dos Lábios', 'Esfoliação profunda, rejuvenescimento dos lábios, redução das fissuras, super hidratação e valorização da cor natural.', 30, null, 30, null, null, 'Sempre que houver necessidade (lábios ressecados)', false, null, '/__l5e/assets-v1/34541c36-20b3-4938-9e04-61d67341f608/spa_labial.jpg', 8),
('Remoção Química', 'Remoção segura e indolor das extensões, preservando a saúde dos cílios naturais. Indicada para pausa ou troca de técnica.', 40, null, 30, null, null, '', false, null, null, 9);

insert into public.galeria (titulo, categoria, imagem_url, ordem) values
('Capping Egípcio 6D', 'Extensão', '/__l5e/assets-v1/4587519f-c0fa-4a47-bbef-ad35ae06f997/capping_egipcio.jpg', 1),
('Brasileiro 6D', 'Extensão', '/__l5e/assets-v1/01c0117c-e822-4b72-8740-67d0f38a92d6/brasileiro_6d.jpg', 2),
('Volume Brasileiro', 'Extensão', '/__l5e/assets-v1/720a9579-3e6b-4190-935d-64d1bf53d94c/volume_brasileiro.jpg', 3),
('Efeito Egípcio', 'Extensão', '/__l5e/assets-v1/4ccccd07-116f-47a7-b813-58bcdd242c86/efeito_egipcio.jpg', 4),
('Efeito Sirena', 'Extensão', '/__l5e/assets-v1/2fe6d5aa-2314-4afd-bd97-a96b1d026c16/efeito_sirena.jpg', 5),
('Lash Lifting', 'Fios naturais', '/__l5e/assets-v1/3af5f6a9-453a-4adb-b70e-f67a53994d8a/lash_lifting.jpg', 6),
('Spa dos Lábios', 'Lábios', '/__l5e/assets-v1/34541c36-20b3-4938-9e04-61d67341f608/spa_labial.jpg', 7);

insert into public.user_roles (user_id, role) values ('49720f70-b3b6-454d-a25d-044c2e44506d', 'admin') on conflict do nothing;