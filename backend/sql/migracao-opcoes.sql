-- Rode uma vez no SQL Editor (bases já criadas com o schema antigo).
alter table public.produtos
  add column if not exists categories text[] not null default '{}',
  add column if not exists options jsonb not null default '[]';
update public.produtos set categories = array[category] where categories = '{}' and category is not null;
alter table public.produtos drop column if exists category;
notify pgrst, 'reload schema';
