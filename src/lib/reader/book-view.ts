import { ar } from '../arabic.ts';
import type { BookAudio } from '../audio/book-audio.ts';
import type { Meaning, ReaderText } from '../types.ts';
import type { BookIndex } from './book-index.ts';
import { CLOSING, endOfText, OPENING, wrapBracket } from './brackets.ts';
import {
	benefitsHtml,
	buttonsHtml,
	isNote,
	listenHtml,
	numberHtml,
	sourcesOf,
	wordsHtml
} from './text-html.ts';

/** Space between two words, with the number of the word before it, so that lines and colours join up */
type Gap = [element: HTMLElement, after: number];

/** Something that moves between the hadith and the bottom of the page, with its own word elements */
interface Piece {
	element: HTMLElement;
	/** Its place inside the hadith */
	home: Comment;
}

interface Footnote {
	/** A text of Muslim, or the sources of a hadith and then every text from the footnotes of the book */
	paragraphs: Piece[][];
	/** Its number inside the hadith */
	mark: HTMLButtonElement;
}

function pieceOf(element: HTMLElement): Piece {
	const home = document.createComment('');
	element.before(home);
	return { element, home };
}
function newMark(): HTMLButtonElement {
	const mark = document.createElement('button');
	mark.className = 'ref';
	return mark;
}

/** Words that are on the screen: in the text of a book, or over a printed page */
export class Words {
	readonly elements = new Map<number, HTMLElement[]>();
	readonly gaps: Gap[] = [];

	collect(roots: ParentNode[], audio: BookAudio, meanings: Meaning[]) {
		for (const element of roots.flatMap((root) => [
			...root.querySelectorAll<HTMLElement>('[data-w]')
		])) {
			const word = Number(element.dataset.w);
			const same = this.elements.get(word);
			if (same) same.push(element);
			else this.elements.set(word, [element]);
			if (audio.times.has(word)) element.classList.add('t');
		}
		for (const meaning of meanings) {
			for (let word = meaning.from; word <= meaning.to; word += 1) {
				for (const element of this.elements.get(word) ?? []) {
					element.classList.add('mean');
					if (word !== meaning.from) continue;
					element.tabIndex = 0;
					element.setAttribute('role', 'button');
					element.setAttribute('aria-describedby', 'tip');
				}
			}
		}
		const starts = new Map(meanings.map((meaning) => [meaning.from, meaning.to]));
		let to = 0;
		for (const [gap, after] of [...this.gaps].sort((a, b) => a[1] - b[1])) {
			for (const start of starts.keys()) {
				if (start > after) break;
				to = Math.max(to, starts.get(start)!);
				starts.delete(start);
			}
			if (after >= to) continue;
			gap.classList.add('mean');
			gap.dataset.g = String(after);
		}
	}

	of(word: number | null): HTMLElement[] {
		return word === null ? [] : (this.elements.get(word) ?? []);
	}

	/** The elements of a phrase, with the spaces between its words */
	between(from: number, to: number): HTMLElement[] {
		const elements: HTMLElement[] = [];
		for (let word = from; word <= to; word += 1) elements.push(...this.of(word));
		for (const [gap, after] of this.gaps) if (after >= from && after < to) elements.push(gap);
		return elements;
	}

	/** Colours the range that is repeated */
	paintRange(inRange: (word: number) => boolean) {
		for (const [word, elements] of this.elements) {
			const inside = inRange(word);
			for (const element of elements) element.classList.toggle('in', inside);
		}
		for (const [gap, after] of this.gaps) {
			gap.classList.toggle('in', inRange(after) && inRange(after + 1));
		}
	}
}

/** The texts of a book in the page, cut into printed pages, with the footnotes taken out or left in. */
export class BookView extends Words {
	readonly #list: HTMLElement;
	readonly #foot: HTMLElement;
	readonly #notes: Footnote[] = [];
	/** Where the sources of each text are written */
	readonly #sources: [element: HTMLElement, text: ReaderText][] = [];

	constructor(
		{ title, list, foot }: { title: HTMLElement; list: HTMLElement; foot: HTMLElement },
		index: BookIndex,
		audio: BookAudio
	) {
		super();
		this.#list = list;
		this.#foot = foot;
		list.innerHTML = this.#html(index, audio);
		foot.replaceChildren();
		title.innerHTML = index.html(index.items[0]);
		for (const block of [title, ...list.querySelectorAll('.text, .chap h2')]) this.#wrapGaps(block);
		for (const article of list.querySelectorAll<HTMLElement>('article')) {
			article.dataset.end = String(
				splitPages(article.querySelector('.text')!, Number(article.dataset.start))
			);
		}
		const texts = new Map(index.book.texts.map((text) => [`h${text.id}`, text]));
		this.#takeNotes(texts);
		this.collect([title, list], audio, index.book.meanings);
	}

	#html(index: BookIndex, audio: BookAudio): string {
		const page = (item: { first: number }) => index.page(item.first);
		return index.items
			.map((item) => {
				if (item.type === 'chapter') {
					return `<div class="chap${item.isHeading ? ' group' : ''}" data-page="${page(item)}" data-chap="${item.id}"><h2>${index.html(item)}</h2></div>`;
				}
				const { text } = item;
				if (!text) return '';
				const listen = audio.words.length ? listenHtml(text.id, !audio.isSilent(text.first)) : '';
				const sources = sourcesOf(text, true) ? ' <small class="tk"></small>' : '';
				const html = wordsHtml(text, index.html(item)) + sources;
				const body = isNote(text.type) ? `<span class="hn">${html}</span>` : html;
				return `<article${isNote(text.type) ? ' class="hx"' : ''} id="h${text.id}" data-chap="${text.chapter}" data-start="${text.page}"><p class="text">${numberHtml(text.type, text.no)}${body} ${listen}${buttonsHtml(text)}</p>${benefitsHtml(text.benefits)}</article>`;
			})
			.join('');
	}

	#wrapGaps(block: Element) {
		const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
		const nodes: Text[] = [];
		while (walker.nextNode()) nodes.push(walker.currentNode as Text);
		let before = 0;
		for (const node of nodes) {
			const word = node.parentElement!.closest<HTMLElement>('[data-w]');
			if (word) {
				before = Number(word.dataset.w);
				continue;
			}
			if (!before || node.parentElement!.closest('.ear, .fw, .tk')) continue;
			const gap = document.createElement('span');
			gap.className = 'gap';
			node.replaceWith(gap);
			gap.append(node);
			this.gaps.push([gap, before]);
		}
	}

	/**
	 * Every text of Muslim gets a number in its place, and can move to the bottom of the page. The sources
	 * of a hadith and the texts from the footnotes after it share one number at its end, as in print.
	 */
	#takeNotes(texts: Map<string, ReaderText>) {
		let host: HTMLElement | null = null;
		const atEnd = new Map<HTMLElement, Footnote>();
		const addAtEnd = (article: HTMLElement, elements: HTMLElement[]) => {
			let note = atEnd.get(article);
			if (!note) {
				note = { paragraphs: [], mark: newMark() };
				endOfText(article).before(note.mark);
				atEnd.set(article, note);
				this.#notes.push(note);
			}
			note.paragraphs.push(elements.map(pieceOf));
		};
		for (const article of this.#list.querySelectorAll<HTMLElement>('article')) {
			const text = article.querySelector('.text')!;
			const row = texts.get(article.id)!;
			const sources = text.querySelector<HTMLElement>('.tk');
			if (sources) this.#sources.push([sources, row]);
			if (isNote(row.type) && host) {
				article.dataset.whole = '1';
				// One element for each printed page that the text is on
				addAtEnd(host, [...text.querySelectorAll<HTMLElement>('.hn')]);
				continue;
			}
			const parts = [...text.querySelectorAll<HTMLElement>('.muslim:has([data-w])')];
			// A narration that is all from Muslim becomes a footnote of the text before it.
			const whole =
				parts.length > 0 &&
				[...text.querySelectorAll('[data-w]')].every((word) => word.closest('.muslim'));
			if (whole && host) article.dataset.whole = '1';
			const end = whole && host ? endOfText(host) : null;
			for (const part of parts) {
				const piece = pieceOf(part);
				const { home } = piece;
				const mark = newMark();
				if (end) end.before(mark);
				else {
					wrapBracket(home.previousSibling, OPENING);
					wrapBracket(part.nextSibling, CLOSING);
					home.before(mark);
					const first = Number(part.querySelector<HTMLElement>('[data-w]')!.dataset.w);
					this.gaps.push([mark, first - 1]);
				}
				this.#notes.push({ paragraphs: [[piece]], mark });
			}
			if (!whole) host = article;
			if (sources) addAtEnd(article, [sources]);
		}
		const order = [...this.#list.querySelectorAll('.ref')];
		this.#notes.sort((a, b) => order.indexOf(a.mark) - order.indexOf(b.mark));
	}

	/** Puts the footnotes at the bottom of their pages, counted from one on every page, or back in the text. */
	placeNotes(apart: boolean, longTakhreej: boolean, jump: (to: HTMLElement, isNote: boolean) => void) {
		this.#foot.replaceChildren();
		for (const article of this.#list.querySelectorAll('article[data-whole]')) {
			article.querySelector<HTMLElement>('.text')!.hidden = apart;
		}
		for (const note of this.#notes) {
			note.mark.hidden = true;
			for (const { element, home } of note.paragraphs.flat()) home.after(element);
		}
		for (const [element, text] of this.#sources) {
			element.textContent = sourcesOf(text, longTakhreej);
			element.hidden = !element.textContent;
		}
		if (!apart) return;

		const pages = new Map<string, HTMLElement>();
		for (const note of this.#notes) {
			const shown = note.paragraphs.filter((pieces) => pieces.some(({ element }) => !element.hidden));
			if (!shown.length) continue;
			note.mark.hidden = false;
			const page = note.mark.closest<HTMLElement>('.pg')!.dataset.page!;
			let section = pages.get(page);
			if (!section) {
				section = document.createElement('section');
				section.className = 'notes';
				section.dataset.page = page;
				section.setAttribute('aria-label', 'الحاشية');
				this.#foot.append(section);
				pages.set(page, section);
			}
			const no = `(${ar(section.childElementCount + 1)})`;
			const block = document.createElement('div');
			const back = document.createElement('button');
			back.textContent = no;
			back.setAttribute('aria-label', `العودة إلى موضع الحاشية ${no}`);
			back.onclick = () => jump(note.mark, false);
			note.mark.textContent = no;
			note.mark.setAttribute('aria-label', `الحاشية ${no}`);
			note.mark.onclick = () => jump(block, true);
			for (const pieces of shown) {
				const paragraph = document.createElement('p');
				paragraph.append(...pieces.map(({ element }) => element));
				block.append(paragraph);
			}
			block.firstElementChild!.prepend(back);
			section.append(block);
		}
	}

	/** Shows one page of the book, or all of it when `page` is null */
	show(page: number | null, notesApart: boolean) {
		const here = (element: HTMLElement) => page === null || Number(element.dataset.page) === page;
		const all = (selector: string) => this.#list.querySelectorAll<HTMLElement>(selector);
		for (const part of all('.pg')) part.hidden = !here(part);
		for (const name of all('.chap')) name.hidden = !here(name);
		for (const article of all('article')) {
			const card = article.querySelector('details');
			article.hidden = [...article.querySelectorAll<HTMLElement>('.pg')].every((part) => part.hidden);
			if (card) card.hidden = page !== null && Number(article.dataset.end) !== page;
			if (notesApart && article.dataset.whole && !card) article.hidden = true;
		}
		for (const notes of this.#foot.querySelectorAll<HTMLElement>('.notes')) notes.hidden = !here(notes);
	}
}

/** Puts every part of the text in an element with the number of its printed page. Returns the last one. */
function splitPages(text: Element, first: number): number {
	const marks = [...text.querySelectorAll<HTMLElement>('[data-p]')];
	let page = first;
	let last: Element | null = null;
	for (let i = 0; i <= marks.length; i += 1) {
		const range = document.createRange();
		range.setStart(text, last ? [...text.childNodes].indexOf(last) + 1 : 0);
		if (marks[i]) range.setEndBefore(marks[i]);
		else range.setEnd(text, text.childNodes.length);
		const part = document.createElement('span');
		part.className = 'pg';
		part.dataset.page = String(page);
		part.append(range.extractContents());
		range.insertNode(part);
		last = part;
		if (!marks[i]) continue;
		page = Number(marks[i].dataset.p);
		marks[i].remove();
	}
	return page;
}
