import { tick, untrack } from 'svelte';
import { goto } from '$app/navigation';
import { getHadith } from '../api.ts';
import { player } from '../audio/player.svelte.ts';
import { display } from '../display.svelte.ts';
import { read, save } from '../storage.ts';
import { contents } from '../tree.svelte.ts';
import type { Meaning, ReaderText } from '../types.ts';
import { barHeight, dockHeight, scrollBehavior, ui } from '../ui.svelte.ts';
import type { BookIndex } from './book-index.ts';
import { BookView, Words } from './book-view.ts';

/** Digital pages, printed pages, or a whole book at once */
export type View = 'pages' | 'print' | 'books';

export interface Target {
	book?: number;
	chapter?: number;
	/** Row of the hadith table */
	text?: number;
	/** Hadith number in a volume */
	hadith?: number;
	page?: number;
	/** Volume of the page or the hadith number. Older addresses have none: they mean the first volume that has this page */
	volume?: number;
	/** For this time only: what the reader chose stays on the device */
	view?: View;
}

export interface LastRead {
	book: number;
	chapter: number;
	page: number | null;
	href: string;
}

const HEAD = '#list .chap, #chv .ck';
const chapterOfHead = (head: HTMLElement) => Number(head.dataset.chap);

/** Where the reader is, and moving from there. The texts themselves are drawn by BookView. */
class Reader {
	index = $state.raw<BookIndex | null>(null);
	/** Printed page that is open. In the books view it is the page of the current chapter. */
	page = $state(0);
	chapter = $state(0);
	view = $state<View>('pages');
	failed = $state(false);
	/** The page turns with the voice until the reader moves away from it */
	following = $state(true);
	last = $state.raw<LastRead | null>(null);
	/** Meaning that is shown, over which word */
	tip = $state.raw<{ meaning: Meaning; over: DOMRect; sticky: boolean } | null>(null);
	/** Set when words are drawn, for the parts of the site that work on them */
	drawn = $state.raw({});

	/** The view the reader chose, while another is open for one time */
	#chosen: View = 'pages';
	#title: HTMLElement | null = null;
	#list: HTMLElement | null = null;
	#foot: HTMLElement | null = null;
	text: BookView | null = null;
	print: Words | null = null;
	#lit: number | null = null;
	#readUnit: number | undefined;
	/** Until then, scrolling comes from the site and not from the reader's hand */
	#scrollingUntil = 0;
	#opening = 0;
	#landedAt = 0;

	book = $derived(this.index?.book ?? null);
	/** Whether the book has printed pages, words and audio */
	paged = $derived(!!this.book?.first);
	volume = $derived(this.book?.volume ?? 1);
	/** The books view, or a volume that has no other */
	whole = $derived(this.view === 'books' || !this.paged);
	notesApart = $derived(this.view === 'pages' && display.all.notes === 'apart');
	longTakhreej = $derived(display.all.takhreej === 'long');
	#books = $derived(contents.booksOf(this.volume));
	#pages = $derived.by((): [first: number, last: number] => {
		const pages = this.#books.flatMap((book) => [book.from, book.to]).filter((page) => page !== null);
		return pages.length ? [Math.min(...pages), Math.max(...pages)] : [0, 0];
	});
	firstPageOfBook = $derived(this.page === contents.books.get(this.book?.id ?? 0)?.from);

	/** The view for opening a page by its number: whole books have no pages */
	pageView = $derived<View>(this.view === 'print' ? 'print' : 'pages');

	/** What the buttons for turning lead to */
	turns = $derived.by(() => {
		if (!this.book) return { previous: null, next: null };
		if (this.whole) {
			const i = this.#books.findIndex((book) => book.id === this.book!.id);
			return { previous: this.#books[i - 1]?.id ?? null, next: this.#books[i + 1]?.id ?? null };
		}
		const [first, last] = this.#pages;
		return {
			previous: this.page > first ? this.page - 1 : null,
			next: this.page < last ? this.page + 1 : null
		};
	});

	/** Texts of the page or the chapter that is open, with the other narrations of the same hadiths */
	shown = $derived.by((): ReaderText[] => {
		const { index } = this;
		if (!index) return [];
		const here = index.book.texts.filter((text) => {
			if (this.whole) return text.chapter === this.chapter;
			const [from, to] = index.range('text', text.id);
			return index.page(from)! <= this.page && index.page(to)! >= this.page;
		});
		const numbers = new Set(here.map((text) => text.no));
		return this.paged ? index.book.texts.filter((text) => numbers.has(text.no)) : here;
	});
	meanings = $derived.by((): Meaning[] => {
		const { index } = this;
		return (index?.book.meanings ?? []).filter(({ from }) =>
			this.whole ? index!.item(from)?.chapter === this.chapter : index!.page(from) === this.page
		);
	});

	start() {
		const view = read<View>('view');
		if (view && ['pages', 'print', 'books'].includes(view)) this.view = this.#chosen = view;
		this.last = read<LastRead>('last');
		player.onword = (next) => this.#follow(next);
		player.onplay = () => (this.following = true);
		player.onrange = () => this.#paintRange();
	}

	/* ---------- Drawing ---------- */

	mount(title: HTMLElement, list: HTMLElement, foot: HTMLElement) {
		this.#title = title;
		this.#list = list;
		this.#foot = foot;
		return () => {
			this.#title = this.#list = this.#foot = this.text = null;
			this.tip = null;
		};
	}
	/** Draws the open book again, or for the first time */
	draw() {
		const { index } = this;
		if (!index?.book.first || !this.#title || !this.#list || !this.#foot) return;
		this.tip = null;
		this.text = new BookView(
			{ title: this.#title, list: this.#list, foot: this.#foot },
			index,
			player.add(index)
		);
		this.placeNotes();
		this.#light(player.word);
		this.#paintRange();
		this.show();
	}
	placeNotes() {
		this.text?.placeNotes(this.notesApart, this.longTakhreej, (to, isNote) =>
			this.#jumpTo(to, isNote)
		);
	}
	/** Shows the open page out of the book that is drawn */
	show() {
		this.text?.show(this.whole ? null : this.page, this.notesApart);
		this.drawn = {};
	}
	/** The words over a printed page, once it is drawn */
	drawPrint(root: HTMLElement) {
		return untrack(() => this.#drawPrint(root));
	}
	#drawPrint(root: HTMLElement) {
		const { index } = this;
		if (!index) return;
		const words = new Words();
		for (const gap of root.querySelectorAll<HTMLElement>('.gap')) {
			words.gaps.push([gap, Number(gap.dataset.after)]);
		}
		words.collect([root], player.add(index), index.book.meanings);
		this.print = words;
		this.#light(player.word);
		this.#paintRange();
		this.drawn = {};
		this.flashWanted();
		return () => {
			if (this.print === words) this.print = null;
		};
	}
	elementOf(word: number | null): HTMLElement | undefined {
		return (this.view === 'print' && this.paged ? this.print : this.text)?.of(word)[0];
	}
	#everywhere(word: number | null) {
		return [...(this.text?.of(word) ?? []), ...(this.print?.of(word) ?? [])];
	}
	#light(word: number | null) {
		for (const element of this.#everywhere(this.#lit)) element.classList.remove('now');
		for (const element of this.#everywhere(word)) element.classList.add('now');
		this.#lit = word;
	}
	#paintRange() {
		const inRange = (word: number) => player.inRange(word);
		this.text?.paintRange(inRange);
		this.print?.paintRange(inRange);
	}

	/* ---------- Moving ---------- */

	/** Opens a book, a chapter, a text or a page, and scrolls to it */
	async open(target: Target) {
		const turn = (this.#opening += 1);
		this.failed = false;
		try {
			const found = await this.#find(target);
			if (turn !== this.#opening) return;
			const index = await player.index(found.book);
			if (turn !== this.#opening) return;
			const numbered =
				found.hadith && index.book.texts.find(({ no, type }) => no === found.hadith && type === 'main');
			const place = numbered
				? { ...found, text: numbered.id, chapter: numbered.chapter }
				: found;

			this.closeTip();
			if (target.view) this.view = target.view;
			const chapter = place.chapter ?? index.book.chapters[0]?.id ?? 0;
			const word = this.#wordOf(index, place, chapter);
			this.chapter = (word && index.item(word)?.chapter) || chapter;
			this.page = place.page ?? (word ? index.page(word)! : 0);
			this.index = index;
			await tick();
			this.#landedAt = Date.now();
			ui.away = false;
			this.show();
			if (word) player.cue(word);
			this.#remember();
			await tick();
			this.#land(place, chapter);
		} catch (cause) {
			console.error(cause);
			if (turn === this.#opening) this.failed = true;
		}
	}
	async #find(target: Target): Promise<Target & { book: number }> {
		if (target.text) {
			const { book, chapter } = await getHadith(target.text);
			return { ...target, book, chapter };
		}
		if (target.chapter && contents.chapters.has(target.chapter)) {
			return { ...target, book: contents.chapters.get(target.chapter)!.book };
		}
		if (target.book && contents.books.has(target.book)) return { ...target, book: target.book };
		const paged = [...contents.books.values()];
		const { page, volume, hadith } = target;
		const numbered =
			hadith &&
			paged.find((book) => (!volume || book.volume === volume) && book.numbers.includes(hadith));
		if (numbered) return { ...target, book: numbered.id };
		const book =
			page &&
			paged.find(
				(book) =>
					(!volume || book.volume === volume) &&
					book.from &&
					book.to &&
					book.from <= page &&
					book.to >= page
			);
		return book ? { ...target, book: book.id } : { book: paged[0].id };
	}
	#wordOf(index: BookIndex, { text, chapter, page }: Target, first: number) {
		if (!index.book.first) return 0;
		if (text) return index.range('text', text)[0];
		if (page && !chapter) return index.firstOn(page) ?? 0;
		if (!chapter || chapter === index.book.chapters[0].id) return index.book.first;
		return index.range('chapter', chapter ?? first)[0];
	}
	#land({ text, page, chapter: asked }: Target, chapter: number) {
		if (!ui.reading) return;
		if (text) {
			if (this.view === 'print' && this.paged) return this.#flashWords(text);
			const article = document.getElementById(`${this.paged ? 'h' : 't'}${text}`);
			return this.#flash(article?.offsetParent ? article : this.#foot);
		}
		const isFirst = chapter === this.book!.chapters[0].id;
		if (!this.whole) {
			const word = asked && !isFirst ? this.index!.range('chapter', asked)[0] : null;
			const name = this.elementOf(word);
			scrollTo({ top: name ? scrollY + name.getBoundingClientRect().top - barHeight() - 20 : 0 });
			return;
		}
		const head = page && !asked ? this.elementOf(this.index!.firstOn(page) ?? null) : null;
		if (head && !this.firstPageOfBook) {
			scrollTo({ top: scrollY + head.getBoundingClientRect().top - innerHeight * 0.3 });
			return;
		}
		const name = [...document.querySelectorAll<HTMLElement>(HEAD)].find(
			(element) => chapterOfHead(element) === chapter
		);
		scrollTo({ top: isFirst || !name ? 0 : scrollY + name.getBoundingClientRect().top - barHeight() - 20 });
	}

	async turn(direction: 1 | -1) {
		const to = direction > 0 ? this.turns.next : this.turns.previous;
		if (to === null) return;
		if (this.whole) return this.open({ book: to });
		if (player.playing) this.following = this.#unitOf(player.word) === to;
		this.#scrollingUntil = Date.now() + 900;
		await this.goPage(to);
		scrollTo({ top: Math.min(scrollY, this.#mainTop()) });
	}
	#mainTop = () => (document.getElementById('main')?.offsetTop ?? 60) - 60;

	/** Turns to a page without scrolling to a place on it */
	async goPage(page: number) {
		if (page === this.page) return;
		const forward = page > this.page;
		const id = this.#books.find(({ from, to }) => from! <= page && to! >= page)?.id;
		if (!id) return;
		if (id !== this.book?.id) {
			const turn = (this.#opening += 1);
			const index = await player.index(id);
			if (turn !== this.#opening) return;
			this.index = index;
		}
		this.closeTip();
		this.page = page;
		const word = this.index!.firstOn(page);
		this.chapter = (word && this.index!.item(word)?.chapter) || this.chapter;
		await tick();
		this.show();
		if (word) player.cue(word);
		this.#remember();
		const main = document.getElementById('main');
		if (main) {
			main.classList.remove('flip');
			main.style.setProperty('--from', forward ? '-24px' : '24px');
			void main.offsetWidth; // Starts the animation again
			main.classList.add('flip');
		}
		// The next book is fetched before its first page is asked for.
		const { from, to } = contents.books.get(id)!;
		const near = page + 2 > to! ? to! + 1 : page - 2 < from! ? from! - 1 : 0;
		const next = this.#books.find((book) => book.from! <= near && book.to! >= near);
		if (next) void player.index(next.id).catch(() => {});
	}

	/** The view changes and the place stays: the word that is read, or what is on the screen */
	async setView(view: View) {
		this.#chosen = view;
		save('view', view);
		if (view === this.view || !this.index) return;
		const { index } = this;
		const wasWhole = this.whole;
		const read = player.word;
		const near =
			read && index.has(read) && (player.playing || this.#unitOf(read) === this.#unit)
				? read
				: wasWhole
					? index.range('chapter', this.chapter)[0]
					: index.firstOn(this.page);
		this.view = view;
		this.closeTip();
		if (near) {
			this.page = index.page(near)!;
			this.chapter = index.item(near)!.chapter;
			this.#readUnit = this.#unitOf(near);
		}
		await tick();
		this.show();
		this.#remember();
		if (this.whole && near) {
			await tick();
			const top = this.elementOf(near)?.getBoundingClientRect().top ?? 0;
			const start = near === index.range('chapter', index.book.chapters[0].id)[0] || this.firstPageOfBook;
			this.#landedAt = Date.now();
			scrollTo({ top: start && !player.playing ? 0 : scrollY + top - innerHeight * 0.3 });
		}
		if (player.playing) {
			this.following = true;
			this.#bring(player.word);
		}
	}
	/** Back to the view the reader chose, after one that was opened for one time */
	usual() {
		this.view = this.#chosen;
	}

	onscroll() {
		if (!ui.reading) return;
		const landing = Date.now() - this.#landedAt < 300;
		ui.onscroll(landing);
		// In the books view the current chapter is the one at the top of the screen.
		if (!this.whole || landing) return;
		const heads = [...document.querySelectorAll<HTMLElement>(HEAD)];
		if (!heads.length) return;
		const head = heads.findLast((element) => element.getBoundingClientRect().top < barHeight() + 40) ?? heads[0];
		this.setChapter(chapterOfHead(head));
	}
	setChapter(chapter: number) {
		if (chapter === this.chapter) return;
		this.chapter = chapter;
		if (this.paged) this.page = this.index!.page(this.index!.range('chapter', chapter)[0])!;
		this.#remember();
	}

	#remember() {
		if (!this.book || !ui.reading) return;
		const { chapter, page } = this;
		const href = this.whole
			? `/read?chapter=${chapter}`
			: `/read?volume=${this.volume}&page=${page}`;
		this.last = { book: this.book.id, chapter, page: this.paged ? page : null, href };
		save('last', this.last);
		// The address opens the same place, and turning pages adds nothing to the history.
		if (location.pathname + location.search !== href) void goto(href, { shallow: true, replace: true });
	}

	/* ---------- Following the voice ---------- */

	#unitOf(word: number | null | undefined): number | undefined {
		const index = word ? player.bookOf(word)?.index : undefined;
		return this.whole ? index?.book.id : index?.page(word!);
	}
	get #unit() {
		return this.whole ? this.book?.id : this.page;
	}
	#follow(next: number | undefined) {
		if (!this.index) return;
		const unit = this.#unitOf(next);
		if (unit) {
			if (unit !== this.#unit && (this.following || this.#readUnit === this.#unit)) {
				this.following = true;
				if (this.whole) void this.#turnToBook(unit);
				else {
					void this.goPage(unit).then(() => {
						if (player.playing && ui.route === 'read') {
							scrollTo({ top: Math.min(scrollY, this.#mainTop()) });
						}
					});
				}
			} else if (unit === this.#unit && this.#readUnit !== unit && player.playing) {
				this.following = true;
			}
			this.#readUnit = unit;
		}
		if (player.word === this.#lit) return;
		this.#light(player.word);
		if (this.following && player.playing) this.#bring(player.word);
	}
	async #turnToBook(id: number) {
		this.index = await player.index(id);
		this.chapter = this.index.book.chapters[0].id;
		await tick();
		this.show();
		this.#remember();
	}
	/** Scrolls to a word when it is out of the part of the screen that is read */
	#bring(word: number | null) {
		const element = this.elementOf(word);
		if (!element || ui.route !== 'read') return;
		const { top, bottom } = element.getBoundingClientRect();
		if (top >= barHeight() + 10 && bottom <= innerHeight - dockHeight() - 60) return;
		this.#scrollingUntil = Date.now() + 900;
		scrollTo({ top: scrollY + top - innerHeight * 0.28, behavior: scrollBehavior() });
	}
	/** The reader moved the page by hand: the voice goes on without pulling them back */
	onmove(event: Event) {
		if (!player.playing || Date.now() < this.#scrollingUntil) return;
		if (event.target instanceof Element && event.target.closest('#dock')) return;
		this.following = false;
	}
	/** Back to the place of the voice */
	async returnToVoice() {
		const word = player.word;
		this.following = true;
		const unit = this.#unitOf(word);
		if (!word || !unit) return;
		if (this.whole) {
			if (unit !== this.book?.id) await this.#turnToBook(unit);
		} else await this.goPage(unit);
		const element = this.elementOf(word);
		if (!element) return;
		this.#scrollingUntil = Date.now() + 900;
		scrollTo({
			top: Math.max(0, scrollY + element.getBoundingClientRect().top - innerHeight * 0.3)
		});
	}

	/* ---------- Showing a place ---------- */

	#jumpTo(element: HTMLElement, isNote: boolean) {
		if (player.playing) this.following = false;
		this.closeTip();
		const { top } = element.getBoundingClientRect();
		scrollTo({ top: scrollY + top - innerHeight * 0.3, behavior: scrollBehavior() });
		if (!isNote) return;
		element.classList.add('hit');
		setTimeout(() => element.classList.remove('hit'), 1600);
	}
	#flash(element: HTMLElement | null) {
		if (!element) return;
		scrollTo({ top: scrollY + element.getBoundingClientRect().top - barHeight() - 30 });
		element.classList.add('flash');
		setTimeout(() => element.classList.remove('flash'), 3000);
	}
	#wanted = 0;
	/** Colours a text on the printed page, which may not be drawn yet */
	#flashWords(text: number) {
		this.#wanted = text;
		if (this.print) this.flashWanted();
	}
	flashWanted() {
		if (!this.#wanted || !this.print || !this.index) return;
		const words = this.print.between(...this.index.range('text', this.#wanted));
		if (!words.length) return;
		this.#wanted = 0;
		const top = Math.min(...words.map((word) => word.getBoundingClientRect().top));
		scrollTo({ top: Math.max(0, scrollY + top - barHeight() - 40) });
		for (const word of words) word.classList.add('flash');
		setTimeout(() => words.forEach((word) => word.classList.remove('flash')), 3000);
	}
	/** Shows the words that a benefit or a meaning speaks about */
	async showWords(from: number, to: number) {
		if (!ui.wide.current) ui.closeAll();
		if (player.playing) this.following = false;
		if (!this.whole) await this.goPage(this.index!.page(from)!);
		await tick();
		for (const old of document.querySelectorAll('.flash')) old.classList.remove('flash');
		const words = [
			...(this.text?.between(from, to) ?? []),
			...(this.print?.between(from, to) ?? [])
		];
		for (const word of words) word.classList.add('flash');
		setTimeout(() => words.forEach((word) => word.classList.remove('flash')), 3500);
		const element = this.elementOf(from);
		if (!element) return;
		const { top, bottom } = element.getBoundingClientRect();
		if (top < barHeight() + 30 || bottom > innerHeight - dockHeight() - 60) {
			scrollTo({ top: scrollY + top - innerHeight * 0.3, behavior: scrollBehavior() });
		}
	}

	/* ---------- Meanings ---------- */

	meaningOf(word: number): Meaning | undefined {
		return this.book?.meanings.find(({ from, to }) => word >= from && word <= to);
	}
	openTip(word: number, element: HTMLElement, sticky: boolean) {
		const meaning = this.meaningOf(word);
		if (!meaning) return this.closeTip();
		if (this.tip?.meaning === meaning && this.tip.sticky === sticky) return;
		this.closeTip();
		this.#shade(meaning, true);
		this.tip = { meaning, over: element.getClientRects()[0], sticky };
	}
	closeTip() {
		if (this.tip) this.#shade(this.tip.meaning, false);
		this.tip = null;
	}
	#shade({ from, to }: Meaning, on: boolean) {
		const words = [
			...(this.text?.between(from, to) ?? []),
			...(this.print?.between(from, to) ?? [])
		];
		for (const word of words) word.classList.toggle('open', on);
	}
}

export const reader = new Reader();
