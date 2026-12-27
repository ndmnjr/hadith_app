// Splitting of the texts into words, shared by the import scripts.
// The nth word returned here is the row with position n in public.words.

const BREAKING_TAG = /^<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td)\b/i;
const PAGE_MARK = /\bdata-p="(\d+)"/;
// Whatever separates words: spaces and punctuation. Zero-width characters are not separators.
const WORD = /[^\s()[\]{}﴿﴾«»"'.،,؛;:؟?!=*•\-–—…]+/g;
// An Arabic letter, or a one-character phrase such as ﷺ and ﵁.
const READABLE = /[\u0621-\u064a\u0671-\u06d3\ufd40-\ufd4f\ufdf0-\ufdfd\ufdff]/;

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

// Returns [{ text, page }]. A word broken by a tag, as in "وَ<b>فِي</b>", stays one word.
// A word that a page marker falls inside belongs to the page it starts on.
function splitWords(html, startPage = null) {
  let plain = "";
  let page = startPage;
  const pages = [{ at: 0, page }];
  for (const [piece] of (html || "").matchAll(/<[^>]*>|[^<]+|</g)) {
    if (!/^<.*>$/s.test(piece)) {
      plain += decodeEntities(piece);
      continue;
    }
    const mark = piece.match(PAGE_MARK);
    if (mark) {
      page = Number(mark[1]);
      pages.push({ at: plain.length, page });
    }
    if (BREAKING_TAG.test(piece)) plain += " ";
  }

  const words = [];
  let current = 0;
  for (const match of plain.matchAll(WORD)) {
    if (!READABLE.test(match[0])) continue;
    while (current + 1 < pages.length && pages[current + 1].at <= match.index) current += 1;
    words.push({ text: match[0], page: pages[current].page });
  }
  return words;
}

// Form used to compare words: no tashkeel, and one shape for letters that are often interchanged.
function bareWord(text) {
  return text
    .normalize("NFD")
    .replace(/[\p{M}\u0640\u200b-\u200f\u2060]/gu, "")
    .replace(/[ىیي]/g, "ي")
    .replace(/[ةہه]/g, "ه")
    .replace(/ک/g, "ك")
    .replace(/ٱ/g, "ا")
    .replace(/ء/g, "");
}

module.exports = { splitWords, bareWord };
