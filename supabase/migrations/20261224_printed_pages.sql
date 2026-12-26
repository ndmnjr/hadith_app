-- Printed book pages: image bucket, one row per page, and where each word is on it.
-- Only adds; the existing tables are not altered. Run once, before the page data is loaded.

-- Public bucket: anyone can open an image by its link. There are no storage
-- policies, so visitors cannot list, upload, replace or delete files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-pages', 'book-pages', true, 5242880, array['image/webp']);

-- One row per page of the printed book. Page numbers start again in each volume.
create table public.printed_pages (
  volume_id bigint not null references public.volumes(id) on delete cascade,
  page integer not null check (page > 0),
  image_path text not null unique,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  primary key (volume_id, page)
);

comment on column public.printed_pages.image_path is 'Path inside the book-pages storage bucket';
comment on column public.printed_pages.width is 'Image size in pixels';

-- Where each word is on the page image, in percent of the full image from its top left corner.
-- Words that are not in the printed book have no row.
create table public.word_boxes (
  word_id bigint primary key references public.words(id) on delete cascade,
  volume_id bigint not null,
  page integer not null,
  x numeric(5, 2) not null check (x >= 0),
  y numeric(5, 2) not null check (y >= 0),
  w numeric(5, 2) not null check (w > 0),
  h numeric(5, 2) not null check (h > 0),
  foreign key (volume_id, page) references public.printed_pages (volume_id, page) on delete cascade,
  constraint word_boxes_inside_page check (x + w <= 100 and y + h <= 100)
);

create index word_boxes_page_idx on public.word_boxes (volume_id, page);

-- Everyone can read. There are no write policies, so only the service role and
-- the database owner can write.
do $$
declare
  t text;
begin
  foreach t in array array['printed_pages', 'word_boxes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
