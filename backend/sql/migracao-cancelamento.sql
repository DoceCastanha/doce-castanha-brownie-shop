-- Rode uma vez no SQL Editor. Cancelar um pedido devolve as unidades ao estoque, uma única vez.
-- Pedidos criados antes desta migração ficam com estoque_baixado = false: ao cancelá-los nada é devolvido
-- (não dá para saber se foram descontados). Se precisar, ajuste na aba Estoque.
alter table public.pedidos add column if not exists estoque_baixado boolean not null default false;

-- Igual à anterior, mas marca que o pedido está "segurando" unidades do estoque.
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
  insert into public.pedidos (chave, dados, data_retirada, estoque_baixado) values (p_chave, p_dados, p_data_retirada, true) returning * into ped;
  return jsonb_build_object('ok', true, 'pedido', to_jsonb(ped));
end $$;

create or replace function public.pedido_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'cancelado' and new.status <> 'cancelado' then
    raise exception 'Pedido cancelado não pode ser reaberto.' using errcode = 'P0001';
  end if;
  if new.status is distinct from old.status then
    new.historico = old.historico || jsonb_build_object('status', new.status, 'em', now());
  end if;
  -- Cancelou: devolve as unidades (só produtos com estoque controlado). Zerado e voltou a ter: Disponível.
  if new.status = 'cancelado' and old.status <> 'cancelado' and old.estoque_baixado then
    update public.produtos p
       set stock = p.stock + d.qtd,
           status = case when p.status = 'esgotado' and p.stock = 0 and not ('embalagem' = any(p.categories)) then 'disponivel' else p.status end
      from (select (i->>'productId')::uuid as id, sum((i->>'quantity')::int) as qtd
              from jsonb_array_elements(new.dados->'items') i group by 1) d
     where p.id = d.id and p.stock is not null;
    new.estoque_baixado := false;
  end if;
  if new.status is distinct from old.status or new.data_retirada is distinct from old.data_retirada then
    perform realtime.send(jsonb_build_object('status', new.status), 'status', 'pedido:' || new.chave::text, false);
  end if;
  return new;
end $$;

revoke execute on function public.criar_pedido(uuid, jsonb, date, jsonb) from public, anon, authenticated;
grant execute on function public.criar_pedido(uuid, jsonb, date, jsonb) to service_role;
notify pgrst, 'reload schema';
