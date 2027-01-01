import { SHOW_UNFINISHED } from '$app/env/private';
import { bareText, plainText, searchable, withoutBrackets, type Searchable } from '../arabic.ts';
import type { Benefit, IntroSection, Recording, TextType, Tree } from '../types.ts';
import { wordsOf } from '../words.ts';
import { cleanHtml } from './clean-html.ts';
import { from, selectAll } from './db.ts';
import { fileUrl } from './files.ts';

/** The volumes that are finished. The rest open with the SHOW_UNFINISHED variable. */
const FINISHED = [1, 2];
const KEEP_FOR = 10 * 60 * 1000;

/** Rows of the open volumes only: the database does not send the rest. */
const fromOpen = (table: string, columns: string, volume: string) =>
	SHOW_UNFINISHED ? from(table, columns) : from(table, columns).in(volume, FINISHED);

export interface Text {
	id: number;
	chapter: number;
	book: number;
	volume: number;
	/** Hadith number */
	no: number;
	type: TextType;
	html: string;
	from: number | null;
	to: number | null;
	takhreej: string | null;
	longTakhreej: string | null;
	/** Opening words, for the index */
	opening: string;
	plain: string;
	colours: { from: number; to: number; name: string }[];
	search: Searchable;
	benefits: Benefit[];
	narrator?: Narrator;
}

export interface Named {
	id: number;
	name: string;
	search: Searchable;
}
export interface Chapter extends Named {
	book: number;
	/** The collective heading it is under, such as «سورة البقرة». A heading is a chapter without texts. */
	parent?: Chapter;
	children: Chapter[];
	texts: Text[];
}
export interface Book extends Named {
	volume: number;
	chapters: Chapter[];
}

export interface Narrator {
	id: number;
	name: string;
	aliases: string[];
	bareNames: string[];
	bio?: string;
	death?: string;
	musnad?: string;
	source?: string;
	texts: Text[];
}

export interface Library {
	books: Map<number, Book>;
	chapters: Map<number, Chapter>;
	texts: Map<number, Text>;
	narrators: Map<number, Narrator>;
	/**
	 * Number of a word, counted in reading order: names of books and chapters, then texts.
	 * It runs on from one volume to the next, so that no two words of the site share a number.
	 * The ids of the words table are not in order, because some words were added later.
	 */
	wordNumber(type: 'book' | 'chapter' | 'hadith', id: number, position: number): number;
	tree: Tree;
}

let kept: { library: Library; at: number } | undefined;
let loading: Promise<Library> | undefined;

/**
 * All the texts, kept in the server's memory and read again after ten minutes.
 * Searching them here gives the same results, colours and counts on every page of the site.
 */
export async function getLibrary(): Promise<Library> {
	if (kept && Date.now() - kept.at < KEEP_FOR) return kept.library;
	loading ??= load()
		.then((library) => {
			kept = { library, at: Date.now() };
			return library;
		})
		.finally(() => (loading = undefined));
	if (!kept) return loading;
	const old = kept.library;
	return loading.catch((cause) => {
		console.error(cause);
		return old;
	});
}

interface BookRow {
	id: number;
	volume_id: number;
	name: string;
	name_tashkeel: string | null;
	order_index: number;
}
type ChapterRow = Omit<BookRow, 'volume_id'> & { book_id: number; parent_id?: number | null };
interface HadithRow {
	id: number;
	chapter_id: number;
	hadith_number_int: number | null;
	hadith_number: string;
	type: TextType;
	text_html: string | null;
	text: string;
	start_page: number | null;
	end_page: number | null;
	takhreej: string | null;
	takhreej_full: string | null;
	taraf: string | null;
	order_index: number;
}

async function load(): Promise<Library> {
	const [bookRows, chapterRows, hadithRows, benefitRows, narratorRows, links, intro, reciters, recs] =
		await Promise.all([
			selectAll<BookRow>(
				() => fromOpen('books', 'id, volume_id, name, name_tashkeel, order_index', 'volume_id'),
				['id']
			),
			selectAll<ChapterRow>(
				// All its columns: parent_id comes with volume 3, and naming it before that is an error.
				() => fromOpen('chapters', '*, books!inner()', 'books.volume_id'),
				['id']
			),
			selectAll<HadithRow>(
				() =>
					fromOpen(
						'hadith',
						'id, chapter_id, hadith_number_int, hadith_number, type, text_html, text, start_page, end_page, takhreej, takhreej_full, taraf, order_index, chapters!inner(books!inner())',
						'chapters.books.volume_id'
					),
				['id']
			),
			selectAll<{ hadith_id: number; quote: string | null; text: string }>(
				() =>
					fromOpen(
						'hadith_fawaid',
						'hadith_id, quote, text, order_index, id, hadith!inner(chapters!inner(books!inner()))',
						'hadith.chapters.books.volume_id'
					),
				['hadith_id', 'order_index', 'id']
			),
			getNarrators(),
			selectAll<{ hadith_id: number; rawi_id: number }>(
				() => from('hadith_rawi', 'hadith_id, rawi_id'),
				['rawi_id', 'hadith_id']
			),
			selectAll<{ volume_id: number; title: string; text_html: string }>(
				() =>
					fromOpen(
						'volume_intro_sections',
						'volume_id, title, text_html, order_index',
						'volume_id'
					),
				['volume_id', 'order_index']
			),
			selectAll<{ id: number; name: string }>(() => from('reciters', 'id, name, order_index'), [
				'order_index',
				'id'
			]),
			selectAll<Omit<Recording, 'book' | 'reciter'> & { book_id: number; reciter_id: number }>(
				() => from('recordings', 'id, reciter_id, book_id, url, duration, order_index'),
				['reciter_id', 'book_id', 'order_index', 'id']
			)
		]);

	const inOrder = (a: { order_index: number; id: number }, b: { order_index: number; id: number }) =>
		a.order_index - b.order_index || a.id - b.id;
	const isOpen = (volume: number) => SHOW_UNFINISHED || FINISHED.includes(volume);

	const books = new Map<number, Book>();
	for (const row of bookRows.sort((a, b) => a.volume_id - b.volume_id || inOrder(a, b))) {
		if (!isOpen(row.volume_id)) continue;
		books.set(row.id, { ...named(row), volume: row.volume_id, chapters: [] });
	}
	const chapters = new Map<number, Chapter>();
	for (const row of chapterRows.sort(inOrder)) {
		const book = books.get(row.book_id);
		if (!book) continue;
		const chapter: Chapter = { ...named(row), book: book.id, children: [], texts: [] };
		chapters.set(row.id, chapter);
		book.chapters.push(chapter);
	}
	for (const { id, parent_id } of chapterRows) {
		const chapter = chapters.get(id);
		const parent = parent_id && chapters.get(parent_id);
		if (!chapter || !parent) continue;
		chapter.parent = parent;
		parent.children.push(chapter);
	}
	for (const row of hadithRows.sort(inOrder)) {
		const chapter = chapters.get(row.chapter_id);
		if (!chapter) continue;
		chapter.texts.push(textOf(row, chapter.book, books.get(chapter.book)!.volume));
	}

	// From here on everything follows the order of the printed books.
	const texts = new Map<number, Text>();
	const firstWord = new Map<string, number>();
	let next = 1;
	for (const book of books.values()) {
		const count = (type: string, id: number, html: string) => {
			firstWord.set(`${type} ${id}`, next);
			next += wordsOf(html).length;
		};
		// Only a volume with page numbers has its words in the words table.
		const counted = book.chapters.some((chapter) => chapter.texts.some((text) => text.from));
		if (counted) count('book', book.id, book.name);
		for (const chapter of book.chapters) {
			if (counted) count('chapter', chapter.id, chapter.name);
			for (const text of chapter.texts) {
				if (counted) count('hadith', text.id, text.html);
				texts.set(text.id, text);
			}
		}
	}
	const wordNumber: Library['wordNumber'] = (type, id, position) =>
		(firstWord.get(`${type} ${id}`) ?? 1 - position) + position - 1;

	for (const { hadith_id, quote, text } of benefitRows) {
		texts.get(hadith_id)?.benefits.push({ quote: withoutBrackets(quote ?? ''), text });
	}
	for (const { hadith_id, rawi_id } of links) {
		const text = texts.get(hadith_id);
		const narrator = narratorRows.get(rawi_id);
		if (!text || !narrator) continue;
		text.narrator = narrator;
		narrator.texts.push(text);
	}
	const place = new Map([...texts.keys()].map((id, i) => [id, i]));
	for (const narrator of narratorRows.values()) {
		narrator.texts.sort((a, b) => place.get(a.id)! - place.get(b.id)!);
	}

	return {
		books,
		chapters,
		texts,
		narrators: narratorRows,
		wordNumber,
		tree: treeOf(
			books,
			intro.map(
				({ volume_id, title, text_html }): IntroSection => ({
					volume: volume_id,
					title,
					html: text_html
				})
			),
			reciters,
			recs
				.filter((row) => books.has(row.book_id))
				.map(({ id, reciter_id, book_id, url, duration }) => ({
					id,
					reciter: reciter_id,
					book: book_id,
					url: fileUrl(url),
					duration: Number(duration)
				}))
		)
	};
}

function named(row: { id: number; name: string; name_tashkeel: string | null }): Named {
	const name = (row.name_tashkeel ?? row.name).trim();
	return { id: row.id, name, search: searchable(name) };
}

function textOf(row: HadithRow, book: number, volume: number): Text {
	const html = cleanHtml(row.text_html || row.text);
	const { plain, colours } = coloursOf(html);
	return {
		id: row.id,
		chapter: row.chapter_id,
		book,
		volume,
		no: row.hadith_number_int ?? Number(row.hadith_number),
		type: row.type,
		html,
		from: row.start_page,
		to: row.end_page,
		takhreej: row.takhreej,
		longTakhreej: row.takhreej_full,
		opening: row.taraf?.trim() || plain.split(' ').slice(0, 15).join(' '),
		plain,
		colours,
		search: searchable(plain),
		benefits: []
	};
}

/** The text without tags, and which parts of it are in the colours of al-Bukhari and Muslim. */
export function coloursOf(html: string): Pick<Text, 'plain' | 'colours'> {
	let plain = '';
	const colours: Text['colours'] = [];
	const open: string[] = [];
	for (const [piece] of html.matchAll(/<[^>]*>|[^<]+/g)) {
		if (piece.startsWith('</')) open.pop();
		else if (piece.startsWith('<')) {
			open.push(/class="(muslim|bukhari)"/.exec(piece)?.[1] ?? open.at(-1) ?? '');
		} else {
			const text = plainText(piece);
			const name = open.at(-1);
			if (name) colours.push({ from: plain.length, to: plain.length + text.length, name });
			plain += text;
		}
	}
	return { plain, colours };
}

async function getNarrators(): Promise<Map<number, Narrator>> {
	const [rows, aliases, bios] = await Promise.all([
		selectAll<{ id: number; name: string }>(() => from('rawis', 'id, name'), ['id']),
		selectAll<{ rawi_id: number; alias: string }>(() => from('rawi_aliases', 'id, rawi_id, alias'), [
			'id'
		]),
		selectAll<{
			rawi_id: number;
			bio: string | null;
			death_text: string | null;
			musnad_text: string | null;
			source: string | null;
		}>(() => from('rawi_bios', 'rawi_id, bio, death_text, musnad_text, source'), ['rawi_id'])
	]);
	const bioOf = new Map(bios.map((bio) => [bio.rawi_id, bio]));
	return new Map(
		rows.map(({ id, name }) => {
			const others = aliases.filter((row) => row.rawi_id === id && row.alias !== name);
			const names = [...new Set(others.map((row) => row.alias))];
			const bio = bioOf.get(id);
			return [
				id,
				{
					id,
					name,
					aliases: names,
					bareNames: [name, ...names].map(bareText),
					bio: bio?.bio ?? undefined,
					death: bio?.death_text ?? undefined,
					musnad: bio?.musnad_text ?? undefined,
					source: bio?.source ?? undefined,
					texts: []
				}
			];
		})
	);
}

function treeOf(
	books: Library['books'],
	intro: IntroSection[],
	reciters: Tree['reciters'],
	recordings: Recording[]
): Tree {
	const volumes = new Map<number, number>();
	const pages = (texts: Text[]) => {
		const from = texts.flatMap((text) => text.from ?? []);
		const to = texts.flatMap((text) => text.to ?? text.from ?? []);
		return {
			from: from.length ? Math.min(...from) : null,
			to: to.length ? Math.max(...to) : null
		};
	};
	const tree: Tree = { volumes: [], books: [], chapters: [], intro, reciters, recordings };
	for (const book of books.values()) {
		const texts = book.chapters.flatMap((chapter) => chapter.texts);
		volumes.set(book.volume, (volumes.get(book.volume) ?? 0) + texts.length);
		tree.books.push({
			id: book.id,
			volume: book.volume,
			name: book.name,
			...pages(texts),
			numbers: [...new Set(texts.map((text) => text.no))]
		});
		for (const { id, name, parent, children, texts } of book.chapters) {
			tree.chapters.push({
				id,
				book: book.id,
				name,
				parent: parent?.id,
				...pages(children.length ? children.flatMap((chapter) => chapter.texts) : texts)
			});
		}
	}
	tree.volumes = [...volumes].map(([id, texts]) => ({ id, texts }));
	return tree;
}
