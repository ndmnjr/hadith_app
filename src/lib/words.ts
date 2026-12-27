import { decodeHtml, escapeHtml } from './arabic.ts';

// The same splitting as scripts/lib/words.js, which filled public.words:
// the nth word here is the row with position n there.
const BREAKING_TAG = /^<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td)\b/i;
const WORD = /[^\s()[\]{}﴿﴾«»"'.،,؛;:؟?!=*•\-–—…]+/g;
const READABLE = /[\u0621-\u064a\u0671-\u06d3\ufd40-\ufd4f\ufdf0-\ufdfd\ufdff]/;

interface Piece {
	/** A tag as it is, or text without entities */
	source: string;
	tag: boolean;
	start: number;
}

function split(html: string) {
	const pieces: Piece[] = [];
	let plain = '';
	for (const [source] of html.matchAll(/<[^>]*>|[^<]+|</g)) {
		const tag = /^<.*>$/s.test(source);
		if (tag && BREAKING_TAG.test(source)) plain += ' ';
		const text = tag ? source : decodeHtml(source);
		pieces.push({ source: text, tag, start: plain.length });
		if (!tag) plain += text;
	}
	const words = [...plain.matchAll(WORD)].filter(([word]) => READABLE.test(word));
	return { pieces, words };
}

export const wordsOf = (html: string) => split(html).words.map(([word]) => word);

/** Puts every word in <span data-w="number">, counting from `first`. */
export function numberWords(html: string, first: number): string {
	const { pieces, words } = split(html);
	let out = '';
	let next = 0;
	for (const { source, tag, start } of pieces) {
		if (tag) {
			out += source;
			continue;
		}
		const end = start + source.length;
		let at = start;
		// A word broken by a tag, as in "وَ<b>فِي</b>", gets a span on each side with the same number.
		for (let i = next; i < words.length && words[i].index < end; i += 1) {
			const from = Math.max(words[i].index, start);
			const to = Math.min(words[i].index + words[i][0].length, end);
			if (words[i].index + words[i][0].length <= end) next = i + 1;
			if (to <= from) continue;
			const text = escapeHtml(source.slice(from - start, to - start));
			out += escapeHtml(source.slice(at - start, from - start));
			out += `<span data-w="${first + i}">${text}</span>`;
			at = to;
		}
		out += escapeHtml(source.slice(at - start));
	}
	return out;
}

/** Page of every word of a text that starts on `page`. A word belongs to the page it starts on. */
export function wordPages(html: string, page: number): number[] {
	const { pieces, words } = split(html);
	const marks = pieces.flatMap(({ source, tag, start }) => {
		const mark = tag && /\bdata-p="(\d+)"/.exec(source);
		return mark ? [{ start, page: Number(mark[1]) }] : [];
	});
	return words.map((word) => marks.findLast(({ start }) => start <= word.index)?.page ?? page);
}
