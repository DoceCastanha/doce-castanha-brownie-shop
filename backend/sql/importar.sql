-- Cole o conteúdo de data/produtos.json no lugar de [] e rode ANTES de iniciar a API.
insert into public.produtos (id,name,description,price,categories,image,gallery,status)
select (j->>'id')::uuid, j->>'name', j->>'description', (j->>'price')::numeric, array[j->>'category'], j->>'image',
  array(select jsonb_array_elements_text(coalesce(j->'gallery','[]'))),
  coalesce(j->>'status', case when j->>'available' = 'false' then 'esgotado' else 'disponivel' end)
from jsonb_array_elements($json$[]$json$::jsonb) j
on conflict (id) do nothing;
