-- Rode uma vez no SQL Editor do Supabase.
create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  name text not null, description text not null, price numeric(10,2) not null check (price > 0),
  categories text[] not null default '{}', image text not null, gallery text[] not null default '{}',
  options jsonb not null default '[]',
  status text not null default 'rascunho' check (status in ('disponivel','esgotado','rascunho')),
  criado_em timestamptz not null default now()
);
create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,       -- só referência humana
  chave uuid not null unique,                       -- segredo do cliente e proteção contra duplicidade
  dados jsonb not null,                             -- cliente, itens e valores no momento da compra
  status text not null default 'recebido' check (status in ('recebido','em_preparo','pronto','concluido','cancelado')),
  historico jsonb not null default jsonb_build_array(jsonb_build_object('status','recebido','em',now())),
  criado_em timestamptz not null default now()
);
-- Sem políticas: só o backend (chave secreta) acessa.
alter table public.produtos enable row level security;
alter table public.pedidos enable row level security;
revoke all on public.produtos, public.pedidos from anon, authenticated;
grant all on public.produtos, public.pedidos to service_role;

create function public.pedido_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    new.historico = old.historico || jsonb_build_object('status', new.status, 'em', now());
    perform realtime.send(jsonb_build_object('status', new.status), 'status', 'pedido:' || new.chave::text, false);
  end if;
  return new;
end $$;
create trigger pedido_status before update on public.pedidos for each row execute function public.pedido_status();
