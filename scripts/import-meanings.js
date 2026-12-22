// Links a glossary file to the words of one volume and fills public.word_meanings.
// Run import-words.js first.
//   node scripts/import-meanings.js --volume 1 --file glossary.json --review review.json
//   add --apply to save
// Only clear matches are saved. The others go to the review file; put the decision in the
// glossary file (see lib/glossary.js) and run again. Meanings already stored are not changed.
const fs = require("fs");
const { parseArgs } = require("node:util");
const { inTransaction } = require("./lib/db");
const { matchGlossary } = require("./lib/glossary");

async function readTexts(client, volumeId) {
  const { rows } = await client.query(`
    select h.hadith_number_int as number, h.id as hadith_id, w.id, w.text, w.page
    from public.words w
    join public.hadith h on h.id = w.hadith_id
    join public.chapters c on c.id = h.chapter_id
    join public.books b on b.id = c.book_id
    where b.volume_id = $1
    order by h.hadith_number_int, h.order_index, h.id, w.position`, [volumeId]);
  const texts = new Map();
  let last = null;
  for (const row of rows) {
    if (!texts.has(row.number)) texts.set(row.number, []);
    if (row.hadith_id !== last) texts.get(row.number).push([]);
    last = row.hadith_id;
    texts.get(row.number).at(-1).push(row);
  }
  return texts;
}

async function main() {
  const { values } = parseArgs({
    options: {
      volume: { type: "string" },
      file: { type: "string" },
      review: { type: "string" },
      apply: { type: "boolean" }
    }
  });
  if (!values.volume || !values.file) throw new Error("--volume and --file are required");
  const entries = JSON.parse(fs.readFileSync(values.file, "utf8"));

  await inTransaction(values.apply, async (client) => {
    const texts = await readTexts(client, Number(values.volume));
    if (!texts.size) throw new Error(`volume ${values.volume} has no words, run import-words.js first`);
    const { linked, review } = matchGlossary(entries, texts);

    const { rowCount } = await client.query(`
      insert into public.word_meanings (from_word_id, to_word_id, text)
      select m.from_word_id, m.to_word_id, m.text
      from rows from (jsonb_to_recordset($1::jsonb) as (from_word_id bigint, to_word_id bigint, text text))
        with ordinality as m(from_word_id, to_word_id, text, n)
      order by m.n
      on conflict (from_word_id, to_word_id) do nothing`,
    [JSON.stringify(linked.map(({ entry, words }) => ({
      from_word_id: words[0].id,
      to_word_id: words.at(-1).id,
      text: entry.meaning
    })))]);

    console.log(`entries: ${entries.length}, clear: ${linked.length}, for review: ${review.length}`);
    console.log(`meanings added: ${rowCount}, already stored: ${linked.length - rowCount}`);
    if (values.review) {
      fs.writeFileSync(values.review, JSON.stringify(review.map(({ entry, reason, words, choices }) => ({
        ...entry,
        reason,
        choices,
        suggestion: words && words.map((word) => word.text).join(" "),
        page: words && words[0].page,
        hadith_id: words && Number(words[0].hadith_id),
        from_word_id: words && Number(words[0].id)
      })), null, 2));
    }
  });
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
