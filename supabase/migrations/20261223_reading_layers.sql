-- Reading layers: words, audio, word meanings and fawaid.
-- Only adds tables; public.hadith and the other existing tables are not altered.

-- Every readable word of a book name, chapter name or hadith text, in order.
-- Other layers point at words.id, which stays the same when a text is corrected.
create table public.words (
  id bigint generated always as identity primary key,
  book_id bigint references public.books(id) on delete cascade,
  chapter_id bigint references public.chapters(id) on delete cascade,
  hadith_id bigint references public.hadith(id) on delete cascade,
  type text not null generated always as (
    case
      when book_id is not null then 'book'
      when chapter_id is not null then 'chapter'
      else 'hadith'
    end
  ) stored,
  source_id bigint not null generated always as (coalesce(book_id, chapter_id, hadith_id)) stored,
  position integer not null check (position > 0),
  page integer,
  text text not null check (text <> ''),
  constraint words_one_source check (num_nonnulls(book_id, chapter_id, hadith_id) = 1),
  -- Deferrable so that words can be renumbered inside one transaction.
  constraint words_source_position_key unique (type, source_id, position) deferrable
);

create index words_book_idx on public.words (book_id) where book_id is not null;
create index words_chapter_idx on public.words (chapter_id) where chapter_id is not null;
create index words_hadith_idx on public.words (hadith_id) where hadith_id is not null;
create index words_page_idx on public.words (page);

comment on column public.words.page is 'Printed page the word is on, from start_page and the data-p markers in text_html';

-- Who reads. Adding a reciter is one row here plus their recordings and timings.
create table public.reciters (
  id bigint generated always as identity primary key,
  name text not null unique check (name <> ''),
  order_index integer not null default 0,
  created_at timestamp with time zone not null default now()
);

comment on column public.reciters.order_index is 'Order in the list of reciters shown to the reader';

-- One audio file by one reciter. A recording can cover several pages and a page several recordings:
-- the two only meet through word_timings and words.page.
create table public.recordings (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.books(id) on delete cascade,
  -- A reciter who has recordings cannot be deleted.
  reciter_id bigint not null references public.reciters(id) on delete restrict,
  url text not null,
  duration numeric(9, 3) check (duration > 0),
  order_index integer not null,
  created_at timestamp with time zone not null default now(),
  -- Deferrable so that recordings can be reordered inside one transaction.
  constraint recordings_book_reciter_order_key unique (book_id, reciter_id, order_index) deferrable
);

create index recordings_reciter_idx on public.recordings (reciter_id);

comment on column public.recordings.duration is 'Seconds';
comment on column public.recordings.order_index is 'Playing order within the book, for each reciter';

-- When each word is read, in seconds from the start of the recording.
-- Words that are not read aloud have no row.
create table public.word_timings (
  recording_id bigint not null references public.recordings(id) on delete cascade,
  word_id bigint not null references public.words(id) on delete cascade,
  start_s numeric(9, 3) not null check (start_s >= 0),
  end_s numeric(9, 3) not null,
  primary key (recording_id, word_id),
  constraint word_timings_order check (end_s > start_s)
);

create index word_timings_word_idx on public.word_timings (word_id);

-- Meaning of a word or phrase, from its first word to its last.
create table public.word_meanings (
  id bigint generated always as identity primary key,
  from_word_id bigint not null references public.words(id) on delete cascade,
  to_word_id bigint not null references public.words(id) on delete cascade,
  text text not null check (text <> ''),
  created_at timestamp with time zone not null default now(),
  unique (from_word_id, to_word_id)
);

create index word_meanings_to_word_idx on public.word_meanings (to_word_id);

-- Both ends must be in the same text, in reading order.
create function public.word_meanings_check_range()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.words f
    join public.words t on t.type = f.type and t.source_id = f.source_id and t.position >= f.position
    where f.id = new.from_word_id and t.id = new.to_word_id
  ) then
    raise exception 'word_meanings: words % and % are not an ordered range of one text',
      new.from_word_id, new.to_word_id;
  end if;
  return new;
end;
$$;

create trigger word_meanings_check_range
before insert or update of from_word_id, to_word_id on public.word_meanings
for each row execute function public.word_meanings_check_range();

-- Lessons shown under a hadith text. quote is the phrase explained, if there is one.
create table public.hadith_fawaid (
  id bigint generated always as identity primary key,
  hadith_id bigint not null references public.hadith(id) on delete cascade,
  quote text,
  text text not null check (text <> ''),
  order_index integer not null,
  created_at timestamp with time zone not null default now()
);

create index hadith_fawaid_hadith_order_idx on public.hadith_fawaid (hadith_id, order_index);

-- Everyone can read. There are no write policies, so only the service role and
-- the database owner can write.
do $$
declare
  t text;
begin
  foreach t in array array['words', 'reciters', 'recordings', 'word_timings', 'word_meanings', 'hadith_fawaid'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
