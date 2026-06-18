-- ERP CONTABLE NB - Supabase schema inicial

create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  razon_social text not null,
  nit text unique,
  dv text,
  representante_legal text,
  ciudad text,
  departamento text,
  telefono text,
  correo text,
  regimen_tributario text,
  clasificacion text[] default '{}',
  estado text default 'Activo',
  created_at timestamp with time zone default now()
);

create table if not exists cuentas_cobro (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id) on delete set null,
  numero text unique not null,
  concepto text,
  periodo text,
  fecha_emision date,
  fecha_vencimiento date,
  valor_bruto numeric default 0,
  retefuente numeric default 0,
  reteica numeric default 0,
  valor_neto numeric default 0,
  estado text default 'Generada',
  pdf_url text,
  created_at timestamp with time zone default now()
);

create table if not exists ingresos_personales (
  id uuid primary key default gen_random_uuid(),
  cuenta_cobro_id uuid references cuentas_cobro(id) on delete set null,
  cliente_id uuid references clientes(id) on delete set null,
  fecha date,
  concepto text,
  valor_bruto numeric default 0,
  retenciones numeric default 0,
  valor_neto numeric default 0,
  estado text default 'Ingreso Pendiente',
  created_at timestamp with time zone default now()
);

create table if not exists tareas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id) on delete set null,
  titulo text not null,
  descripcion text,
  fecha_limite date,
  prioridad text default 'Media',
  estado text default 'Pendiente',
  created_at timestamp with time zone default now()
);

create table if not exists reuniones (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id) on delete set null,
  titulo text not null,
  fecha date,
  hora text,
  modalidad text,
  estado text default 'Programada',
  observaciones text,
  created_at timestamp with time zone default now()
);

create table if not exists historial_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id) on delete cascade,
  tipo_actividad text,
  descripcion text,
  modulo_origen text,
  estado text,
  created_at timestamp with time zone default now()
);

-- Origen maestro de obligaciones tributarias.
-- Los módulos de clientes, calendario, alertas, dashboard y reportes deben consultar esta tabla.
drop table if exists cliente_obligaciones cascade;
drop table if exists obligaciones_cliente cascade;
drop table if exists obligaciones_expediente cascade;

create table if not exists obligaciones_tributarias (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id) on delete cascade,
  tipo_obligacion text not null,
  periodo text not null,
  fecha_vencimiento date not null,
  fecha_presentacion date,
  estado text not null default 'Pendiente',
  responsable text not null,
  observaciones text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table obligaciones_tributarias
  add column if not exists cliente_id uuid references clientes(id) on delete cascade,
  add column if not exists tipo_obligacion text,
  add column if not exists periodo text,
  add column if not exists fecha_vencimiento date,
  add column if not exists fecha_presentacion date,
  add column if not exists estado text default 'Pendiente',
  add column if not exists responsable text,
  add column if not exists observaciones text,
  add column if not exists created_at timestamp with time zone default now(),
  add column if not exists updated_at timestamp with time zone default now();

create index if not exists obligaciones_tributarias_cliente_vencimiento_idx
  on obligaciones_tributarias (cliente_id, fecha_vencimiento);

create or replace function set_obligaciones_tributarias_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists obligaciones_tributarias_updated_at on obligaciones_tributarias;
create trigger obligaciones_tributarias_updated_at
before update on obligaciones_tributarias
for each row
execute function set_obligaciones_tributarias_updated_at();

alter table obligaciones_tributarias replica identity full;

do $$
begin
  alter publication supabase_realtime add table obligaciones_tributarias;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;
