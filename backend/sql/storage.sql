-- Rode uma vez no SQL Editor: bucket público (só leitura) para as fotos dos produtos.
-- Gravar exige a chave secreta, que só o backend tem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos', 'produtos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
