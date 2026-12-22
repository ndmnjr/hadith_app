// Fills public.words from the book names, chapter names and hadith texts of one volume.
//   node scripts/import-words.js --volume 1            trial run
//   node scripts/import-words.js --volume 1 --apply    save
// Safe to run again after texts are corrected: unchanged words keep their ids, and so
// their meanings and timings.
const { parseArgs } = require("node:util");
const { inTransaction } = require("./lib/db");
const { splitWords } = require("./lib/words");
const { alignWords } = require("./lib/align");

const COLUMN = { book: "book_id", chapter: "chapter_id", hadith: "hadith_id" };

async function readSources(client, volumeId) {
  const { rows: hadiths } = await client.query(`
    select h.id, h.chapter_id, c.book_id, h.text_html, coalesce(h.start_page, h.page_number) as page
    from public.hadith h
    join public.chapters c on c.id = h.chapter_id
    join public.books b on b.id = c.book_id
    where b.volume_id = $1
    order by h.id`, [volumeId]);
  const { rows: names } = await client.query(`
    select 'book' as type, b.id, b.name, b.name_tashkeel from public.books b where b.volume_id = $1
    union all
    select 'chapter', c.id, c.name, c.name_tashkeel
    from public.chapters c join public.books b on b.id = c.book_id where b.volume_id = $1
    order by 1, 2`, [volumeId]);

  // A name is printed on the page where its first text starts.
  const firstPage = { book: new Map(), chapter: new Map() };
  for (const hadith of hadiths) {
    if (hadith.page === null) continue;
    for (const [type, id] of [["book", hadith.book_id], ["chapter", hadith.chapter_id]]) {
      firstPage[type].set(id, Math.min(hadith.page, firstPage[type].get(id) ?? Infinity));
    }
  }
  const plainNames = names.filter((row) => !row.name_tashkeel);
  if (plainNames.length) console.log(`names without tashkeel, plain name used: ${plainNames.length}`);

  return [
    ...names.map((row) => ({
      type: row.type,
      id: row.id,
      words: splitWords(row.name_tashkeel || row.name, firstPage[row.type].get(row.id) ?? null)
    })),
    ...hadiths.map((row) => ({ type: "hadith", id: row.id, words: splitWords(row.text_html, row.page) }))
  ];
}

async function readStoredWords(client, sources) {
  const stored = new Map();
  for (const type of Object.keys(COLUMN)) {
    const ids = sources.filter((source) => source.type === type).map((source) => source.id);
    const { rows } = await client.query(
      `select id, type, source_id, position, page, text from public.words
       where ${COLUMN[type]} = any($1::bigint[]) order by source_id, position`, [ids]);
    for (const row of rows) {
      const key = `${row.type}:${row.source_id}`;
      if (!stored.has(key)) stored.set(key, []);
      stored.get(key).push(row);
    }
  }
  return stored;
}

function planChanges(sources, stored) {
  const added = [];
  const changed = [];
  const removed = [];
  for (const source of sources) {
    const result = alignWords(stored.get(`${source.type}:${source.id}`) || [], source.words);
    removed.push(...result.removed);
    source.words.forEach((word, index) => {
      const position = index + 1;
      const old = result.kept[index];
      if (!old) added.push({ [COLUMN[source.type]]: source.id, position, page: word.page, text: word.text });
      else if (old.position !== position || old.page !== word.page || old.text !== word.text) {
        changed.push({ id: old.id, position, page: word.page, text: word.text });
      }
    });
  }
  return { added, changed, removed };
}

async function main() {
  const { values } = parseArgs({ options: { volume: { type: "string" }, apply: { type: "boolean" } } });
  if (!values.volume) throw new Error("--volume is required");

  await inTransaction(values.apply, async (client) => {
    const sources = await readSources(client, Number(values.volume));
    if (!sources.length) throw new Error(`volume ${values.volume} has no books`);
    const { added, changed, removed } = planChanges(sources, await readStoredWords(client, sources));
    const removedIds = removed.map((word) => word.id);

    const { rows: [lost] } = await client.query(`
      select
        (select count(*)::int from public.word_meanings
          where from_word_id = any($1::bigint[]) or to_word_id = any($1::bigint[])) as meanings,
        (select count(*)::int from public.word_timings where word_id = any($1::bigint[])) as timings`, [removedIds]);

    // Positions may repeat until every statement below has run.
    await client.query("set constraints public.words_source_position_key deferred");
    await client.query("delete from public.words where id = any($1::bigint[])", [removedIds]);
    await client.query(`
      update public.words w set position = c.position, page = c.page, text = c.text
      from jsonb_to_recordset($1::jsonb) as c(id bigint, position int, page int, text text)
      where w.id = c.id`, [JSON.stringify(changed)]);
    await client.query(`
      insert into public.words (book_id, chapter_id, hadith_id, position, page, text)
      select a.book_id, a.chapter_id, a.hadith_id, a.position, a.page, a.text
      from rows from (jsonb_to_recordset($1::jsonb)
        as (book_id bigint, chapter_id bigint, hadith_id bigint, position int, page int, text text))
        with ordinality as a(book_id, chapter_id, hadith_id, position, page, text, n)
      order by a.n`, [JSON.stringify(added)]);
    await client.query("set constraints public.words_source_position_key immediate");

    console.log(`texts and names: ${sources.length}`);
    console.log(`words added: ${added.length}, changed: ${changed.length}, removed: ${removed.length}`);
    if (lost.meanings || lost.timings) {
      console.log(`WARNING: removed words also remove ${lost.meanings} meanings and ${lost.timings} timings`);
    }
  });
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
