import type { ReaderBook, ReaderText } from '../types.ts';
import { numberWords, wordPages, wordsOf } from '../words.ts';

interface Item {
	type: 'book' | 'chapter' | 'text';
	id: number;
	chapter: number;
	html: string;
	first: number;
	isHeading?: boolean;
	text?: ReaderText;
}

/** Finds the text, the chapter and the page of every word of a book. Words are numbered as they are read. */
export class BookIndex {
	readonly book: ReaderBook;
	readonly items: Item[] = [];
	#words: string[] = [];
	#pages: number[] = [];
	#itemOf: Item[] = [];

	constructor(book: ReaderBook) {
		this.book = book;
		const chapter = book.chapters[0]?.id ?? 0;
		this.items.push({ type: 'book', id: book.id, chapter, html: book.name, first: book.first });
		for (const { id, name, first, isHeading } of book.chapters) {
			this.items.push({ type: 'chapter', id, chapter: id, html: name, first, isHeading });
			for (const text of book.texts.filter((row) => row.chapter === id)) {
				const { html, first } = text;
				this.items.push({ type: 'text', id: text.id, chapter: id, html, first, text });
			}
		}
		if (!book.first) return;
		// A name is on the page of the text that follows it.
		let page = 0;
		const starts = this.items.map(() => 0);
		for (let i = this.items.length - 1; i >= 0; i -= 1) {
			page = this.items[i].text?.page ?? page;
			starts[i] = page;
		}
		this.items.forEach((item, i) => {
			const words = wordsOf(item.html);
			this.#words.push(...words);
			this.#pages.push(...wordPages(item.html, starts[i]));
			this.#itemOf.push(...words.map(() => item));
		});
	}

	get last() {
		return this.book.first + this.#words.length - 1;
	}
	has = (word: number) => word >= this.book.first && word <= this.last;
	word = (word: number) => this.#words[word - this.book.first] ?? '';
	page = (word: number): number | undefined => this.#pages[word - this.book.first];
	item = (word: number): Item | undefined => this.#itemOf[word - this.book.first];

	/** Words from `from` to `to`, as one string */
	phrase = (from: number, to: number) =>
		this.#words.slice(from - this.book.first, to - this.book.first + 1).join(' ');

	/** First and last word of a text or a chapter name */
	range(type: Item['type'], id: number): [from: number, to: number] {
		const i = this.items.findIndex((item) => item.type === type && item.id === id);
		return [this.items[i].first, (this.items[i + 1]?.first ?? this.last + 1) - 1];
	}

	/** First word of the texts of a page, after the names above them */
	firstOn(page: number): number | undefined {
		const i = this.#pages.findIndex((at, j) => at === page && this.#itemOf[j].type === 'text');
		return i < 0 ? undefined : this.book.first + i;
	}

	html = (item: { html: string; first: number }) =>
		item.first ? numberWords(item.html, item.first) : item.html;
}
