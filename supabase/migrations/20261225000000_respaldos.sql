-- Copia de seguridad de cada persona. Una fila por cuenta.
create table public.respaldos (
  user_id uuid primary key references auth.users (id) on delete cascade,
  datos jsonb not null check (octet_length(datos::text) < 5000000),
  -- Sube en cada guardado. Evita que un celular pise lo que guardó otro.
  revision bigint not null default 1,
  actualizado_en timestamptz not null default now()
);

alter table public.respaldos enable row level security;
revoke all on public.respaldos from anon, authenticated;
grant select, insert, update on public.respaldos to authenticated;

create policy "ver mi copia" on public.respaldos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mi copia" on public.respaldos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cambiar mi copia" on public.respaldos
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Guarda solo si la revisión es la que este celular conoce (0 = primera vez).
-- Devuelve la revisión nueva, o null si otro celular guardó antes.
create function public.guardar_respaldo(p_datos jsonb, p_revision bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  nueva bigint;
begin
  if p_revision = 0 then
    insert into public.respaldos (user_id, datos)
    values ((select auth.uid()), p_datos)
    on conflict (user_id) do nothing
    returning revision into nueva;
  else
    update public.respaldos
    set datos = p_datos, revision = revision + 1, actualizado_en = now()
    where user_id = (select auth.uid()) and revision = p_revision
    returning revision into nueva;
  end if;
  return nueva;
end;
$$;

-- Borra la cuenta de quien la llama. La copia se borra con ella.
create function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Hay que haber iniciado sesión';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.guardar_respaldo(jsonb, bigint) from public, anon;
revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.guardar_respaldo(jsonb, bigint) to authenticated;
grant execute on function public.borrar_mi_cuenta() to authenticated;
