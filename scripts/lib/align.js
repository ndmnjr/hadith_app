const { bareWord } = require("./words");

// Matches the new words of a text with its stored words, so that a word keeps its id
// when tashkeel is corrected or other words are added or removed around it.
// Returns the stored word (or null) for each new word, and the stored words left over.
function alignWords(oldWords, newWords) {
  const a = oldWords.map((word) => bareWord(word.text));
  const b = newWords.map((word) => bareWord(word.text));
  const width = b.length + 1;
  const common = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      common[i * width + j] = a[i] === b[j]
        ? common[(i + 1) * width + j + 1] + 1
        : Math.max(common[(i + 1) * width + j], common[i * width + j + 1]);
    }
  }

  const kept = new Array(b.length).fill(null);
  const removed = [];
  let gapOld = [];
  let gapNew = [];
  const closeGap = () => {
    // The same number of words on both sides: they were corrected, not replaced.
    if (gapOld.length === gapNew.length) gapNew.forEach((j, k) => { kept[j] = oldWords[gapOld[k]]; });
    else removed.push(...gapOld.map((i) => oldWords[i]));
    gapOld = [];
    gapNew = [];
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      closeGap();
      kept[j] = oldWords[i];
      i += 1;
      j += 1;
    } else if (j >= b.length || (i < a.length && common[(i + 1) * width + j] >= common[i * width + j + 1])) {
      gapOld.push(i);
      i += 1;
    } else {
      gapNew.push(j);
      j += 1;
    }
  }
  closeGap();
  return { kept, removed };
}

module.exports = { alignWords };
