const { splitWords, bareWord } = require("./words");
const { findPhrase } = require("./phrases");

const bareWords = (text) => splitWords(text).map((word) => bareWord(word.text));

function similarity(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return 1 - row[b.length] / Math.max(a.length, b.length, 1);
}

// The stretch of words that looks most like the phrase. Spaces are ignored, because
// scanning often splits or joins words.
function closest(words, phrase) {
  const target = phrase.join("");
  let best = null;
  for (let size = Math.max(1, phrase.length - 1); size <= phrase.length + 1; size += 1) {
    for (let start = 0; start + size <= words.length; start += 1) {
      const score = similarity(words.slice(start, start + size).join(""), target);
      if (!best || score > best.score) best = { start, size, score };
    }
  }
  return best && best.score >= 0.6 ? best : null;
}

// The file often corrects only one word of a phrase: put it in place of the word it corrects.
function applyCorrection(term, correction) {
  if (correction.length !== 1 || term.length === 1) return correction;
  const scores = term.map((word) => similarity(word, correction[0]));
  const at = scores.indexOf(Math.max(...scores));
  return term.map((word, i) => (i === at ? correction[0] : word));
}

// Links glossary entries { n, hadith, term, meaning, note, phrase, occurrence, skip } to words.
// textsByNumber: hadith number -> list of texts, each a list of { id, text } in order.
// After review an entry can carry the exact phrase of the text in `phrase`, which
// occurrence of it is meant in `occurrence` (1 = first), or `skip: true`.
// Returns the clear links, and the entries that a person should decide, with a suggestion.
function matchGlossary(entries, textsByNumber) {
  const linked = [];
  const review = [];
  const numbers = new Map();
  for (const entry of entries) {
    if (entry.skip) continue;
    if (!numbers.has(entry.hadith)) numbers.set(entry.hadith, []);
    numbers.get(entry.hadith).push(entry);
  }

  // Occurrences of a phrase in the texts of a hadith number, never across two texts.
  const occurrences = (number, phrase) => {
    const found = [];
    let offset = 0;
    for (const words of textsByNumber.get(number) || []) {
      for (const start of findPhrase(words.map((word) => bareWord(word.text)), phrase)) {
        found.push({ at: offset + start, words: words.slice(start, start + phrase.length) });
      }
      offset += words.length;
    }
    return found;
  };
  const nearest = (number, phrase) => {
    let best = null;
    for (const words of textsByNumber.get(number) || []) {
      const match = closest(words.map((word) => bareWord(word.text)), phrase);
      if (match && (!best || match.score > best.score)) {
        best = { score: match.score, words: words.slice(match.start, match.start + match.size) };
      }
    }
    return best && best.words;
  };

  for (const [number, group] of numbers) {
    const found = group.map((entry) => occurrences(number, bareWords(entry.phrase || entry.term)));
    group.forEach((entry, i) => {
      const places = found[i];
      const ask = (reason, words, choices = 0) => review.push({ entry, reason, words, choices });
      const decided = entry.phrase || entry.occurrence;

      if (entry.occurrence) {
        const place = places[entry.occurrence - 1];
        if (place) linked.push({ entry, words: place.words });
        else ask("not_found", null);
      } else if (places.length === 1) {
        // The file itself doubts this entry, so its meaning is checked before it is shown.
        if (entry.note && !decided) ask("noted", places[0].words);
        else linked.push({ entry, words: places[0].words });
      } else if (places.length > 1) {
        // The glossary follows the order of the text, so its neighbours narrow the place down.
        const before = found.slice(0, i).reverse().find((list) => list.length === 1);
        const after = found.slice(i + 1).find((list) => list.length === 1);
        const between = places.filter((place) =>
          (!before || place.at >= before[0].at) && (!after || place.at <= after[0].at));
        if (between.length === 1 && !entry.note) linked.push({ entry, words: between[0].words });
        else ask("repeated", (between[0] || places[0]).words, places.length);
      } else {
        const correction = entry.note && entry.note.match(/يُرجّح في الأصل:\s*(.+)$/);
        const wanted = correction
          ? applyCorrection(bareWords(entry.term), bareWords(correction[1]))
          : bareWords(entry.term);
        const corrected = correction ? occurrences(number, wanted) : [];
        if (corrected.length) {
          ask("corrected", corrected[0].words, corrected.length);
          return;
        }
        for (const other of [number - 1, number + 1, number - 2, number + 2]) {
          const elsewhere = occurrences(other, wanted);
          if (elsewhere.length === 1 && wanted.join("").length > 4) {
            ask("other_number", elsewhere[0].words);
            return;
          }
        }
        const similar = nearest(number, wanted);
        ask(similar ? "similar" : "not_found", similar);
      }
    });
  }
  return { linked, review };
}

module.exports = { matchGlossary };
