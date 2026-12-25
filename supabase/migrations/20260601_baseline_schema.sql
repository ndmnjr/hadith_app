-- The live schema as it was before the first migration in this folder, read from the
-- live database on 2026-12-22. It lets a new or local database be built from scratch.
-- On the live database it changes nothing: tables, indexes, triggers and policies are
-- skipped when they exist, and the functions are replaced by the same definitions.

create extension if not exists pg_trgm with schema public;

CREATE OR REPLACE FUNCTION public.normalize_ar(input_text text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
BEGIN
    RETURN translate(
        REPLACE(REPLACE(REPLACE(REPLACE(input_text, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ى', 'ي'),
        'ًٌٍَُِّْ', -- All common Tashkeel
        ''
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_seq_order_index()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  col text := tg_argv[0];
  j jsonb := to_jsonb(new);
  o jsonb;
begin
  if tg_op = 'INSERT' then
    if j->'seq' = 'null'::jsonb or j->'seq' is null then j := jsonb_set(j, '{seq}', j->col); end if;
    if j->col  = 'null'::jsonb or j->col  is null then j := jsonb_set(j, array[col], j->'seq'); end if;
  else
    o := to_jsonb(old);
    if j->'seq' is distinct from o->'seq' then
      j := jsonb_set(j, array[col], j->'seq');
    elsif j->col is distinct from o->col then
      j := jsonb_set(j, '{seq}', j->col);
    end if;
  end if;
  new := jsonb_populate_record(new, j);
  return new;
end $function$;

create table if not exists public.volumes (
  id bigserial primary key,
  name text not null,
  description text,
  order_index integer not null,
  created_at timestamp with time zone default now(),
  seq integer
);

create table if not exists public.books (
  id bigserial primary key,
  volume_id bigint references public.volumes(id) on delete cascade,
  name text not null,
  order_index integer not null,
  created_at timestamp with time zone default now(),
  seq integer,
  name_tashkeel text
);

create table if not exists public.chapters (
  id bigserial primary key,
  book_id bigint references public.books(id) on delete cascade,
  name text not null,
  order_index integer not null,
  created_at timestamp with time zone default now(),
  seq integer,
  name_tashkeel text
);

create table if not exists public.hadith (
  id bigserial primary key,
  chapter_id bigint references public.chapters(id) on delete cascade,
  hadith_number text not null,
  text text not null,
  page_number integer,
  type text default 'main',
  created_at timestamp with time zone default now(),
  text_html text,
  takhreej text,
  takhreej_full text,
  order_index integer not null,
  taraf text,
  full_html_text text,
  start_page integer,
  end_page integer,
  hadith_number_int integer not null,
  seq integer,
  constraint hadith_order_index_key unique (order_index) deferrable,
  constraint hadith_seq_key unique (seq) deferrable,
  constraint hadith_pages_check check (start_page is null or end_page is null or end_page >= start_page)
);

create table if not exists public.rawis (
  id bigserial primary key,
  name text not null unique,
  created_at timestamp with time zone default now()
);

create table if not exists public.hadith_rawi (
  hadith_id bigint not null references public.hadith(id) on delete cascade,
  rawi_id bigint not null references public.rawis(id) on delete cascade,
  primary key (hadith_id, rawi_id)
);

create table if not exists public.rawi_bios (
  rawi_id bigint primary key references public.rawis(id),
  is_companion boolean,
  bio text,
  musnad_text text,
  musnad_count integer,
  musnad_count_source text,
  death_text text,
  source text,
  source_urls text[],
  source_page integer,
  note text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Older audio table, empty. public.recordings (20261223) is the one the reader will use.
create table if not exists public.audio (
  id uuid primary key default gen_random_uuid(),
  hadith_id bigint references public.hadith(id) on delete cascade,
  audio_url text not null,
  duration_seconds integer,
  reciter_name text,
  created_at timestamp with time zone default now()
);

create index if not exists books_seq_idx on public.books (volume_id, seq);
create index if not exists idx_books_order on public.books (order_index);
create index if not exists chapters_seq_idx on public.chapters (book_id, seq);
create index if not exists idx_chapters_order on public.chapters (order_index);
create index if not exists hadith_chapter_id_idx on public.hadith (chapter_id, order_index);
create index if not exists hadith_chapter_seq_idx on public.hadith (chapter_id, seq);
create index if not exists hadith_number_int_idx on public.hadith (hadith_number_int);
create index if not exists hadith_pages_idx on public.hadith (start_page, end_page);
create index if not exists idx_hadith_text_arabic on public.hadith using gin (to_tsvector('arabic'::regconfig, text));
create index if not exists idx_hadith_text_trgm on public.hadith using gin (text gin_trgm_ops);
create index if not exists idx_rawi_name_trgm on public.rawis using gin (name gin_trgm_ops);
create index if not exists idx_books_volume on public.books (volume_id);
create index if not exists idx_chapters_book on public.chapters (book_id);
create index if not exists idx_hadith_chapter on public.hadith (chapter_id);
create index if not exists idx_hadith_rawi_hadith on public.hadith_rawi (hadith_id);
create index if not exists idx_hadith_rawi_rawi on public.hadith_rawi (rawi_id);
create index if not exists volumes_seq_idx on public.volumes (seq);
create index if not exists idx_audio_hadith on public.audio (hadith_id);

do $$
declare
  t text;
begin
  foreach t in array array['volumes', 'books', 'chapters', 'hadith'] loop
    if not exists (
      select 1 from pg_trigger
      where tgname = 'sync_seq_order_index' and tgrelid = format('public.%I', t)::regclass
    ) then
      execute format('create trigger sync_seq_order_index before insert or update on public.%I
        for each row execute function public.sync_seq_order_index(''order_index'')', t);
    end if;
  end loop;

  foreach t in array array['volumes', 'books', 'chapters', 'hadith', 'rawis', 'hadith_rawi', 'audio'] loop
    execute format('alter table public.%I enable row level security', t);
    if not exists (select 1 from pg_policy where polrelid = format('public.%I', t)::regclass) then
      execute format('create policy %I on public.%I for select using (true)', 'Public read access for ' || t, t);
    end if;
  end loop;
end $$;

CREATE OR REPLACE FUNCTION public.add_volume(p_name text, p_description text, p_target_index integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
    -- Shift volumes down to make a gap
    UPDATE public.volumes
    SET order_index = order_index + 1
    WHERE order_index >= p_target_index;

    -- Insert the new volume
    INSERT INTO public.volumes (name, description, order_index)
    VALUES (p_name, p_description, p_target_index);
END;
$function$;

CREATE OR REPLACE FUNCTION public.add_book(p_volume_id bigint, p_name text, p_target_index integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
    UPDATE public.books
    SET order_index = order_index + 1
    WHERE volume_id = p_volume_id 
      AND order_index >= p_target_index;

    INSERT INTO public.books (volume_id, name, order_index)
    VALUES (p_volume_id, p_name, p_target_index);
END;
$function$;

CREATE OR REPLACE FUNCTION public.add_chapter(p_book_id bigint, p_name text, p_target_index integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
    UPDATE public.chapters
    SET order_index = order_index + 1
    WHERE book_id = p_book_id 
      AND order_index >= p_target_index;

    INSERT INTO public.chapters (book_id, name, order_index)
    VALUES (p_book_id, p_name, p_target_index);
END;
$function$;

CREATE OR REPLACE FUNCTION public.add_hadith_with_rawis(p_chapter_id bigint, p_hadith_number text, p_text text, p_type text, p_target_page integer, p_rawi_ids bigint[])
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_new_hadith_id bigint;
    v_rawi_id bigint;
BEGIN
    -- 1. Shift existing hadiths to make space
    UPDATE public.hadith
    SET page_number = page_number + 1
    WHERE chapter_id = p_chapter_id 
      AND page_number >= p_target_page;

    -- 2. Insert the new hadith and capture its new ID
    INSERT INTO public.hadith (chapter_id, hadith_number, text, type, page_number)
    VALUES (p_chapter_id, p_hadith_number, p_text, p_type, p_target_page)
    RETURNING id INTO v_new_hadith_id;

    -- 3. Loop through the rawi array and link them in the junction table
    IF p_rawi_ids IS NOT NULL THEN
        FOREACH v_rawi_id IN ARRAY p_rawi_ids
        LOOP
            INSERT INTO public.hadith_rawi (hadith_id, rawi_id)
            VALUES (v_new_hadith_id, v_rawi_id);
        END LOOP;
    END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fix_arabic_search(term text)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
BEGIN
    -- Replace any Alif variation with a regex group that matches ALL variations
    RETURN REPLACE(REPLACE(REPLACE(REPLACE(term, 'ا', '[أإآا]'), 'أ', '[أإآا]'), 'إ', '[أإآا]'), 'آ', '[أإآا]');
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_narrator_musnad(p_narration_count integer DEFAULT 1, p_volume_id integer DEFAULT NULL::integer, p_book_id integer DEFAULT NULL::integer, p_chapter_id integer DEFAULT NULL::integer)
 RETURNS TABLE(rawi_id integer, rawi_name text, hadith_id integer, hadith_number integer, hadith_text text, hadith_type text, chapter_name text, book_name text, volume_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
    RETURN QUERY
    WITH FilteredRawis AS (
        SELECT 
            hr.rawi_id
        FROM public.hadith_rawi hr
        JOIN public.hadith h ON hr.hadith_id = h.id
        JOIN public.chapters c ON h.chapter_id = c.id
        JOIN public.books b ON c.book_id = b.id
        JOIN public.volumes v ON b.volume_id = v.id
        WHERE 
            (p_volume_id IS NULL OR v.id = p_volume_id) AND
            (p_book_id IS NULL OR b.id = p_book_id) AND
            (p_chapter_id IS NULL OR c.id = p_chapter_id)
        GROUP BY hr.rawi_id
        HAVING COUNT(hr.hadith_id) = p_narration_count
    )
    SELECT 
        r.id AS rawi_id,
        r.name AS rawi_name,
        h.id AS hadith_id,
        h.hadith_number,
        h.text AS hadith_text,
        h.type AS hadith_type,
        c.name AS chapter_name,
        b.name AS book_name,
        v.name AS volume_name
    FROM public.rawis r
    JOIN FilteredRawis fr ON r.id = fr.rawi_id
    JOIN public.hadith_rawi hr ON r.id = hr.rawi_id
    JOIN public.hadith h ON hr.hadith_id = h.id
    JOIN public.chapters c ON h.chapter_id = c.id
    JOIN public.books b ON c.book_id = b.id
    JOIN public.volumes v ON b.volume_id = v.id
    WHERE 
        (p_volume_id IS NULL OR v.id = p_volume_id) AND
        (p_book_id IS NULL OR b.id = p_book_id) AND
        (p_chapter_id IS NULL OR c.id = p_chapter_id)
    ORDER BY r.name, h.hadith_number;
END;
$function$;

-- The live database has these already; a new local one may not grant them by default.
grant select on public.volumes, public.books, public.chapters, public.hadith, public.rawis,
  public.hadith_rawi, public.audio to anon, authenticated;
grant all on public.volumes, public.books, public.chapters, public.hadith, public.rawis,
  public.hadith_rawi, public.audio, public.rawi_bios to service_role;
