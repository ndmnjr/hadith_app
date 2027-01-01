import { bareText } from '../arabic.ts';
import type {
	Meaning,
	PrintedPage,
	ReaderBook,
	ReaderText,
	Timing,
	WholeHadith
} from '../types.ts';
import { wordsOf } from '../words.ts';
import { selectAll, supabase } from './db.ts';
import { pageImageUrl } from './files.ts';
import { getLibrary, type Book, type Library, type Text } from './library.ts';

interface WordRow {
	type: 'book' | 'chapter' | 'hadith';
	source_id: number;
	position: number;
}
const WORD = 'type, source_id, position';

function readerText(library: Library, text: Text): ReaderText {
	return {
		id: text.id,
		chapter: text.chapter,
		no: text.no,
		type: text.type,
		html: text.html,
		opening: text.opening,
		first: library.wordNumber('hadith', text.id, 1),
		page: text.from,
		takhreej: text.takhreej ?? undefined,
		longTakhreej: text.longTakhreej ?? undefined,
		benefits: text.benefits
	};
}

/** A book with everything the reader shows: texts, benefits, meanings of words and audio timings. */
export async function getReaderBook(id: number): Promise<ReaderBook | null> {
	const library = await getLibrary();
	const book = library.books.get(id);
	if (!book) return null;

	const texts = book.chapters.flatMap((chapter) => chapter.texts);
	const first = library.wordNumber('book', id, 1);
	const [timings, meanings] = first
		? await Promise.all([getTimings(library, id), getMeanings(library, book)])
		: [[], []];
	return {
		id,
		volume: book.volume,
		name: book.name,
		first,
		chapters: book.chapters.map((chapter) => ({
			id: chapter.id,
			name: chapter.name,
			first: library.wordNumber('chapter', chapter.id, 1),
			isHeading: chapter.children.length > 0
		})),
		texts: withQuotes(texts.map((text) => readerText(library, text))),
		meanings,
		timings
	};
}

/** Finds the words that each benefit quotes: in its own text, or in another narration of the same hadith. */
function withQuotes(texts: ReaderText[]): ReaderText[] {
	const words = new Map<ReaderText, string[]>();
	const wordsIn = (text: ReaderText) => {
		let list = words.get(text);
		if (!list) words.set(text, (list = wordsOf(text.html).map(bareText)));
		return list;
	};
	return texts.map((text) => ({
		...text,
		benefits: text.benefits.map((benefit) => {
			const quote = bareText(benefit.quote.split(/\.\.|…/)[0]).split(/\s+/).filter(Boolean);
			if (!quote.length || !text.first) return benefit;
			const places = [text, ...texts.filter((other) => other !== text && other.no === text.no)];
			for (const place of places) {
				const list = wordsIn(place);
				const at = list.findIndex((_, i) => quote.every((word, j) => list[i + j] === word));
				if (at < 0) continue;
				return { ...benefit, at: [place.first + at, place.first + at + quote.length - 1] };
			}
			return benefit;
		})
	}));
}

async function getTimings(library: Library, book: number): Promise<Timing[]> {
	const recordings = library.tree.recordings.filter((recording) => recording.book === book);
	if (!recordings.length) return [];
	const order = new Map(recordings.map((recording, i) => [recording.id, i]));
	const rows = await selectAll<{
		recording_id: number;
		start_s: number;
		end_s: number;
		words: WordRow;
	}>(
		(from) =>
			from('word_timings', `recording_id, word_id, start_s, end_s, words(${WORD})`).in(
				'recording_id',
				recordings.map((recording) => recording.id)
			),
		['recording_id', 'word_id']
	);
	return rows
		.map(
			({ recording_id, start_s, end_s, words }): Timing => [
				library.wordNumber(words.type, words.source_id, words.position),
				recording_id,
				Number(start_s),
				Number(end_s)
			]
		)
		.sort((a, b) => order.get(a[1])! - order.get(b[1])! || a[2] - b[2]);
}

/** Meanings in the names and texts of one book. A meaning never runs from one text into another. */
async function getMeanings(library: Library, book: Book): Promise<Meaning[]> {
	const columns = `${WORD}, meanings:word_meanings!word_meanings_from_word_id_fkey!inner(text, to:words!word_meanings_to_word_id_fkey(${WORD}))`;
	// Each kind of word apart, in the order of its index: the database then opens the words of this book
	// only. In one query, or from the meanings, it goes through the words of all the books.
	const meaningsIn = (column: string, ids: number[]) =>
		selectAll<WordRow & { meanings: { text: string; to: WordRow }[] }>(
			(from) => from('words', `${column}, ${columns}`).in(column, ids),
			[column, 'position']
		);
	const rows = await Promise.all([
		meaningsIn('book_id', [book.id]),
		meaningsIn(
			'chapter_id',
			book.chapters.map((chapter) => chapter.id)
		),
		meaningsIn(
			'hadith_id',
			book.chapters.flatMap((chapter) => chapter.texts.map((text) => text.id))
		)
	]);
	const number = (word: WordRow) =>
		library.wordNumber(word.type, word.source_id, word.position);
	return rows
		.flat()
		.flatMap(({ meanings, ...word }) =>
			meanings.map(({ text, to }) => ({ text, from: number(word), to: number(to) }))
		)
		.sort((a, b) => a.from - b.from);
}

/** The image of a printed page, and where each word is on it. */
export async function getPrintedPage(volume: number, page: number): Promise<PrintedPage | null> {
	const library = await getLibrary();
	const [image, boxes] = await Promise.all([
		supabase
			.from('printed_pages')
			.select('image_path, width, height')
			.eq('volume_id', volume)
			.eq('page', page)
			.maybeSingle(),
		selectAll<{ x: number; y: number; w: number; h: number; words: WordRow }>(
			(from) =>
				from('word_boxes', `word_id, x, y, w, h, words(${WORD})`)
					.eq('volume_id', volume)
					.eq('page', page),
			['word_id']
		)
	]);
	if (image.error) throw new Error(image.error.message);
	if (!image.data) return null;
	return {
		page,
		src: pageImageUrl(image.data.image_path),
		width: image.data.width,
		height: image.data.height,
		boxes: boxes
			.map(({ x, y, w, h, words }): PrintedPage['boxes'][number] => [
				library.wordNumber(words.type, words.source_id, words.position),
				Number(x),
				Number(y),
				Number(w),
				Number(h)
			])
			.sort((a, b) => a[0] - b[0])
	};
}

/** The hadith that a text belongs to: from its main text to the last of its narrations. */
export async function getWholeHadith(id: number): Promise<WholeHadith | null> {
	const library = await getLibrary();
	const text = library.texts.get(id);
	if (!text) return null;
	const rows = library.chapters.get(text.chapter)!.texts;
	let start = rows.indexOf(text);
	while (start > 0 && rows[start].type !== 'main') start -= 1;
	let end = start + 1;
	while (end < rows.length && rows[end].type !== 'main') end += 1;
	const texts = rows.slice(start, end);
	const pages = texts.flatMap((row) => [row.from, row.to]).filter((page) => page !== null);
	return {
		id,
		volume: text.volume,
		book: text.book,
		chapter: text.chapter,
		from: pages.length ? Math.min(...pages) : null,
		to: pages.length ? Math.max(...pages) : null,
		texts: texts.map((row) => readerText(library, row))
	};
}
