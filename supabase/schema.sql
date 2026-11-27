-- CVLens: Geçmiş analiz kayıtları tablosu
-- Auth / kullanıcı sistemi kapsam dışıdır; yalnızca tek bir `analyses` tablosu kullanılır.

create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  job_title text,
  total_score smallint not null check (total_score between 0 and 100),
  result jsonb not null check (jsonb_typeof(result) = 'object')
);

create index if not exists analyses_created_at_idx
  on public.analyses (created_at desc);

grant select, insert on table public.analyses to anon, authenticated;

alter table public.analyses enable row level security;

create policy "analyses_public_select"
  on public.analyses
  for select
  to anon, authenticated
  using (true);

create policy "analyses_validated_insert"
  on public.analyses
  for insert
  to anon, authenticated
  with check (
    total_score between 0 and 100
    and jsonb_typeof(result) = 'object'
    and octet_length(result::text) <= 200000
    and (job_title is null or char_length(job_title) <= 160)
  );
