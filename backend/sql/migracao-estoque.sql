-- Rode uma vez no SQL Editor (também em instalações novas, depois do schema.sql).
alter table public.produtos add column if not exists stock integer check (stock >= 0); -- null = ainda não definido
alter table public.pedidos
  add column if not exists data_retirada date,
  add column if not exists status_pagamento text not null default 'aguardando'
    check (status_pagamento in ('pago_na_retirada', 'pago_antecipado', 'aguardando', 'nao_pagou'));

-- Cria o pedido e dá baixa no estoque na MESMA transação. A chave única impede baixa dupla.
create or replace function public.criar_pedido(p_chave uuid, p_dados jsonb, p_data_retirada date, p_itens jsonb)
returns jsonb language plpgsql as $$
declare it jsonb; prod record; ped public.pedidos;
begin
  select * into ped from public.pedidos where chave = p_chave;
  if found then return jsonb_build_object('ok', true, 'pedido', to_jsonb(ped)); end if;

  -- 1) trava e confere tudo (ordem fixa evita deadlock); nada é alterado se faltar estoque
  for it in select value from jsonb_array_elements(p_itens) order by value->>'id' loop
    select id, name, stock, status into prod from public.produtos where id = (it->>'id')::uuid for update;
    if not found or prod.status <> 'disponivel' then return jsonb_build_object('ok', false, 'motivo', 'produto', 'produto', it->>'name'); end if;
    if prod.stock is not null and prod.stock < (it->>'quantity')::int then
      return jsonb_build_object('ok', false, 'motivo', 'estoque', 'produto', prod.name, 'disponivel', prod.stock);
    end if;
  end loop;
  -- 2) dá baixa; chegou a zero vira Esgotado
  for it in select value from jsonb_array_elements(p_itens) loop
    update public.produtos
       set stock = stock - (it->>'quantity')::int,
           status = case when stock - (it->>'quantity')::int = 0 then 'esgotado' else status end
     where id = (it->>'id')::uuid and stock is not null;
  end loop;
  insert into public.pedidos (chave, dados, data_retirada) values (p_chave, p_dados, p_data_retirada) returning * into ped;
  return jsonb_build_object('ok', true, 'pedido', to_jsonb(ped));
end $$;

-- Ajuste manual (define ou soma). Zerou: Esgotado; voltou a ter: Disponível. Embalagem não muda de status.
create or replace function public.ajustar_estoque(p_id uuid, p_stock integer, p_delta integer)
returns jsonb language plpgsql as $$
declare prod public.produtos; novo integer;
begin
  select * into prod from public.produtos where id = p_id for update;
  if not found then return null; end if;
  novo := case when p_stock is not null then p_stock else greatest(0, coalesce(prod.stock, 0) + coalesce(p_delta, 0)) end;
  update public.produtos set stock = novo, status = case
      when 'embalagem' = any(categories) then status
      when novo = 0 and status = 'disponivel' then 'esgotado'
      when novo > 0 and status = 'esgotado' then 'disponivel'
      else status end
    where id = p_id returning * into prod;
  return to_jsonb(prod) - 'criado_em';
end $$;

-- Avisa o cliente (Realtime) quando status ou data de retirada mudam.
create or replace function public.pedido_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    new.historico = old.historico || jsonb_build_object('status', new.status, 'em', now());
  end if;
  if new.status is distinct from old.status or new.data_retirada is distinct from old.data_retirada then
    perform realtime.send(jsonb_build_object('status', new.status), 'status', 'pedido:' || new.chave::text, false);
  end if;
  return new;
end $$;

revoke execute on function public.criar_pedido(uuid, jsonb, date, jsonb), public.ajustar_estoque(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.criar_pedido(uuid, jsonb, date, jsonb), public.ajustar_estoque(uuid, integer, integer) to service_role;
notify pgrst, 'reload schema';
