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
revoke execute on function public.ficha_calcula_alerta() from public, anon, authenticated;
create trigger ficha_calcula_alerta_trg before insert or update on public.fichas_anamnese
  for each row execute function public.ficha_calcula_alerta();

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

-- PRIMEIRO ACESSO: cria o perfil e aplica o convite de administradora, so com e-mail confirmado.
-- Uma falha aqui nunca impede o login.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.preparar_acesso()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_convite public.convites_admin%rowtype;
begin
  if new.email_confirmed_at is null or new.email is null then return new; end if;
  begin
    insert into public.profiles (user_id, nome, email)
    values (
      new.id,
      left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
      new.email
    )
    on conflict (user_id) do nothing;

    select * into v_convite from public.convites_admin
     where email = lower(new.email) and usado_em is null for update;
    if found then
      insert into public.user_roles (user_id, role) values (new.id, v_convite.role)
      on conflict (user_id, role) do nothing;
      update public.convites_admin set usado_em = now(), usado_por = new.id where id = v_convite.id;
    end if;
  exception when others then
    raise warning 'preparar_acesso falhou: %', sqlerrm;
  end;
  return new;
end $$;
revoke execute on function private.preparar_acesso() from public, anon, authenticated;
create trigger preparar_acesso_trg
  after insert or update of email_confirmed_at, last_sign_in_at on auth.users
  for each row execute function private.preparar_acesso();
