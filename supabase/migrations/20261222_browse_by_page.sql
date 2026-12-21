-- Browse page: load the table of contents once, then only the texts of the pages being read.
-- Uses hadith.start_page / hadith.end_page (a hadith can run over several printed pages).

-- Table of contents of a volume: every chapter with the first and last page of its texts.
-- Chapters with no page numbers return nulls.
create or replace function public.app_browse_index(p_volume_id bigint)
returns table (
  book_id bigint,
  chapter_id bigint,
  first_page integer,
  last_page integer,
  hadith_count integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.id,
    c.id,
    min(h.start_page)::integer,
    max(coalesce(h.end_page, h.start_page))::integer,
    count(h.id)::integer
  from public.chapters c
  join public.books b on b.id = c.book_id
  left join public.hadith h on h.chapter_id = c.id
  where b.volume_id = p_volume_id
  group by b.id, c.id, b.order_index, c.order_index
  order by b.order_index, c.order_index, c.id;
$$;

-- Texts that appear on any page between p_from_page and p_to_page of a volume,
-- including a hadith that starts on an earlier page and continues onto them.
-- Same columns as app_browse_content plus end_page; page_number is the page the text starts on.
create or replace function public.app_browse_pages(
  p_volume_id bigint,
  p_from_page integer,
  p_to_page integer
)
returns table (
  hadith_id bigint,
  hadith_number text,
  hadith_text text,
  text_html text,
  hadith_type text,
  page_number integer,
  takhreej text,
  takhreej_full text,
  chapter_id bigint,
  chapter_name text,
  book_id bigint,
  book_name text,
  volume_id bigint,
  volume_name text,
  volume_order integer,
  book_order integer,
  chapter_order integer,
  hadith_order integer,
  narrators text,
  end_page integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    h.id,
    h.hadith_number,
    h.text,
    h.text_html,
    h.type,
    coalesce(h.start_page, h.page_number),
    h.takhreej,
    h.takhreej_full,
    c.id,
    c.name,
    b.id,
    b.name,
    v.id,
    v.name,
    v.order_index,
    b.order_index,
    c.order_index,
    h.order_index,
    coalesce(string_agg(distinct r.name, '، ' order by r.name), '') as narrators,
    coalesce(h.end_page, h.start_page)
  from public.hadith h
  join public.chapters c on c.id = h.chapter_id
  join public.books b on b.id = c.book_id
  join public.volumes v on v.id = b.volume_id
  left join public.hadith_rawi hr on hr.hadith_id = h.id
  left join public.rawis r on r.id = hr.rawi_id
  where v.id = p_volume_id
    and h.start_page <= p_to_page
    and coalesce(h.end_page, h.start_page) >= p_from_page
  group by h.id, c.id, b.id, v.id
  order by v.order_index, b.order_index, c.order_index, h.order_index, h.id
  limit 2000;
$$;

-- Speeds up the page-range lookup.
create index if not exists hadith_start_page_idx on public.hadith (start_page);

grant execute on function public.app_browse_index(bigint) to anon, authenticated;
grant execute on function public.app_browse_pages(bigint, integer, integer) to anon, authenticated;
