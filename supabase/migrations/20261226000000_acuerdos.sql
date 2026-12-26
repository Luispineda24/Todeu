-- Acuerdos: quien debe propone valor, fecha y cuotas, y la otra persona responde
-- desde un enlace, sin cuenta. Nadie toca la tabla directo: solo estas funciones.
create schema if not exists privado;

create table public.acuerdos (
  id uuid primary key default gen_random_uuid(),
  creador uuid not null references auth.users (id) on delete cascade,
  -- Va en el enlace. Quien lo tiene puede responder, por eso es imposible de adivinar.
  token uuid not null unique default gen_random_uuid(),
  pago_id text not null check (char_length(pago_id) between 1 and 80),
  nombre text not null check (char_length(nombre) between 1 and 80),
  de text not null check (char_length(de) between 1 and 40),
  para text not null check (char_length(para) between 1 and 40),
  -- null = todavía por definir
  monto bigint check (monto between 1 and 99999999999),
  cuotas int not null default 1 check (cuotas between 1 and 24),
  frecuencia text not null default 'mensual' check (frecuencia in ('semanal', 'quincenal', 'mensual')),
  primera date,
  estado text not null default 'abierto' check (estado in ('abierto', 'aceptado', 'cancelado')),
  -- A quién le toca responder.
  turno text not null default 'otro' check (turno in ('creador', 'otro')),
  -- Sube con cada cambio: nadie acepta unas condiciones que no alcanzó a ver.
  revision int not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  vence_en timestamptz not null default now() + interval '90 days',
  check (monto is null or monto >= cuotas),
  check (estado <> 'aceptado' or (monto is not null and primera is not null))
);

create unique index acuerdos_uno_por_pago on public.acuerdos (creador, pago_id) where estado <> 'cancelado';

alter table public.acuerdos enable row level security;
revoke all on public.acuerdos from anon, authenticated;
grant select on public.acuerdos to authenticated;
create policy "ver mis acuerdos" on public.acuerdos
  for select to authenticated using ((select auth.uid()) = creador);

-- Aplica una respuesta de cualquiera de los dos lados. La fila ya viene bloqueada.
create function privado.responder(
  a public.acuerdos, p_lado text, p_revision int, p_accion text,
  p_monto bigint, p_cuotas int, p_frecuencia text, p_primera date
) returns public.acuerdos
language plpgsql set search_path = '' as $$
begin
  if a.id is null or a.vence_en < now() then raise exception 'no_existe'; end if;
  if a.estado <> 'abierto' or a.turno <> p_lado or a.revision is distinct from p_revision then
    raise exception 'cambio';
  end if;
  if a.revision >= 60 then raise exception 'muchos_cambios'; end if;

  if p_accion = 'aceptar' then
    if a.monto is null or a.primera is null then raise exception 'incompleto'; end if;
    update public.acuerdos
    set estado = 'aceptado', revision = revision + 1, actualizado_en = now()
    where id = a.id returning * into a;
  elsif p_accion = 'proponer' then
    if p_monto is null or p_primera is null or p_cuotas is null or p_frecuencia is null then
      raise exception 'incompleto';
    end if;
    if p_primera not between current_date - 1 and current_date + 1825 then raise exception 'fecha'; end if;
    update public.acuerdos
    set monto = p_monto, cuotas = p_cuotas, frecuencia = p_frecuencia, primera = p_primera,
        turno = case p_lado when 'otro' then 'creador' else 'otro' end,
        revision = revision + 1, actualizado_en = now(), vence_en = now() + interval '90 days'
    where id = a.id returning * into a;
  else
    raise exception 'accion';
  end if;
  return a;
end;
$$;

-- Lo que ve la otra persona: sin identificadores internos.
create function privado.vista(a public.acuerdos) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'nombre', a.nombre, 'de', a.de, 'para', a.para, 'monto', a.monto, 'cuotas', a.cuotas,
    'frecuencia', a.frecuencia, 'primera', a.primera, 'estado', a.estado,
    'turno', a.turno, 'revision', a.revision
  );
$$;

-- ---------- Para quien creó el acuerdo (con cuenta) ----------

create function public.crear_acuerdo(
  p_pago_id text, p_nombre text, p_de text, p_para text,
  p_monto bigint, p_cuotas int, p_frecuencia text, p_primera date
) returns public.acuerdos
language plpgsql security definer set search_path = '' as $$
declare
  yo uuid := (select auth.uid());
  a public.acuerdos;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if p_primera is not null and p_primera not between current_date - 1 and current_date + 1825 then
    raise exception 'fecha';
  end if;
  -- Un enlace que ya venció no debe impedir crear otro.
  update public.acuerdos set estado = 'cancelado'
  where creador = yo and pago_id = p_pago_id and estado = 'abierto' and vence_en < now();
  if (select count(*) from public.acuerdos
      where creador = yo and creado_en > now() - interval '1 day') >= 50 then
    raise exception 'muchos_cambios';
  end if;
  insert into public.acuerdos (creador, pago_id, nombre, de, para, monto, cuotas, frecuencia, primera)
  values (yo, p_pago_id, btrim(p_nombre), btrim(p_de), btrim(p_para), p_monto,
          coalesce(p_cuotas, 1), coalesce(p_frecuencia, 'mensual'), p_primera)
  returning * into a;
  return a;
end;
$$;

create function public.responder_mi_acuerdo(
  p_id uuid, p_revision int, p_accion text,
  p_monto bigint default null, p_cuotas int default null,
  p_frecuencia text default null, p_primera date default null
) returns public.acuerdos
language plpgsql security definer set search_path = '' as $$
declare
  a public.acuerdos;
begin
  select * into a from public.acuerdos where id = p_id and creador = (select auth.uid()) for update;
  return privado.responder(a, 'creador', p_revision, p_accion, p_monto, p_cuotas, p_frecuencia, p_primera);
end;
$$;

create function public.cancelar_acuerdo(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.acuerdos
  set estado = 'cancelado', revision = revision + 1, actualizado_en = now()
  where id = p_id and creador = (select auth.uid()) and estado = 'abierto';
$$;

-- ---------- Para la otra persona (solo con el enlace) ----------

create function public.ver_acuerdo(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select privado.vista(a) from public.acuerdos a where a.token = p_token and a.vence_en > now();
$$;

create function public.responder_acuerdo(
  p_token uuid, p_revision int, p_accion text,
  p_monto bigint default null, p_cuotas int default null,
  p_frecuencia text default null, p_primera date default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a public.acuerdos;
begin
  select * into a from public.acuerdos where token = p_token for update;
  return privado.vista(
    privado.responder(a, 'otro', p_revision, p_accion, p_monto, p_cuotas, p_frecuencia, p_primera));
end;
$$;

revoke all on schema privado from public, anon, authenticated;
revoke all on all functions in schema privado from public, anon, authenticated;
revoke all on function public.crear_acuerdo(text, text, text, text, bigint, int, text, date) from public, anon;
revoke all on function public.responder_mi_acuerdo(uuid, int, text, bigint, int, text, date) from public, anon;
revoke all on function public.cancelar_acuerdo(uuid) from public, anon;
revoke all on function public.ver_acuerdo(uuid) from public;
revoke all on function public.responder_acuerdo(uuid, int, text, bigint, int, text, date) from public;
grant execute on function public.crear_acuerdo(text, text, text, text, bigint, int, text, date) to authenticated;
grant execute on function public.responder_mi_acuerdo(uuid, int, text, bigint, int, text, date) to authenticated;
grant execute on function public.cancelar_acuerdo(uuid) to authenticated;
grant execute on function public.ver_acuerdo(uuid) to anon, authenticated;
grant execute on function public.responder_acuerdo(uuid, int, text, bigint, int, text, date) to anon, authenticated;
