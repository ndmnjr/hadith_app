import { player } from '../audio/player.svelte.ts';
import { read, save } from '../storage.ts';
import { barHeight, dockHeight, ui } from '../ui.svelte.ts';
import { reader } from './reader.svelte.ts';
import { turning } from './turning.svelte.ts';

/** Every word, half of them, or all but the first word of each sentence */
export type Hidden = 'all' | 'half' | 'start';

interface Unit {
	element: HTMLElement;
	/** First word of a sentence */
	first: boolean;
}

const NOT_TEXT = '.ear, .fw, .no, .ref, .tk, sup';
const LETTER = /[\u0621-\u064A\uFD40-\uFDFF]/;

/** «وضع الحفظ»: words are hidden without moving, and come back one by one. */
class Hifz {
	on = $state(false);
	hidden = $state<Hidden>('all');
	/** Words that are hidden in this place, and how many are not shown yet */
	total = $state(0);
	left = $state(0);
	/** Whether a word was shown, so that they can all be hidden again */
	shownAny = $state(false);

	#units: Unit[] = [];
	#at = -1;
	#shown = new Set<HTMLElement>();
	#lastShown = 0;

	start() {
		this.hidden = read<Hidden>('hifz') ?? 'all';
	}
	toggle() {
		if (this.on) return this.stop();
		this.on = true;
		this.#units = [];
		this.#forget();
		ui.closeAll();
		if (player.playing) player.stop();
		this.refresh();
	}
	stop() {
		if (!this.on) return;
		this.on = false;
		this.#draw();
	}
	setHidden(hidden: Hidden) {
		this.hidden = hidden;
		save('hifz', hidden);
		this.again();
	}

	/** After the page changes */
	refresh() {
		if (!this.on) return;
		const before = this.#units[0]?.element;
		this.#units = this.#collect();
		if (this.#units[0]?.element !== before) this.#forget();
		this.#draw();
	}
	again() {
		this.#forget();
		this.#draw();
	}
	#forget() {
		this.#shown.clear();
		this.#at = -1;
	}

	#collect(): Unit[] {
		if (!ui.reading) return [];
		const units: Unit[] = [];
		const walk = (text: Element) => {
			let first = true;
			const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) {
				const node = walker.currentNode as Text;
				const parent = node.parentElement!;
				if (parent.closest(NOT_TEXT) || parent.closest('[hidden]')) continue;
				const word = parent.closest<HTMLElement>('[data-w], .hw');
				if (word) {
					if (units.at(-1)?.element !== word) units.push({ element: word, first });
					first = /[.،؛:؟!]\)?$/.test(node.data);
				} else if (/[.،؛:؟!]/.test(node.data)) first = true;
			}
		};
		if (!reader.paged) {
			for (const text of document.querySelectorAll('#chv .text')) {
				wrapWords(text);
				walk(text);
			}
		} else if (reader.view !== 'print') {
			for (const text of document.querySelectorAll<HTMLElement>('#list .text')) {
				if (text.offsetParent) walk(text);
			}
		} else {
			// On the printed page the footnotes are not hidden: a memoriser recites the text above them.
			const { text, print, index } = reader;
			if (!text || !print || !index) return [];
			let first = true;
			for (const word of [...print.elements.keys()].sort((a, b) => a - b)) {
				const inText = text.of(word)[0];
				if (index.item(word)?.type !== 'text' || inText?.closest('.muslim, .hn')) continue;
				const starts = first || index.item(word)!.first === word;
				for (const element of print.of(word)) units.push({ element, first: starts });
				first = /^\s*[.،؛:؟!]/.test(inText?.nextSibling?.textContent ?? '');
			}
		}
		return units;
	}

	#wants(unit: Unit, i: number): boolean {
		if (this.hidden === 'all') return true;
		if (this.hidden === 'half') return (i * 7 + 3) % 10 < 5;
		return !(unit.first || this.#units[i - 1]?.first);
	}
	#draw() {
		for (const element of document.querySelectorAll('.hz')) uncover(element);
		this.total = this.left = 0;
		if (!this.on) return;
		this.#units.forEach((unit, i) => {
			if (!this.#wants(unit, i)) return;
			this.total += 1;
			if (this.#shown.has(unit.element)) return;
			this.left += 1;
			unit.element.classList.add('hz');
			unit.element.setAttribute('aria-hidden', 'true');
		});
		this.shownAny = this.#shown.size > 0;
	}

	#isHidden = (i: number) => !!this.#units[i]?.element.classList.contains('hz');
	#show(element: HTMLElement) {
		if (!element.classList.contains('hz')) return;
		this.#shown.add(element);
		uncover(element);
		this.left -= 1;
		this.shownAny = true;
	}
	/** Shows a word that was tapped */
	reveal(element: HTMLElement) {
		this.#at = this.#units.findIndex((unit) => unit.element === element);
		this.#show(element);
		this.#lastShown = Date.now();
	}
	/** Shows the next word, or the rest of its sentence. At the end it turns to what follows. */
	next(sentence = false) {
		// If the reader scrolled away, it goes on from the first hidden word on the screen.
		const last = this.#units[this.#at]?.element.getBoundingClientRect();
		const away = !last || last.bottom < 60 || last.top > innerHeight;
		if (reader.whole && Date.now() - this.#lastShown > 1500 && away) {
			const i = this.#units.findIndex(
				(unit, j) => this.#isHidden(j) && unit.element.getBoundingClientRect().top > 70
			);
			if (i >= 0) this.#at = i - 1;
		}
		this.#lastShown = Date.now();

		let i = this.#units.findIndex((_, j) => j > this.#at && this.#isHidden(j));
		if (i < 0) i = this.#units.findIndex((_, j) => this.#isHidden(j));
		if (i < 0) {
			if (turning.next.disabled) this.again();
			else {
				turning.next.go();
				scrollTo(0, 0);
			}
			return;
		}
		do {
			this.#show(this.#units[i].element);
			this.#at = i;
			i += 1;
		} while (sentence && i < this.#units.length && !this.#units[i].first);

		const { top, bottom } = this.#units[this.#at].element.getBoundingClientRect();
		if (top < barHeight() + 20 || bottom > innerHeight - dockHeight() - 50) {
			scrollTo({ top: scrollY + top - innerHeight * 0.3, behavior: 'smooth' });
		}
	}
}

export const hifz = new Hifz();

function uncover(element: Element) {
	element.classList.remove('hz');
	element.removeAttribute('aria-hidden');
}

/** The volumes without numbered words get an element for every word here. */
function wrapWords(text: Element) {
	if (text.querySelector('.hw')) return;
	const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
	const nodes: Text[] = [];
	while (walker.nextNode()) {
		const node = walker.currentNode as Text;
		if (!node.parentElement!.closest(NOT_TEXT)) nodes.push(node);
	}
	for (const node of nodes) {
		const words = document.createDocumentFragment();
		for (const piece of node.data.split(/(\s+)/)) {
			if (!LETTER.test(piece)) {
				words.append(piece);
				continue;
			}
			const word = document.createElement('span');
			word.className = 'hw';
			word.textContent = piece;
			words.append(word);
		}
		node.replaceWith(words);
	}
}
