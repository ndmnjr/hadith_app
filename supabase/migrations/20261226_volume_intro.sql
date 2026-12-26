-- The introduction of a volume. It belongs to the volume itself, not to a book, chapter or hadith.
-- Only adds; the existing tables are not altered. A volume with no rows here has no introduction.

-- One row per section of the introduction.
create table public.volume_intro_sections (
  id bigint generated always as identity primary key,
  volume_id bigint not null references public.volumes(id) on delete cascade,
  order_index integer not null check (order_index > 0),
  title text not null,
  text_html text not null,
  unique (volume_id, order_index)
);

comment on column public.volume_intro_sections.text_html is
  'Text with its colours and footnotes. <span data-p="X"></span> marks where printed page X starts (X is volume_intro_pages.label)';

-- One row per printed page. These pages are lettered, so they are not in printed_pages.
create table public.volume_intro_pages (
  volume_id bigint not null references public.volumes(id) on delete cascade,
  order_index integer not null check (order_index > 0),
  label text not null,
  image_path text not null unique,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  primary key (volume_id, order_index),
  unique (volume_id, label)
);

comment on column public.volume_intro_pages.label is 'Page letter as printed in the book';
comment on column public.volume_intro_pages.image_path is 'Path inside the book-pages storage bucket';

-- Everyone can read. There are no write policies, so only the service role and
-- the database owner can write.
do $$
declare
  t text;
begin
  foreach t in array array['volume_intro_sections', 'volume_intro_pages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
