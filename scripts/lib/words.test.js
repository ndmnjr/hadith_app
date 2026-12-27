const test = require("node:test");
const assert = require("node:assert/strict");
const { splitWords, bareWord } = require("./words");
const { alignWords } = require("./align");
const { findPhrase } = require("./phrases");
const { matchGlossary } = require("./glossary");

const texts = (html) => splitWords(html).map((word) => word.text);

test("punctuation is not part of a word", () => {
  assert.deepEqual(texts("(<span class=\"muslim\">قَالَ: <b>سَلُونِي.</b></span>) -وَفِي"), ["قَالَ", "سَلُونِي", "وَفِي"]);
});

test("ﷺ and ﵁ and ﷿ are words, digits are not", () => {
  assert.deepEqual(texts("بِكِتَابِ اللَّهِ ﷿: ﴿"), ["بِكِتَابِ", "اللَّهِ", "﷿"]);
  assert.deepEqual(texts("النَّبِيُّ ﷺ (٣) عُمَرَ ﵁:"), ["النَّبِيُّ", "ﷺ", "عُمَرَ", "﵁"]);
});

test("an inline tag does not split a word, a paragraph does", () => {
  assert.deepEqual(texts("وَ<b>فِي</b> مُعَلَّقَة<b>ٍ</b>"), ["وَفِي", "مُعَلَّقَةٍ"]);
  assert.deepEqual(texts("<p>أول</p><p>ثان</p>"), ["أول", "ثان"]);
});

test("the page changes at the marker", () => {
  const words = splitWords('أ ب <span data-p="6"></span>-ج', 5);
  assert.deepEqual(words.map((word) => word.page), [5, 5, 6]);
});

test("bare form ignores tashkeel, hamza and final letters", () => {
  assert.equal(bareWord("الْمَسْئُولُ"), bareWord("المسؤول".replace("ؤ", "ئ")));
  assert.equal(bareWord("نَدَامَى"), bareWord("ندامي"));
});

test("ids survive corrections, insertions and deletions", () => {
  const old = ["عن", "عمر", "قال", "كان"].map((text, i) => ({ id: i + 1, text }));
  const ids = (list) => alignWords(old, list.map((text) => ({ text }))).kept.map((word) => word && word.id);
  assert.deepEqual(ids(["عَنْ", "عُمَرَ", "قَالَ", "كَانَ"]), [1, 2, 3, 4]);
  assert.deepEqual(ids(["عن", "ابن", "عمر", "قال", "كان"]), [1, null, 2, 3, 4]);
  assert.deepEqual(ids(["عن", "عثمان", "قال", "كان"]), [1, 2, 3, 4]);
  const removed = alignWords(old, [{ text: "عن" }, { text: "قال" }, { text: "كان" }]);
  assert.deepEqual(removed.removed.map((word) => word.id), [2]);
});

test("a phrase may start with an extra و but not differ otherwise", () => {
  const words = texts("وَوَضَعَ كَفَّيْهِ ثُمَّ وَضَعَ كَفَّيْهِ").map(bareWord);
  assert.deepEqual(findPhrase(words, texts("وضع كفيه").map(bareWord)), [0, 3]);
  assert.deepEqual(findPhrase(words, texts("كفيه وضع").map(bareWord)), []);
});

test("other prefixes are tried only when the phrase is not found", () => {
  assert.deepEqual(findPhrase(["بالساج", "الساج"], ["الساج"]), [1]);
  assert.deepEqual(findPhrase(["ثم", "بالساج"], ["الساج"]), [1]);
  assert.deepEqual(findPhrase(["بمن"], ["من"]), []);
});

test("glossary: clear entries are linked, doubtful ones are suggested", () => {
  const text = "قال عمر ثم قال رجل فقمت عند عقبه".split(" ").map((word, i) => ({ id: i + 1, text: word }));
  const match = (entries) => {
    const result = matchGlossary(entries.map((entry) => ({ hadith: 1, ...entry })), new Map([[1, [text]]]));
    return {
      linked: result.linked.map(({ words }) => words.map((word) => word.id)),
      review: result.review.map(({ reason, words }) => [reason, words && words.map((word) => word.id)])
    };
  };
  assert.deepEqual(match([{ term: "عمر" }]).linked, [[2]]);
  assert.deepEqual(match([{ term: "قال" }]).review, [["repeated", [1]]]);
  // عمر comes before it in the glossary, so the second قال is meant.
  assert.deepEqual(match([{ term: "عمر" }, { term: "قال" }]).linked, [[2], [4]]);
  assert.deepEqual(match([{ term: "قال", occurrence: 2 }]).linked, [[4]]);
  const scanned = { term: "فقمت عند عقيه", note: "يُرجّح في الأصل: عقبه" };
  assert.deepEqual(match([scanned]).review, [["corrected", [6, 7, 8]]]);
  assert.deepEqual(match([{ ...scanned, phrase: "فقمت عند عقبه" }]).linked, [[6, 7, 8]]);
  assert.deepEqual(match([{ ...scanned, skip: true }]), { linked: [], review: [] });
});
