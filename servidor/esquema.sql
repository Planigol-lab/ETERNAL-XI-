-- Tablas de Rachas online. Se puede ejecutar varias veces sin perder nada.
-- Solo entra el servidor con su clave: nadie más puede leer ni escribir.
create table if not exists public.cuentas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,        -- huella del código de recuperación
  apodo text not null,
  clave text not null unique,         -- apodo simplificado, para que no haya dos iguales
  estado jsonb not null,              -- rachas y cartas
  paso integer not null default 1,    -- sube en cada cambio
  tope smallint not null default 0,   -- más victorias seguidas, hasta 10
  veces integer not null default 0,   -- veces que ha llegado a ese tope
  equipo text,                        -- con qué equipo la primera vez
  fecha timestamptz,                  -- y cuándo
  creada timestamptz not null default now(),
  vista timestamptz not null default now()
);
create index if not exists cuentas_ranking on public.cuentas (tope desc, veces desc, fecha asc);

create table if not exists public.limites (
  huella text not null,
  dia date not null default current_date,
  veces integer not null default 1,
  primary key (huella, dia)
);

create or replace function public.sumar_limite(huella text) returns integer
language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare total integer;
begin
  delete from public.limites where dia < current_date;
  insert into public.limites (huella) values (sumar_limite.huella)
    on conflict (huella, dia) do update set veces = public.limites.veces + 1
    returning veces into total;
  return total;
end $$;

alter table public.cuentas enable row level security;
alter table public.limites enable row level security;
revoke all on public.cuentas, public.limites from public, anon, authenticated;
revoke all on function public.sumar_limite(text) from public, anon, authenticated;
grant all on public.cuentas, public.limites to service_role;
grant execute on function public.sumar_limite(text) to service_role;
