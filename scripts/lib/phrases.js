// Start of every occurrence of a phrase in a list of bare words.
// The text may have an extra و before the first word of the phrase. If that finds nothing,
// ف ب ل ك are tried as well, for words long enough not to be mistaken for another word.
function findPhrase(words, phrase) {
  if (!phrase.length) return [];
  const starts = (prefixes) => {
    const first = ["", ...prefixes].map((prefix) => prefix + phrase[0]);
    const found = [];
    for (let i = 0; i + phrase.length <= words.length; i += 1) {
      if (first.includes(words[i]) && phrase.every((word, k) => k === 0 || words[i + k] === word)) found.push(i);
    }
    return found;
  };
  const found = starts(["و"]);
  if (found.length || phrase.join("").length < 4) return found;
  return starts(["ف", "ب", "ل", "ك"]);
}

module.exports = { findPhrase };
